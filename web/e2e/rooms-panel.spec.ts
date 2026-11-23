import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, seedPhoto, seedRoom } from "./helpers";
import { expectPhoneReady, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-management task 9 onwards: the room screens of the manager panel on a
// 360 px phone screen, against the standalone build and the emulators. Every
// room is made up (codes E2E-RM-...), none is a room of Kost Umik Susi, and
// no price is Rp600 ribu (R10.5).

// A fixed status time, so the page can be checked against its WIB text.
const OLD_STATUS_TIME = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
const OLD_STATUS_TEXT = "1 Januari 2026 pukul 07.00 WIB";

async function rowCodes(page: Page): Promise<string[]> {
  return page.getByTestId("room-row").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code") ?? ""));
}

// Firestore pointed at a closed port; started once for the failure views.
let firestoreDown: StandaloneProcess | undefined;

async function firestoreDownServer(): Promise<string> {
  firestoreDown ??= await startStandalone({
    port: FIRESTORE_DOWN_SERVER.port,
    publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
    env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
  });
  return serverUrl(FIRESTORE_DOWN_SERVER.port);
}

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("the room list /pengelola/kamar (room-management task 9)", () => {
  test("with no rooms, says so and links to the add-room page (R1.5, R1.8)", async ({ page, context }) => {
    await signInAsManager(context);
    const response = await page.goto("/pengelola/kamar");
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
    await expect(page.getByText("Belum ada kamar.")).toBeVisible();
    await expect(page.getByTestId("room-row")).toHaveCount(0);
    await page.getByRole("link", { name: "Tambah kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
    await page.goto("/pengelola/kamar");
    await expectPhoneReady(page);
  });

  test("lists every room by code with all its fields, labels simulated rooms, and keeps unconfirmed apart from available (R1.1 to R1.4, R1.10)", async ({
    page,
    context,
  }) => {
    // Seeded out of order; the page orders by code.
    const photo = await seedPhoto("E2E-RM-C", "e2e-rm-foto-1");
    await seedRoom("E2E-RM-C", {
      name: "Kamar sudut",
      roomType: "Standar",
      monthlyPrice: 900000,
      status: "available",
      statusUpdatedAt: OLD_STATUS_TIME,
      verificationStatus: "verified",
      photos: [photo],
    });
    await seedRoom("E2E-RM-A", {
      roomType: "Ekonomi",
      monthlyPrice: null,
      status: "unconfirmed",
      statusUpdatedAt: OLD_STATUS_TIME,
      verificationStatus: "draft",
      isActive: false,
    });
    await seedRoom("E2E-RM-B", {
      roomType: "Standar",
      monthlyPrice: 750000,
      status: "occupied",
      statusUpdatedAt: OLD_STATUS_TIME,
      dataSource: "simulated",
      statusSource: "simulated",
    });

    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    expect(await rowCodes(page)).toEqual(["E2E-RM-A", "E2E-RM-B", "E2E-RM-C"]);

    const a = page.locator('[data-code="E2E-RM-A"]');
    await expect(a).toContainText("Ekonomi");
    await expect(a).toContainText("Harga belum diisi");
    await expect(a).toContainText("Belum terkonfirmasi");
    await expect(a).toContainText("Draf");
    await expect(a).toContainText("Tidak aktif");
    await expect(a).toContainText(`Status diperbarui ${OLD_STATUS_TEXT}`);
    await expect(a).toContainText("Belum ada foto");
    // Unconfirmed never reads or looks like available (R1.4, R4.5).
    await expect(a).not.toContainText("Tersedia");
    const unconfirmed = a.locator('[data-status="unconfirmed"]');
    await expect(unconfirmed).toHaveText("Belum terkonfirmasi");
    expect(await unconfirmed.getAttribute("class")).not.toMatch(/green/);
    await expect(a.getByTestId("simulated-badge")).toHaveCount(0);

    const b = page.locator('[data-code="E2E-RM-B"]');
    await expect(b).toContainText("Rp750.000 per bulan");
    await expect(b).toContainText("Terisi");
    await expect(b.getByTestId("simulated-badge")).toContainText("Data simulasi");
    await expect(b.getByTestId("simulated-badge")).toContainText("Status hunian simulasi.");

    const c = page.locator('[data-code="E2E-RM-C"]');
    await expect(c).toContainText("Standar · Kamar sudut");
    await expect(c).toContainText("Rp900.000 per bulan");
    await expect(c).toContainText("Terverifikasi");
    await expect(c).toContainText("Aktif");
    expect(await c.locator('[data-status="available"]').getAttribute("class")).toMatch(/green/);
    await expect(c.getByTestId("simulated-badge")).toHaveCount(0);
    // The cover is the thumbnail of the first photo, served with the session.
    const thumb = c.getByRole("img", { name: "Foto kamar E2E-RM-C" });
    await expect(thumb).toHaveAttribute("src", "/foto/E2E-RM-C/e2e-rm-foto-1/thumb.webp");
    await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await expectPhoneReady(page);

    // Each row opens the edit page of its room (R1.8).
    await expect(b).toHaveAttribute("href", "/pengelola/kamar/E2E-RM-B");
  });

  test("shows a loading view before the rooms are read (R1.7)", async ({ context, request }) => {
    const account = await signInAsManager(context);
    await seedRoom("E2E-RM-A");
    const html = await (await request.get("/pengelola/kamar", { headers: { cookie: `__session=${account.sessionCookie}` } })).text();
    expect(html).toContain("Memuat daftar kamar…");
    expect(html).toContain("E2E-RM-A");
  });

  test("is reached from the panel header (R1.9)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola");
    await page.getByRole("navigation", { name: "Menu panel" }).getByRole("link", { name: "Kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar$/);
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
  });

  test("with Firestore out of reach, shows a failure with a retry link and never the empty text (R1.6)", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    const base = await firestoreDownServer();
    await signInAsManager(context);
    const response = await page.goto(`${base}/pengelola/kamar`);
    expect(response?.status()).toBe(200);
    // Next.js has a route announcer with role alert of its own, outside main.
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Daftar kamar belum bisa dimuat", { timeout: 30_000 });
    await expect(alert).toContainText("Layanan data sedang tidak bisa dihubungi.");
    await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/pengelola/kamar");
    await expect(page.getByText("Belum ada kamar.")).toHaveCount(0);
    await expect(page.getByTestId("room-row")).toHaveCount(0);
    await expectPhoneReady(page);
  });
});
