import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec maintenance-log (keputusan pemilik repo 8 Desember 2026): the
// manager-only maintenance notes /pengelola/perawatan at 360 px and 1280 px,
// the dashboard card, the monthly summary section on one A4 page, access
// control, and Firestore down. Every room and note here is made up (codes
// E2E-ML-...); the phone number is fake.

const ROUTE = "/pengelola/perawatan";
const SIGN_IN_URL = /\/pengelola\/masuk$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function wibDay(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

async function seedLog(fields: Record<string, unknown>): Promise<string> {
  const now = Timestamp.now();
  const ref = await db().collection("maintenanceLogs").add({
    location: "shared",
    category: "water",
    note: "Catatan E2E-ML.",
    status: "reported",
    reportedDay: wibDay(),
    doneDay: null,
    createdAt: now,
    updatedAt: now,
    ...fields,
  });
  return ref.id;
}

async function expectNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

function pdfPageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("access control and resilience (R4.5, R5.1)", () => {
  test("redirects without a session (307), forged cookie, and non-admin, without leaking notes", async ({
    page,
    context,
    request,
  }) => {
    await seedLog({ note: "Rahasia E2E-ML." });
    for (const route of [ROUTE, `${ROUTE}?status=belum-selesai`]) {
      await context.clearCookies();
      const raw = await request.get(route, { maxRedirects: 0 });
      expect(raw.status(), route).toBe(307);
      expect(raw.headers().location ?? "", route).toContain("/pengelola/masuk");
      expect(await raw.text(), route).not.toContain("E2E-ML");
    }

    await setSessionCookie(context, "cookie-palsu");
    const response = await page.goto(ROUTE);
    await expect(page).toHaveURL(SIGN_IN_URL);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByText("E2E-ML")).toHaveCount(0);

    const nonAdmin = await accountWithSession({ admin: false });
    await setSessionCookie(context, nonAdmin.sessionCookie);
    await page.goto(ROUTE);
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByText("E2E-ML")).toHaveCount(0);
  });

  test("shows SessionUnavailable when Authentication is down and LoadFailed when Firestore is down", async ({
    page,
    context,
  }) => {
    const account = await signInAsManager(context);
    const authResponse = await page.goto(`${serverUrl(AUTH_DOWN_SERVER.port)}${ROUTE}`);
    expect(authResponse?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
    expect(await page.content()).not.toContain(account.email);

    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}${ROUTE}?status=selesai`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", `${ROUTE}?status=selesai`);
    await expect(page.getByTestId("maintenance-empty")).toHaveCount(0);
  });
});

test.describe("/pengelola/perawatan (R1 to R4, R6)", () => {
  test("adds notes, refuses a phone number, changes status, filters, and fits 360 px and 1280 px", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-ML-01", { status: "occupied" });
    await signInAsManager(context);

    // panel-figma-v4 R8 (K7): no open note gives no maintenance item in
    // "Perlu perhatian" (the old card said "none" and linked to the page);
    // the page is reached from Lainnya on a phone.
    await page.goto("/pengelola");
    await expect(page.getByTestId("attention-card")).toBeVisible();
    await expect(page.locator('[data-testid="attention-item"][data-kind="maintenance"]')).toHaveCount(0);
    await page.goto("/pengelola/lainnya");
    await page.getByTestId("lainnya-rows").getByRole("link", { name: "Perawatan" }).click();
    await expect(page).toHaveURL(/\/pengelola\/perawatan$/);
    await expect(page.getByRole("heading", { name: "Catatan perawatan kamar" })).toBeVisible();
    await expect(page.getByTestId("maintenance-empty")).toContainText("Belum ada catatan perawatan");
    await expect(page.getByText("Jangan tulis nama, nomor telepon, atau data pribadi penghuni.")).toBeVisible();
    await expect(page.getByLabel("Tanggal lapor")).toHaveValue(wibDay());

    // R2.1: a phone number in the note is refused with an explanation.
    const form = page.getByTestId("maintenance-form");
    await form.getByLabel("Lokasi").selectOption("E2E-ML-01");
    await form.getByLabel("Kategori").selectOption("water");
    await form.getByLabel("Keterangan").fill("Penghuni minta ditelepon 0812-3456-7890");
    await form.getByRole("button", { name: "Simpan catatan" }).click();
    await expect(page.getByTestId("maintenance-note-error")).toContainText("tidak boleh memuat nomor telepon");
    await expect(page.getByTestId("maintenance-empty")).toBeVisible();

    await form.getByLabel("Keterangan").fill("Kran kamar mandi E2E-ML bocor.");
    await form.getByRole("button", { name: "Simpan catatan" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Catatan perawatan tersimpan" })).toBeVisible();
    const items = page.getByTestId("maintenance-item");
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Kamar E2E-ML-01");
    await expect(items.first()).toContainText("Air");
    await expect(items.first().getByTestId("maintenance-status")).toHaveText("Dilaporkan");

    await form.getByLabel("Lokasi").selectOption("shared");
    await form.getByLabel("Kategori").selectOption("electricity");
    await form.getByLabel("Keterangan").fill("Lampu lorong E2E-ML mati.");
    await form.getByRole("button", { name: "Simpan catatan" }).click();
    await expect(items).toHaveCount(2);

    // R3: mark the room note done today.
    const roomItem = items.filter({ hasText: "Kamar E2E-ML-01" });
    await roomItem.getByLabel("Ubah status").selectOption("done");
    await expect(roomItem.getByLabel("Tanggal selesai")).toHaveValue(wibDay());
    await roomItem.getByRole("button", { name: "Simpan status" }).click();
    await expect(roomItem.getByTestId("maintenance-status")).toHaveText("Selesai");
    await expect(roomItem).toContainText("Selesai");

    // R4.2: filters by status and location.
    const filter = page.getByTestId("maintenance-filter");
    await filter.getByLabel("Status").selectOption("belum-selesai");
    await filter.getByRole("button", { name: "Terapkan saringan" }).click();
    await expect(page).toHaveURL(/status=belum-selesai/);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Area bersama");

    await page.goto(`${ROUTE}?lokasi=E2E-ML-01`);
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText("Kamar E2E-ML-01");
    await page.goto(`${ROUTE}?status=dikerjakan`);
    await expect(page.getByTestId("maintenance-empty")).toContainText("Tidak ada catatan perawatan yang cocok");

    // R4.3: an unknown filter falls back to all, with a note.
    const response = await page.goto(`${ROUTE}?status=rusak`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByTestId("maintenance-invalid-filter")).toBeVisible();
    await expect(items).toHaveCount(2);

    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(items.first()).toBeVisible();
    await expectNoHorizontalOverflow(page, 1280);
    await page.setViewportSize({ width: 360, height: 780 });

    // R6, as panel-figma-v4 R8.2 (2): the open note is an item of
    // "Perlu perhatian" with its number, linked to the open filter, without
    // the text of the note. The rows of the oldest notes stay on the page.
    await page.goto("/pengelola");
    const card = page.getByTestId("attention-card");
    const item = card.locator('[data-testid="attention-item"][data-kind="maintenance"]');
    await expect(item).toContainText("1 catatan perawatan belum selesai");
    await expect(card).not.toContainText("lorong");
    await expect(item).toHaveAttribute("href", `${ROUTE}?status=belum-selesai`);
    // panel-figma-v4 Task 4: the header link became a row of Lainnya on a
    // phone and an item of the side menu from 1024 px.
    await page.goto("/pengelola/lainnya");
    await expect(page.getByTestId("lainnya-rows").getByRole("link", { name: "Perawatan" })).toHaveAttribute("href", ROUTE);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole("navigation", { name: "Navigasi panel" }).getByRole("link", { name: "Perawatan" })).toHaveAttribute(
      "href",
      ROUTE,
    );
    await page.setViewportSize({ width: 360, height: 780 });
  });

  test("refuses a done date before the report date", async ({ page, context }) => {
    await signInAsManager(context);
    await seedLog({ reportedDay: wibDay(-1), note: "Pintu E2E-ML seret." });
    await page.goto(ROUTE);
    const item = page.getByTestId("maintenance-item");
    await item.getByLabel("Ubah status").selectOption("done");
    await item.getByLabel("Tanggal selesai").fill(wibDay(-2));
    await item.getByRole("button", { name: "Simpan status" }).click();
    await expect(item.getByRole("alert")).toContainText("tidak boleh lebih awal dari tanggal lapor");
    await expect(item.getByTestId("maintenance-status")).toHaveText("Dilaporkan");
  });
});

test.describe("/pengelola/ringkasan maintenance section (R7)", () => {
  test("shows received and done with the average, and still prints on one A4 page", async ({ page, context }) => {
    await signInAsManager(context);
    const month = wibDay().slice(0, 7);
    const inMonth = (day: number) => `${month}-${String(day).padStart(2, "0")}`;
    const today = Number(wibDay().slice(8, 10));
    const first = inMonth(1);
    const last = inMonth(Math.max(1, today));
    await seedLog({ category: "electricity", reportedDay: first, status: "done", doneDay: last });
    await seedLog({ category: "door_lock", reportedDay: last });

    await page.goto("/pengelola/ringkasan");
    const section = page.getByTestId("owner-summary-maintenance");
    await expect(section).toContainText("Perawatan kamar");
    await expect(page.getByTestId("owner-summary-maintenance-received").locator("p").first()).toHaveText("2");
    await expect(page.getByTestId("owner-summary-maintenance-done").locator("p").first()).toHaveText("1");
    const days = (Math.max(1, today) - 1).toFixed(1).replace(".", ",");
    await expect(section).toContainText(`Listrik: 1 masuk, 1 selesai, rata-rata ${days} hari sampai selesai`);
    await expect(section).toContainText("Pintu/kunci: 1 masuk, 0 selesai");
    await expect(section).not.toContainText(/Rp|rupiah|biaya|bayar/i);
    await expectFitsPhoneWidth(page);

    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: "print" });
    await expect(section).toBeVisible();
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    expect(pdfPageCount(pdf)).toBe(1);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 360, height: 780 });
  });
});
