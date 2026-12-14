import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { expectDemoSheet } from "./demo-sheet-helpers";
import { AUTH_DOWN_SERVER, FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectPanelNavigationHidden, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec owner-insights (keputusan pemilik repo 8 Desember 2026): the monthly
// summary /pengelola/ringkasan and the answer history /pengelola/chatbot at
// 360 px and 1280 px, print preview on one A4 page, access control, Firestore
// down, and the unanswered topics table on /pengelola/indikator. Every room,
// answer, and number here is made up (codes E2E-OI-...).

const SIGN_IN_URL = /\/pengelola\/masuk$/;
const ROUTES = ["/pengelola/ringkasan", "/pengelola/chatbot", "/pengelola/ringkasan?demo=1"] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

function wibDay(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

function shiftMonth(month: string, delta: number): string {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

const REPLY_TYPES = [
  "greeting",
  "thanks",
  "smalltalk",
  "answer",
  "clarify",
  "no_data",
  "out_of_scope",
  "handoff",
  "fallback",
  "location",
] as const;

async function seedSummaryData(): Promise<void> {
  const now = Timestamp.now();
  const twentyDaysAgo = Timestamp.fromMillis(Date.now() - 20 * DAY_MS);
  const nineDaysAgo = Timestamp.fromMillis(Date.now() - 9 * DAY_MS);
  await seedRoom("E2E-OI-01", { status: "available", statusUpdatedAt: twentyDaysAgo });
  await seedRoom("E2E-OI-02", { status: "occupied", statusUpdatedAt: now });
  await seedRoom("E2E-OI-03", { status: "available", statusUpdatedAt: nineDaysAgo });
  await seedRoom("E2E-OI-04", { status: "available", statusUpdatedAt: now });
  await seedRoom("E2E-OI-05", { status: "available", statusUpdatedAt: now });
  await seedRoom("E2E-OI-06", { status: "unconfirmed", statusUpdatedAt: now });
  await seedRoom("E2E-OI-07", { status: "occupied", statusUpdatedAt: now });
  // Simulated and draft rooms are never counted (R1.8).
  await seedRoom("E2E-OI-SIM", { status: "occupied", dataSource: "simulated", statusSource: "simulated" });
  await seedRoom("E2E-OI-DRAF", { status: "available", verificationStatus: "draft" });
  await db().collection("roomStatusEvents").add({
    roomCode: "E2E-OI-02",
    kind: "status",
    from: "available",
    to: "occupied",
    at: now,
    isSimulated: false,
  });

  const today = wibDay();
  await db().doc(`visitDays/${today}`).set({
    sources: { poster: 7, bagikan: 2, tautan: 1, langsung: 4 },
    pages: { katalog: 14 },
    updatedAt: now,
  });
  await db().doc(`whatsappClickDays/${today}`).set({
    counts: { "E2E-OI-01": 3 },
    bySource: { poster: 2, langsung: 1 },
    updatedAt: now,
  });
  for (const [index, replyType] of REPLY_TYPES.entries()) {
    await db().collection("chatEvents").add({
      day: today,
      intent: null,
      isConfident: null,
      generatedBy: "generative",
      fallbackReason: null,
      roomCodesCount: 0,
      answerPath: "retrieval",
      replyType,
      partial: false,
      nearestTopic: replyType === "no_data" ? "faq:hewan" : replyType === "handoff" ? "room" : null,
      createdAt: Timestamp.fromMillis(Date.now() - index * 1000),
    });
  }
}

async function seedAnswers(): Promise<void> {
  const base = Date.now();
  const answers = [
    { text: "Jawaban lama E2E-OI.", replyType: "no_data", answerPath: "fallback", sourceIds: [] },
    {
      text: "Boleh <b>tebal</b>, alamatnya [alamat] dan nomor [disamarkan].",
      replyType: "answer",
      answerPath: "retrieval",
      sourceIds: ["faq:E2E-OI-FAQ", "E2E-OI-01"],
    },
  ];
  for (const [index, answer] of answers.entries()) {
    const createdAt = Timestamp.fromMillis(base - (answers.length - index) * 60_000);
    await db().collection("chatAnswers").add({
      ...answer,
      day: wibDay(),
      createdAt,
      expiresAt: Timestamp.fromMillis(createdAt.toMillis() + 90 * DAY_MS),
    });
  }
}

async function expectNoHorizontalOverflow(page: Page, width: number): Promise<void> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

function pdfPageCount(pdf: Buffer): number {
  return (pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;
}

async function expectOwnerSheet(page: Page, name: string) {
  // A4 minus two 12 mm margins on each axis, rounded down to CSS pixels.
  await page.setViewportSize({ width: 702, height: 1031 });
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await expectPanelNavigationHidden(page);
  await expect(page.getByTestId("owner-summary-nav")).toBeHidden();
  await expect(page.getByTestId("owner-action-brief")).toBeVisible();
  await expect(page.getByTestId("owner-summary-maintenance")).toBeVisible();
  const sheet = page.getByTestId("owner-summary");
  const issues = await sheet.evaluate((root) => {
    const errors: string[] = [];
    for (const el of [root, ...root.querySelectorAll("*")]) {
      if (!el.getClientRects().length) continue;
      const style = getComputedStyle(el);
      if (style.color !== "rgb(0, 0, 0)" || !["rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"].includes(style.backgroundColor)) {
        errors.push(el.tagName + " colour");
      }
      if (parseFloat(style.borderTopWidth) && style.borderTopColor !== "rgb(0, 0, 0)") errors.push("border");
      if (parseFloat(style.fontSize) < 12 || el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
        errors.push(el.tagName + " size: " + el.textContent?.slice(0, 60));
      }
    }
    return errors;
  });
  const pdf = await page.pdf({
    path: test.info().outputPath(name + ".pdf"), format: "A4", preferCSSPageSize: true, printBackground: true,
  });
  expect(issues).toEqual([]);
  expect(pdfPageCount(pdf)).toBe(1);
  const box = pdf.toString("latin1").match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/);
  expect(Math.abs(Number(box?.[1]) - 595)).toBeLessThan(2);
  expect(Math.abs(Number(box?.[2]) - 842)).toBeLessThan(2);
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize({ width: 360, height: 780 });
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("access control and resilience (R1.12, R4.9, R5.1)", () => {
  test("redirects without a session (307), forged cookie, and non-admin, without leaking data", async ({
    page,
    context,
    request,
  }) => {
    await seedSummaryData();
    await seedAnswers();
    for (const route of [...ROUTES, "/pengelola/ringkasan?bulan=2026-11"]) {
      await context.clearCookies();
      const raw = await request.get(route, { maxRedirects: 0 });
      expect(raw.status(), route).toBe(307);
      expect(raw.headers().location ?? "", route).toContain("/pengelola/masuk");
      const body = await raw.text();
      expect(body, route).not.toContain("E2E-OI");
      expect(body, route).not.toContain("Contoh tindakan pemilik");
    }

    await setSessionCookie(context, "cookie-palsu");
    for (const route of ROUTES) {
      const response = await page.goto(route);
      await expect(page).toHaveURL(SIGN_IN_URL);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
      await expect(page.getByText("E2E-OI")).toHaveCount(0);
    }

    const nonAdmin = await accountWithSession({ admin: false });
    await setSessionCookie(context, nonAdmin.sessionCookie);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(SIGN_IN_URL);
      await expect(page.getByText("E2E-OI")).toHaveCount(0);
    }
  });

  test("shows SessionUnavailable when Authentication is down and LoadFailed when Firestore is down", async ({
    page,
    context,
  }) => {
    const account = await signInAsManager(context);
    const authDownBase = serverUrl(AUTH_DOWN_SERVER.port);
    for (const route of ROUTES) {
      const response = await page.goto(`${authDownBase}${route}`);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
      await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
      const html = await page.content();
      expect(html).not.toContain(account.email);
      expect(html).not.toContain(account.uid);
    }

    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const firestoreDownBase = serverUrl(FIRESTORE_DOWN_SERVER.port);
    const month = wibDay().slice(0, 7);
    for (const [route, retry] of [
      [`/pengelola/ringkasan?bulan=${month}`, `/pengelola/ringkasan?bulan=${month}`],
      ["/pengelola/chatbot", "/pengelola/chatbot"],
    ] as const) {
      const response = await page.goto(`${firestoreDownBase}${route}`);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
      const alert = page.locator("main").getByRole("alert");
      await expect(alert).toBeVisible();
      await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", retry);
      await expect(page.getByTestId("owner-summary-rooms-empty")).toHaveCount(0);
      await expect(page.getByTestId("owner-action-brief")).toHaveCount(0);
      await expect(page.getByTestId("chat-answers-empty")).toHaveCount(0);
    }
    await page.goto(firestoreDownBase + "/pengelola/ringkasan?demo=1");
    await expect(page.getByTestId("demo-sheet").locator("li")).toHaveCount(3);
  });
});

test.describe("/pengelola/ringkasan (R1, R2.4, R2.5)", () => {
  test("isolates the labelled owner demo from the selected month, screen and A4 (R4)", async ({ page, context }) => {
    await signInAsManager(context);
    await seedSummaryData();
    const profile = db().doc("siteSettings/kostProfile");
    await profile.set({ gender: "putra", officialDataFrom: null });
    const before = (await profile.get()).data();
    const url = "/pengelola/ringkasan?bulan=" + wibDay().slice(0, 7);
    await page.goto(url);
    await expect(page.getByTestId("owner-action-brief").locator("li")).toHaveCount(0);
    await expect(page.getByTestId("owner-summary")).toContainText("E2E-OI");
    await page.getByRole("link", { name: "Lihat demo tindakan" }).click();
    const demo = page.getByTestId("demo-sheet");
    await expect(demo.getByText("Data simulasi", { exact: true })).toBeVisible();
    await expect(demo.locator("li")).toHaveCount(3);
    await expect(demo).toContainText("3 laporan");
    await expect(demo).toContainText("2 kamar");
    await expect(demo).toContainText("3 pertanyaan");
    await expect(demo).not.toContainText("Data resmi");
    await expect(page.getByTestId("owner-summary")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("E2E-OI");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectNoHorizontalOverflow(page, 1280);
    await expectDemoSheet(page, "actions-demo");
    await demo.getByRole("link", { name: "Kembali ke data usaha" }).click();
    await expect(page).toHaveURL(url);
    await expect(page.getByTestId("owner-summary")).toContainText("E2E-OI");
    await expect(demo).toHaveCount(0);
    for (const value of ["", "unknown", "1&demo=1"]) {
      await page.goto(url + "&demo=" + value);
      await expect(demo.getByRole("alert")).toBeVisible();
      await expect(demo.locator("li")).toHaveCount(0);
      await expect(page.getByTestId("owner-summary")).toHaveCount(0);
    }
    expect((await profile.get()).data()).toEqual(before);
  });

  test("owner actions use official evidence and fit a dense mixed month on one A4 without ML", async ({ page, context }) => {
    await signInAsManager(context);
    const at = Timestamp.fromDate(new Date("2026-10-31T17:00:00Z"));
    await db().doc("siteSettings/kostProfile").set({ gender: "putra", officialDataFrom: "2026-11-15" });
    for (const suffix of ["1", "2", "3"]) {
      await seedRoom("E2E-OI-WWWWWWWWWWWW" + suffix, { status: "available", statusUpdatedAt: at });
    }
    for (const day of ["2026-11-02", "2026-11-30"]) {
      const sources = { poster: 30, bagikan: 10, tautan: 5, langsung: 3 };
      await db().doc("visitDays/" + day).set({ sources, pages: { katalog: 48 } });
      await db().doc("whatsappClickDays/" + day).set({ bySource: sources });
      for (const replyType of [...REPLY_TYPES, null]) {
        await db().collection("chatEvents").add({
          day, replyType, generatedBy: "generative", partial: replyType === "answer", createdAt: at,
        });
      }
    }
    for (const category of ["electricity", "water", "bathroom", "furniture", "door_lock", "internet", "other"]) {
      const fields = { category, location: "shared", reportedDay: "2026-11-15", note: "Catatan internal uji." };
      await db().collection("maintenanceLogs").add({ ...fields, status: "reported" });
      await db().collection("maintenanceLogs").add({ ...fields, status: "done", doneDay: "2026-11-30" });
    }
    await page.goto("/pengelola/ringkasan?bulan=2026-11");
    const brief = page.getByTestId("owner-action-brief");
    await expect(brief).toContainText("Bahan pertimbangan pemilik");
    await expect(brief.getByText("Untuk rencana bulan depan")).toBeVisible();
    await expect(brief.locator('li > span[aria-hidden="true"]')).toHaveText(["1", "2", "3"]);
    await expect(brief).toContainText("15 November 2026 sampai 30 November 2026 (WIB)");
    await expect(brief).toContainText("rekap bulanan juga memuat masa uji coba");
    await expect(brief.getByRole("listitem")).toHaveText([
      /7 laporan yang belum tercatat selesai/, /Cek ulang ketersediaan 3 kamar yang saat itu kosong/,
      /3 pertanyaan yang belum terjawab tuntas atau dialihkan/,
    ]);
    await expect(page.getByTestId("owner-summary-trial")).toHaveAttribute("data-trial", "partial");
    await expect(page.getByTestId("owner-summary-vacant").locator("li")).toHaveCount(3);
    await expect(page.getByTestId("owner-summary-sources").locator("li")).toHaveCount(4);
    await expect(page.getByTestId("owner-summary-chat").locator("li")).toHaveCount(11);
    await expect(page.getByTestId("owner-summary-maintenance-rows").locator("li")).toHaveCount(7);
    await expect(page.getByTestId("owner-summary")).not.toContainText(/Catatan internal|Rp\d|pembayaran/);
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectNoHorizontalOverflow(page, 1280);
    await expectOwnerSheet(page, "mixed");
  });

  test("owner actions leave the list out on empty official and trial sheets", async ({ page, context }) => {
    await signInAsManager(context);
    await db().doc("siteSettings/kostProfile").set({ gender: "putra", officialDataFrom: "2026-11-01" });
    await page.goto("/pengelola/ringkasan?bulan=2026-11");
    const brief = page.getByTestId("owner-action-brief");
    await expect(brief).toContainText("Belum ada tindakan yang dapat disarankan");
    await expect(brief.getByText("Untuk rencana bulan depan")).toHaveCount(0);
    await expect(brief.getByRole("listitem")).toHaveCount(0);
    await expectOwnerSheet(page, "empty");
    await page.getByRole("link", { name: "Bulan sebelumnya" }).click();
    await expect(brief).toContainText("Saran menunggu data resmi");
    await expect(brief.getByRole("listitem")).toHaveCount(0);
    await expectOwnerSheet(page, "trial");
  });

  test("opens from the dashboard, shows the month in big numbers, fits 360 px and 1280 px, and prints on one A4 page", async ({
    page,
    context,
  }) => {
    await seedSummaryData();
    await signInAsManager(context);
    await page.addInitScript(() => {
      (window as unknown as { __printCalls: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls: number }).__printCalls += 1;
      };
    });

    // panel-figma-v4 Task 4: the dashboard link "Ringkasan bulanan" became
    // the "Ringkasan" row of Lainnya on a phone.
    await page.goto("/pengelola/lainnya");
    await page.getByTestId("lainnya-rows").getByRole("link", { name: "Ringkasan" }).click();
    await expect(page).toHaveURL(/\/pengelola\/ringkasan$/);
    const summary = page.getByTestId("owner-summary");
    await expect(summary).toBeVisible();

    await expect(page.getByTestId("owner-summary-occupied").locator("p").first()).toHaveText("2");
    await expect(page.getByTestId("owner-summary-available").locator("p").first()).toHaveText("4");
    await expect(page.getByTestId("owner-summary-unconfirmed").locator("p").first()).toHaveText("1");
    await expect(page.getByTestId("owner-summary-move-ins").locator("p").first()).toHaveText("1");
    await expect(page.getByTestId("owner-summary-vacant").locator("li")).toHaveCount(3);
    await expect(page.getByTestId("owner-summary-vacant").locator("li").first()).toContainText("E2E-OI-01");
    await expect(page.getByTestId("owner-summary-vacant").locator("li").first()).toContainText("20 hari");
    await expect(page.getByTestId("owner-summary-visits").locator("p").first()).toHaveText("14");
    await expect(page.getByTestId("owner-summary-clicks").locator("p").first()).toHaveText("3");
    await expect(page.getByTestId("owner-summary-chat-total").locator("p").first()).toHaveText("10");
    await expect(page.getByTestId("owner-summary-chat").locator("li")).toHaveCount(10);
    await expect(summary).not.toContainText("E2E-OI-SIM");
    await expect(summary).not.toContainText("E2E-OI-DRAF");
    // R1.9: no money in the summary.
    await expect(summary).not.toContainText(/Rp|rupiah|harga|bayar/i);
    // R2.4: no official start date yet, with a link to the profile.
    await expect(page.getByTestId("owner-summary-trial")).toHaveAttribute("data-trial", "unset");
    await expect(page.getByTestId("owner-action-brief")).toContainText("Saran menunggu tanggal mulai data resmi");
    await expect(page.getByTestId("owner-action-brief").getByRole("listitem")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Buka profil kost" })).toHaveAttribute("href", "/pengelola/profil-kost");
    await expect(page.getByRole("link", { name: "Bulan berikutnya" })).toHaveCount(0);

    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.getByRole("button", { name: "Cetak / simpan PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(summary).toBeVisible();
    await expectNoHorizontalOverflow(page, 1280);

    // Print preview: the panel header, month navigation, and button are hidden,
    // and the whole summary fits one A4 page.
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: "print" });
    // panel-figma-v4 Task 4: the panel header became the panel navigation.
    await expectPanelNavigationHidden(page);
    await expect(page.getByTestId("owner-summary-nav")).toBeHidden();
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toBeHidden();
    await expect(page.getByTestId("owner-summary-month")).toBeVisible();
    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    expect(pdfPageCount(pdf)).toBe(1);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 360, height: 780 });
  });

  test("handles an invalid month, the previous months, and the trial period", async ({ page, context }) => {
    await signInAsManager(context);
    const month = wibDay().slice(0, 7);
    const previous = shiftMonth(month, -1);
    const twoBack = shiftMonth(month, -2);
    await db().doc("siteSettings/kostProfile").set({
      gender: "putra",
      electricityIncluded: "tidak_diketahui",
      sharedFacilities: [],
      nearestCampus: null,
      distNearestCampusKm: null,
      officialDataFrom: `${previous}-01`,
      updatedAt: Timestamp.now(),
    });

    const response = await page.goto("/pengelola/ringkasan?bulan=2999-01");
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByTestId("owner-summary-invalid-month")).toBeVisible();
    await expect(page.getByTestId("owner-summary-rooms-empty")).toBeVisible();
    await expect(page.getByTestId("owner-summary-traffic-empty")).toBeVisible();
    await expect(page.getByTestId("owner-summary-chat-empty")).toBeVisible();

    await page.getByRole("link", { name: "Bulan sebelumnya" }).click();
    await expect(page).toHaveURL(new RegExp(`bulan=${previous}$`));
    await expect(page.getByTestId("owner-summary-invalid-month")).toHaveCount(0);
    await expect(page.getByTestId("owner-summary-trial")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Bulan berikutnya" })).toHaveAttribute(
      "href",
      `/pengelola/ringkasan?bulan=${month}`,
    );

    await page.goto(`/pengelola/ringkasan?bulan=${twoBack}`);
    await expect(page.getByTestId("owner-summary-trial")).toHaveAttribute("data-trial", "trial");
    await expect(page.getByTestId("owner-summary-trial")).toContainText("Masa uji coba");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
  });
});

test.describe("/pengelola/chatbot (R4.7, R4.8, R4.12)", () => {
  test("opens from the dashboard, lists answers newest first as plain text, fits 360 px and 1280 px", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/chatbot");
    await expect(page.getByTestId("chat-answers-empty")).toBeVisible();

    await seedAnswers();
    // panel-figma-v4 Task 4: the dashboard link "Riwayat chatbot" became the
    // "Chatbot" row of Lainnya on a phone.
    await page.goto("/pengelola/lainnya");
    await page.getByTestId("lainnya-rows").getByRole("link", { name: "Chatbot" }).click();
    await expect(page).toHaveURL(/\/pengelola\/chatbot$/);
    const items = page.getByTestId("chat-answer");
    await expect(items).toHaveCount(2);
    await expect(items.first().getByTestId("chat-answer-text")).toHaveText(
      "Boleh <b>tebal</b>, alamatnya [alamat] dan nomor [disamarkan].",
    );
    await expect(items.first().locator("b")).toHaveCount(0);
    await expect(items.first()).toContainText("Dijawab");
    await expect(items.first()).toContainText("Dari data dan FAQ (Gemini)");
    await expect(items.first().getByTestId("chat-answer-sources")).toHaveText("faq:E2E-OI-FAQ, E2E-OI-01");
    await expect(items.nth(1)).toContainText("Belum ada info");
    await expect(items.nth(1)).toContainText("Jawaban tetap (tanpa Gemini)");
    await expect(page.getByTestId("chat-answers-note")).toContainText("Pertanyaan pengunjung tidak disimpan");

    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(items.first()).toBeVisible();
    await expectNoHorizontalOverflow(page, 1280);

    await page.emulateMedia({ media: "print" });
    await expectPanelNavigationHidden(page);
    await expect(items.first()).toBeVisible();
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 360, height: 780 });
  });
});

test.describe("/pengelola/indikator unanswered topics (R3.5 to R3.7)", () => {
  test("shows the nearest topics of no_data and handoff answers without question text", async ({ page, context }) => {
    await seedSummaryData();
    await signInAsManager(context);
    await page.goto("/pengelola/indikator");
    const table = page.getByTestId("unanswered-topics-table");
    await expect(table).toBeVisible();
    const hewan = table.locator('[data-topic="faq:hewan"]');
    await expect(hewan).toContainText("FAQ: Hewan peliharaan");
    await expect(hewan.locator("td").nth(1)).toHaveText("1");
    const room = table.locator('[data-topic="room"]');
    await expect(room.locator("td").nth(3)).toHaveText("1");
    await expect(page.getByTestId("unanswered-topics-note")).toContainText("bukan isi pertanyaan");
    await expectFitsPhoneWidth(page);

    await clearFirestore();
    await page.goto("/pengelola/indikator");
    await expect(page.getByTestId("unanswered-topics-empty")).toBeVisible();
  });

  // panel-figma-v4 Task 19 (R14.1, K20, T13-8; [turunan PF31]). The Poppins
  // files have no equal-width digits, so this checks the style, not the width
  // of the digits (docs/testing/panel-figma-v4.md, Task 19).
  for (const width of [360, 1280]) {
    test(`the numbers of every table are right aligned with tabular-nums, and a wide table scrolls inside its card, at ${width} px (T13-8)`, async ({
      page,
      context,
    }) => {
      await seedSummaryData();
      await signInAsManager(context);
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/pengelola/indikator");
      await expect(page.getByTestId("unanswered-topics-table")).toBeVisible();
      for (const id of ["occupancy-table", "traffic-source-table", "chatbot-intent-table", "unanswered-topics-table"]) {
        const table = page.getByTestId(id);
        const look = await table.evaluate((el) => {
          const scroller = el.parentElement as HTMLElement;
          const card = scroller.parentElement as HTMLElement;
          return {
            rows: el.querySelectorAll("tbody tr").length,
            numbers: getComputedStyle(el).fontVariantNumeric,
            // The heading and the cells of every column after the first.
            aligned: Array.from(new Set(Array.from(el.querySelectorAll("tr > :not(:first-child)"), (cell) => getComputedStyle(cell).textAlign))),
            overflow: getComputedStyle(scroller).overflowX,
            inside: scroller.getBoundingClientRect().right <= card.getBoundingClientRect().right + 0.5,
          };
        });
        expect(look.rows, id).toBeGreaterThan(0);
        expect(look, id).toMatchObject({ numbers: "tabular-nums", aligned: ["right"], overflow: "auto", inside: true });
      }
      for (const count of await page.getByTestId("filter-usage-count").all()) {
        await expect(count).toHaveCSS("font-variant-numeric", "tabular-nums");
        await expect(count).toHaveCSS("text-align", "right");
      }
      await expectNoHorizontalOverflow(page, width);
      if (width === 360) {
        // The widest table still scrolls in place at 360 px.
        const scroller = page.getByTestId("occupancy-table").locator("..");
        expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
        expect(await scroller.evaluate((el) => ((el.scrollLeft = 1000), el.scrollLeft))).toBeGreaterThan(0);
      }
    });
  }
});
