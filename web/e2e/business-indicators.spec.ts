import { expect, test, type BrowserContext } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { addWibDaysTo, formatWibCalendarDate } from "@/lib/business-indicators";
import { CSV_DAILY_FILTER_ROW_SOURCE, CSV_DAILY_HEADER, CSV_STATUS_HEADER } from "@/lib/indicators-csv";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { expectDemoSheet } from "./demo-sheet-helpers";
import { AUTH_DOWN_SERVER, FIRESTORE_DOWN_SERVER, SERVERS, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// business-indicators Task 5 (R1 to R5): end-to-end verification of
// /pengelola/indikator, /pengelola/indikator/unduh, ?dari= attribution through
// WhatsApp click, manager exclusion, 360 px & 1280 px layout, and resilience.
// Every room is made up (codes E2E-BI-...); no price is Rp600 ribu.

const SIGN_IN_URL = /\/pengelola\/masuk$/;

function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function stubWhatsapp(context: BrowserContext): Promise<void> {
  await context.route(/^https:\/\/wa\.me\//, (route) =>
    route.fulfill({ status: 200, contentType: "text/plain", body: "" }),
  );
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("access control and resilience (R4)", () => {
  test("rejects unauthenticated, forged-cookie, and non-admin requests to /pengelola/indikator and /pengelola/indikator/unduh (R4.1)", async ({
    page,
    context,
    request,
  }) => {
    await seedRoom("E2E-BI-SEC", { status: "available", monthlyPrice: 900000 });

    // Without session cookie: proxy.ts redirects GET with 307 to /pengelola/masuk.
    for (const route of [
      "/pengelola/indikator",
      "/pengelola/indikator?demo=1",
      "/pengelola/indikator/unduh?jenis=status",
      "/pengelola/indikator/unduh?jenis=harian",
    ]) {
      await context.clearCookies();
      const raw = await request.get(route, { maxRedirects: 0 });
      expect(raw.status(), route).toBe(307);
      expect(raw.headers().location ?? "", route).toContain("/pengelola/masuk");
      expect(await raw.text(), route).not.toContain("E2E-BI-SEC");
    }

    // Forged cookie: page redirects to sign-in, download route returns 401 no-store.
    await setSessionCookie(context, "cookie-palsu");
    const forgedPage = await page.goto("/pengelola/indikator");
    await expect(page).toHaveURL(SIGN_IN_URL);
    expect(forgedPage?.headers()["cache-control"] ?? "").toContain("no-store");
    await page.goto("/pengelola/indikator?demo=1");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByText("E2E-BI-SEC")).toHaveCount(0);

    const forgedCsv = await request.get("/pengelola/indikator/unduh?jenis=status", {
      headers: { cookie: "__session=cookie-palsu" },
      maxRedirects: 0,
    });
    expect(forgedCsv.status()).toBe(401);
    expect(forgedCsv.headers()["cache-control"] ?? "").toContain("no-store");
    expect(await forgedCsv.text()).not.toContain("E2E-BI-SEC");

    // Non-admin account: rejected identically.
    const nonAdmin = await accountWithSession({ admin: false });
    await setSessionCookie(context, nonAdmin.sessionCookie);
    await page.goto("/pengelola/indikator");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await page.goto("/pengelola/indikator?demo=1");
    await expect(page).toHaveURL(SIGN_IN_URL);
    const nonAdminCsv = await request.get("/pengelola/indikator/unduh?jenis=harian", {
      headers: { cookie: `__session=${nonAdmin.sessionCookie}` },
      maxRedirects: 0,
    });
    expect(nonAdminCsv.status()).toBe(401);
  });

  test("handles AUTH_DOWN and FIRESTORE_DOWN cleanly without leaking data or showing fake empty state (R4.3, R4.4)", async ({
    page,
    context,
    request,
  }) => {
    const account = await signInAsManager(context);

    const authDownBase = serverUrl(AUTH_DOWN_SERVER.port);
    const authRes = await page.goto(`${authDownBase}/pengelola/indikator`);
    expect(authRes?.status()).toBe(200);
    expect(authRes?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
    const authHtml = await page.content();
    expect(authHtml).not.toContain(account.email);
    expect(authHtml).not.toContain(account.uid);
    await page.goto(authDownBase + "/pengelola/indikator?demo=1");
    await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
    await expect(page.getByTestId("demo-sheet")).toHaveCount(0);
    await page.goto(authDownBase + "/pengelola/profil-kost");
    await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
    await expect(page.getByTestId("official-preview")).toHaveCount(0);

    const authCsv = await request.get(`${authDownBase}/pengelola/indikator/unduh?jenis=status`, {
      headers: { cookie: `__session=${account.sessionCookie}` },
      maxRedirects: 0,
    });
    expect(authCsv.status()).toBe(503);
    expect(authCsv.headers()["set-cookie"]).toBeUndefined();

    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const firestoreDownBase = serverUrl(FIRESTORE_DOWN_SERVER.port);
    const fsRes = await page.goto(`${firestoreDownBase}/pengelola/indikator?rumah=depan`);
    expect(fsRes?.status()).toBe(200);
    expect(fsRes?.headers()["cache-control"] ?? "").toContain("no-store");
    const alert = page.locator("main").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute(
      "href",
      "/pengelola/indikator?rumah=depan",
    );
    await expect(page.getByTestId("occupancy-empty")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Perbandingan saluran promosi" })).toHaveCount(0);

    const fsCsv = await request.get(`${firestoreDownBase}/pengelola/indikator/unduh?jenis=status`, {
      headers: { cookie: `__session=${account.sessionCookie}` },
      maxRedirects: 0,
    });
    expect(fsCsv.status()).toBe(503);
    await page.goto(firestoreDownBase + "/pengelola/indikator?siklus=1");
    await expect(alert).toContainText("Siklus kamar belum bisa dimuat");
    await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/pengelola/indikator?siklus=1");
    await page.goto(firestoreDownBase + "/pengelola/indikator?demo=1");
    await expect(page.getByTestId("demo-sheet").getByRole("table")).toHaveCount(4);
    await page.goto(firestoreDownBase + "/pengelola/profil-kost");
    await expect(alert).toContainText("Profil kost belum bisa dimuat");
    await expect(page.getByTestId("official-preview")).toHaveCount(0);
  });
});

test.describe("Fitur 1 & 3 — /pengelola/indikator, GET filters, empty state, and CSV downloads", () => {
  test("shows clear empty state without 0% when only simulated or draft rooms exist (R1.8)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-BI-SIM", {
      status: "available",
      dataSource: "simulated",
      statusSource: "simulated",
    });
    await seedRoom("E2E-BI-DRF", { status: "available", verificationStatus: "draft" });
    await signInAsManager(context);

    await page.goto("/pengelola/indikator");
    await expect(page.getByTestId("occupancy-empty")).toContainText(
      "Belum ada kamar asli terverifikasi untuk dihitung indikator keterisiannya.",
    );
    await expect(page.getByTestId("occupancy-table")).toHaveCount(0);
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toContain("0%");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
  });

  test("navigates from dashboard, filters by house/ac/period, ignores invalid params, downloads both CSVs, and fits 360 px & 1280 px (R1, R3, R5)", async ({
    page,
    context,
    request,
  }) => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    await seedRoom("E2E-BI-F1", {
      roomType: "AC Depan",
      monthlyPrice: 1_200_000,
      houseLocation: "front",
      hasAc: true,
      status: "available",
      statusUpdatedAt: Timestamp.fromDate(tenDaysAgo),
    });
    await seedRoom("E2E-BI-B1", {
      roomType: "Non-AC Belakang",
      monthlyPrice: 750_000,
      houseLocation: "back",
      hasAc: false,
      status: "occupied",
      statusUpdatedAt: Timestamp.fromDate(threeDaysAgo),
    });
    await db().collection("roomStatusEvents").add({
      roomCode: "E2E-BI-F1",
      kind: "status",
      from: "unconfirmed",
      to: "available",
      at: Timestamp.fromDate(tenDaysAgo),
      isSimulated: false,
    });

    const account = await signInAsManager(context);

    const foreignHosts: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith("http://") && !url.startsWith("https://")) return;
      const host = new URL(url).hostname;
      if (host !== "127.0.0.1" && host !== "localhost") foreignHosts.push(url);
    });

    await page.goto("/pengelola");
    // panel-figma-v4 Task 4: the dashboard link "Indikator usaha" became the
    // bottom tab "Indikator".
    await page.getByRole("navigation", { name: "Navigasi panel" }).getByRole("link", { name: "Indikator" }).click();
    await expect(page).toHaveURL(/\/pengelola\/indikator$/);

    await expect(page.getByTestId("data-recorded-since")).toContainText("Data tercatat sejak");
    await expect(page.getByTestId("longest-vacant")).toContainText("E2E-BI-F1");
    await expect(page.getByTestId("longest-vacant")).toContainText("Kosong sejak 10 hari");
    await expect(page.getByTestId("occupancy-month-row")).toHaveCount(3);
    await expect(page.getByTestId("traffic-disclaimer")).toContainText("bukan jumlah penyewa");

    // Filter GET: back house, non-AC, 1 month.
    await page.locator("#ind-rumah").selectOption("belakang");
    await page.locator("#ind-ac").selectOption("tidak");
    await page.locator("#ind-periode").selectOption("1-bulan");
    await page.getByRole("button", { name: "Terapkan" }).click();
    await expect(page).toHaveURL(/rumah=belakang/);
    await expect(page).toHaveURL(/ac=tidak/);
    await expect(page).toHaveURL(/periode=1-bulan/);
    await expect(page.getByTestId("occupancy-month-row")).toHaveCount(1);
    await expect(page.getByTestId("longest-vacant")).toHaveCount(0);

    // Invalid query parameters safely fall back without 500 (R1.7).
    const invalidRes = await page.goto("/pengelola/indikator?rumah=x&ac=y&periode=99");
    expect(invalidRes?.status()).toBe(200);
    await expect(page.getByTestId("occupancy-month-row")).toHaveCount(3);

    // Check 360 px fit, touch targets, and 1280 px fit (R5.1, R5.2).
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
    await page.setViewportSize({ width: 360, height: 800 });
    expect(foreignHosts).toEqual([]);

    // Download both CSV endpoints with admin cookie (R3.1 to R3.3).
    const statusCsv = await request.get("/pengelola/indikator/unduh?jenis=status", {
      headers: { cookie: `__session=${account.sessionCookie}`, "sec-fetch-site": "same-origin" },
    });
    expect(statusCsv.status()).toBe(200);
    expect(statusCsv.headers()["content-type"]).toBe("text/csv; charset=utf-8");
    expect(statusCsv.headers()["cache-control"]).toBe("no-store");
    const statusBody = await statusCsv.text();
    expect(statusBody.split("\n")[0]).toBe(CSV_STATUS_HEADER);
    expect(statusBody).toContain("E2E-BI-F1,depan,ya,status,unconfirmed,available,");
    expect(statusBody).not.toContain(account.email);
    expect(statusBody).not.toContain(account.uid);

    const dailyCsv = await request.get("/pengelola/indikator/unduh?jenis=harian", {
      headers: { cookie: `__session=${account.sessionCookie}`, "sec-fetch-site": "same-origin" },
    });
    expect(dailyCsv.status()).toBe(200);
    expect(dailyCsv.headers()["content-type"]).toBe("text/csv; charset=utf-8");
    expect(dailyCsv.headers()["cache-control"]).toBe("no-store");
    expect((await dailyCsv.text()).split("\n")[0]).toBe(CSV_DAILY_HEADER);

    const invalidCsv = await request.get("/pengelola/indikator/unduh?jenis=salah", {
      headers: { cookie: `__session=${account.sessionCookie}`, "sec-fetch-site": "same-origin" },
    });
    expect(invalidCsv.status()).toBe(422);
  });
});

test("shows only observed closed days and repeated maintenance per room with independent coverage", async ({
  page, context, request,
}) => {
  const url = "/pengelola/indikator?siklus=1";
  expect((await request.get(url, { maxRedirects: 0 })).status()).toBe(307);
  await signInAsManager(context);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(url);
  await expect(page.getByText(/Belum ada kamar aktif terverifikasi/)).toBeVisible();
  const day = (offset: number) => addWibDaysTo(wibToday(), offset);
  const at = (offset: number, hour = "01") => Timestamp.fromDate(new Date(`${day(offset)}T${hour}:00:00Z`));
  const code = "E2E-SIKLUS-01";
  await seedRoom(code, { status: "occupied", createdAt: at(-12), statusUpdatedAt: at(-2) });
  await seedRoom("SEMU", { dataSource: "simulated" });
  for (const [offset, hour, from, to] of [
    [-10, "01", "occupied", "occupied"], [-8, "01", "occupied", "available"],
    [-8, "03", "available", "occupied"], [-5, "01", "occupied", "available"], [-2, "01", "available", "occupied"],
  ] as const) {
    await db().collection("roomStatusEvents").add({
      roomCode: code, kind: "status", from, to, at: at(offset, hour), isSimulated: false,
    });
  }
  for (const offset of [-6, -4, 0]) {
    await db().collection("maintenanceLogs").add({
      location: code, category: "water", note: "CATATAN-UJI", status: "reported", reportedDay: day(offset),
    });
  }
  await page.goto("/pengelola/indikator?siklus=tidak");
  await page.getByRole("link", { name: "Siklus dan perawatan per kamar" }).click();
  const card = page.getByTestId("cycle-room");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(code);
  await expect(card).toContainText("Air (2)");
  await expect(card).not.toContainText("CATATAN-UJI");
  await expect(card.getByText("Siklus selesai").locator("..").locator("dd")).toHaveText("1");
  await expect(card.getByText("Median hari kosong").locator("..").locator("dd")).toHaveText("3");
  await expect(page.getByTestId("cycle-review")).toContainText(formatWibCalendarDate(day(-8)));
  await expect(page.getByText(/Masa uji coba/)).toBeVisible();
  await expectFitsPhoneWidth(page);
  await expectTouchTargets(page);
  await db().doc("siteSettings/kostProfile").set({ gender: "putri", officialDataFrom: day(-4) });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(page.getByText(/Periode resmi/)).toBeVisible();
  await expect(card).toContainText("4 hari tercatat");
  await expect(card).toContainText("Belum ada siklus");
  await expect(card).not.toContainText("Air (2)");
  await expect(page.getByTestId("cycle-review")).toHaveCount(0);
  await page.getByRole("link", { name: "Kembali ke indikator" }).click();
  await expect(page.getByTestId("occupancy-table")).toBeVisible();
});

test.describe("channel comparison without ML (promotion-channel-insights R1–R3)", () => {
  test("keeps demo traffic off business reports and preserves filters on return (R4)", async ({ page, context }) => {
    await signInAsManager(context);
    const start = addWibDaysTo(wibToday(), -55);
    const profile = db().doc("siteSettings/kostProfile");
    const url = "/pengelola/indikator?rumah=depan";
    const open = page.getByRole("link", { name: "Lihat demo saluran" });
    const sheet = page.getByTestId("demo-sheet");
    await page.goto(url);
    await expect(open).toBeVisible();
    await open.click();
    await expect(sheet.getByRole("table")).toHaveCount(4);
    expect((await profile.get()).exists).toBe(false);
    await profile.set({ gender: "putra", officialDataFrom: start });
    await db().doc("visitDays/" + wibToday()).set({ sources: { poster: 9876 } });
    await page.goto(url + "&ac=invalid");
    await expect(page.getByText(/Perbandingan memerlukan 56 hari/)).toBeVisible();
    await open.click();
    await expect(sheet.getByText("Data simulasi", { exact: true })).toBeVisible();
    await expect(sheet).not.toContainText("periode resmi");
    await expect(page.getByTestId("traffic-source-table")).toHaveCount(0);
    await expect(page.locator('main a[href*="/unduh"]')).toHaveCount(0);
    const share = sheet.getByRole("table", { name: "Teks bagikan" });
    await expect(share.getByRole("row").nth(1).getByRole("cell")).toHaveText(["75", "83"]);
    await expect(share.getByRole("row").nth(2).getByRole("cell")).toHaveText(["19", "0"]);
    await expect(sheet).toContainText("Jika poster sudah dipasang");
    await expect(sheet).toContainText("Teks bagikan mencatat kunjungan tanpa klik");
    await expect(sheet).toContainText("Pertimbangkan membagikan tautan");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
    await expectDemoSheet(page, "channels-demo");
    await sheet.getByRole("link", { name: "Kembali ke data usaha" }).click();
    await expect(page).toHaveURL(url);
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId("traffic-source-table")).toBeVisible();
    for (const suffix of ["x", "1&demo=1"]) {
      await page.goto(url + "&demo=" + suffix);
      await expect(sheet.getByRole("alert")).toBeVisible();
      await expect(page.locator("main table")).toHaveCount(0);
    }
    expect((await profile.get()).data()).toEqual({ gender: "putra", officialDataFrom: start });
    await profile.update({ officialDataFrom: addWibDaysTo(wibToday(), -56) });
    await page.goto(url);
    await expect(page.getByRole("table", { name: "Teks bagikan" })).toBeVisible();
    await expect(open).toHaveCount(0);
  });

  for (const width of [360, 1280]) {
    test(`holds the comparison until 56 days and keeps the 30-day recap and CSV at ${width}px`, async ({
      page, context, request,
    }) => {
      const account = await signInAsManager(context);
      const today = wibToday();
      const day = (offset: number) => addWibDaysTo(today, offset);
      const profile = db().doc("siteSettings/kostProfile");
      await page.setViewportSize({ width, height: 800 });
      const href = "/pengelola/indikator";
      await page.goto(href);
      const comparison = page.getByRole("region", { name: "Perbandingan saluran promosi" });
      await page.getByRole("link", { name: "Lihat perbandingan promosi" }).click();
      await expect(page).toHaveURL(/#perbandingan-promosi$/);
      await expect(comparison).toBeFocused();
      await expect(comparison.getByRole("heading", { level: 2 })).toBeInViewport();
      const link = comparison.getByRole("link", { name: "Buka profil kost" });
      await expect(link).toHaveAttribute("href", "/pengelola/profil-kost");
      await page.keyboard.press("Tab");
      await link.focus();
      await expect(link).toBeFocused();
      expect(await link.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
      await expectTouchTargets(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

      await profile.set({ gender: "putra", officialDataFrom: day(-55) });
      await page.reload();
      await expect(comparison).toContainText("56 hari resmi");
      await expect(comparison).toContainText(formatWibCalendarDate(day(1)));
      await expect(comparison.getByRole("table")).toHaveCount(0);
      await profile.update({ officialDataFrom: day(-56) });
      await page.reload();
      await expect(comparison).toContainText("Belum ada aktivitas tercatat");
      await expect(comparison.getByRole("table")).toHaveCount(4);

      for (const [offset, count] of [[-57, 111], [-56, 2], [-29, 3], [-28, 1], [-1, 1], [0, 90]]) {
        await db().doc("visitDays/" + day(offset)).set({ sources: { bagikan: count }, pages: { katalog: count } });
      }
      await db().doc("whatsappClickDays/" + day(-1)).set({ bySource: { bagikan: 3, langsung: 2 } });
      await db().doc("whatsappClickDays/" + today).set({ bySource: { bagikan: 20 } });
      const response = await page.reload();
      expect(response?.headers()["cache-control"]).toContain("no-store");
      await expect(comparison.getByRole("table")).toHaveCount(4);
      await expect(comparison).toContainText("Jika poster sudah dipasang");
      await expect(comparison.locator("dt")).toHaveText(["Sebelumnya", "Terbaru"]);
      await expect(comparison.locator("dd")).toHaveText([/28 hari, WIB/, /28 hari, WIB/]);
      const share = comparison.getByRole("table", { name: "Teks bagikan" });
      await expect(share.getByRole("row").nth(1).getByRole("cell")).toHaveText(["5", "2"]);
      await expect(share.getByRole("row").nth(2).getByRole("cell")).toHaveText(["0", "3"]);
      await expect(share.getByRole("row").nth(3).getByRole("cell")).toHaveText(["0%", "150%"]);
      await expect(share.getByRole("row").nth(4).getByRole("cell")).toHaveText(["2", "2"]);
      await expect(comparison).toContainText("Kunjungan berkurang 3. Klik WhatsApp bertambah 3.");
      const direct = comparison.getByRole("table", { name: "Langsung" });
      await expect(direct.getByRole("row").nth(3).getByRole("cell")).toHaveText(["—", "—"]);
      const recap = page.locator('[data-testid="traffic-source-row"][data-source="bagikan"]');
      await expect(recap.getByTestId("source-visits")).toHaveText("95");
      await expect(recap.getByTestId("source-clicks")).toHaveText("23");
      await expectTouchTargets(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await comparison.evaluate((root) =>
        [...root.querySelectorAll("table, th, td")].every((cell) => cell.scrollWidth <= cell.clientWidth + 1),
      )).toBe(true);
      await comparison.screenshot({ path: test.info().outputPath("channel-comparison.png") });
      const original = await comparison.innerText();
      for (const query of ["?rumah=depan&ac=ya&periode=1-bulan", "?rumah=z&ac=invalid&periode=bad"]) {
        await page.goto(href + query);
        await expect(comparison).toHaveText(original, { useInnerText: true });
      }
      const csv = await request.get(href + "/unduh?jenis=harian", {
        headers: { cookie: `__session=${account.sessionCookie}`, "sec-fetch-site": "same-origin" },
      });
      const body = await csv.text();
      expect(body.split("\n")[0]).toBe(CSV_DAILY_HEADER);
      expect(body).toContain(day(-57) + ",bagikan,111,0,,ya");
      expect(body).toContain(today + ",bagikan,90,20,,tidak");
    });
  }
});

test.describe("Fitur 2 — promotion source attribution through WhatsApp click & manager exclusion", () => {
  test("carries ?dari=poster via sessionStorage to room detail and WhatsApp click, tracks filters, deduplicates reloads, and excludes manager sessions (R2)", async ({
    page,
    context,
    request,
  }) => {
    await stubWhatsapp(context);
    await seedRoom("E2E-BI-01", {
      roomType: "AC KMD",
      monthlyPrice: 1_250_000,
      hasAc: true,
      facilities: ["bed", "private_bathroom"],
      houseLocation: "front",
      status: "available",
    });

    const visitPayloads: string[] = [];
    page.on("request", (req) => {
      if (req.url().endsWith("/api/visits")) {
        visitPayloads.push(req.postData() ?? "");
      }
    });

    // 1. Visitor lands from poster QR -> 1 visit with source=poster, tersedia=true.
    const firstVisit = page.waitForResponse("**/api/visits");
    await page.goto("/?tersedia=1&dari=poster");
    expect((await firstVisit).status()).toBe(204);
    await expect(page.locator('[data-testid="room-card"][data-code="E2E-BI-01"]')).toBeVisible();
    // Share card on the catalogue stays ?dari=tautan even when opened with ?dari=poster (BI9).
    await expect(page.getByTestId("share-catalog").getByLabel("Tautan katalog")).toHaveValue(
      `${SERVERS[0].publicBaseUrl}/?dari=tautan`,
    );

    // Reloading same catalog filter state in same tab must NOT send another visit (BI4).
    await page.reload();
    await expect(page.locator('[data-testid="room-card"][data-code="E2E-BI-01"]')).toBeVisible();
    await page.waitForTimeout(300);
    expect(visitPayloads).toHaveLength(1);

    // 2. Visitor applies AC + private bathroom filter -> carries source=poster from sessionStorage.
    const filterVisit = page.waitForResponse("**/api/visits");
    await page.goto("/?ac=ya&kmd=1");
    expect((await filterVisit).status()).toBe(204);

    // 3. Visitor opens room detail -> carries source=poster, then clicks WhatsApp -> attributed to poster.
    const roomVisit = page.waitForResponse("**/api/visits");
    await page.locator('[data-testid="room-card"][data-code="E2E-BI-01"]').click();
    await expect(page).toHaveURL(/\/kamar\/E2E-BI-01$/);
    expect((await roomVisit).status()).toBe(204);

    const waClick = page.waitForResponse("**/api/whatsapp-clicks");
    const chatTab = context.waitForEvent("page");
    await page.getByTestId("whatsapp-button").click();
    const tab = await chatTab;
    await tab.close();
    expect((await waClick).status()).toBe(204);

    // 3b. A second visitor arrives via a visitor-shared link (?dari=tautan) -> 2 visits & 1 WA click under tautan.
    const sharedVisitorPage = await context.newPage();
    const sharedCatalogVisit = sharedVisitorPage.waitForResponse("**/api/visits");
    await sharedVisitorPage.goto("/?dari=tautan");
    expect((await sharedCatalogVisit).status()).toBe(204);

    const sharedRoomVisit = sharedVisitorPage.waitForResponse("**/api/visits");
    await sharedVisitorPage.locator('[data-testid="room-card"][data-code="E2E-BI-01"]').click();
    await expect(sharedVisitorPage).toHaveURL(/\/kamar\/E2E-BI-01$/);
    expect((await sharedRoomVisit).status()).toBe(204);

    const sharedWaClick = sharedVisitorPage.waitForResponse("**/api/whatsapp-clicks");
    const sharedChatTab = context.waitForEvent("page");
    await sharedVisitorPage.getByTestId("whatsapp-button").click();
    const tabShared = await sharedChatTab;
    await tabShared.close();
    expect((await sharedWaClick).status()).toBe(204);
    await sharedVisitorPage.close();

    // 3c. A visitor landing with retired ?dari=label is counted as "langsung".
    const legacyLabelPage = await context.newPage();
    const legacyLabelVisit = legacyLabelPage.waitForResponse("**/api/visits");
    await legacyLabelPage.goto("/kamar/E2E-BI-01?dari=label");
    expect((await legacyLabelVisit).status()).toBe(204);
    await legacyLabelPage.close();

    // 4. Manager session visits & clicks must NOT be counted (R2.5, R2.6).
    const managerPage = await context.newPage();
    const account = await signInAsManager(context);
    const managerVisit = managerPage.waitForResponse("**/api/visits");
    await managerPage.goto("/?tersedia=1&dari=bagikan");
    expect((await managerVisit).status()).toBe(204);

    await managerPage.goto("/kamar/E2E-BI-01");
    const managerWa = managerPage.waitForResponse("**/api/whatsapp-clicks");
    const managerChatTab = context.waitForEvent("page");
    await managerPage.getByTestId("whatsapp-button").click();
    const tab2 = await managerChatTab;
    await tab2.close();
    expect((await managerWa).status()).toBe(204);

    // 5. Inspect /pengelola/indikator as manager: poster=3/1/33,3%, tautan=2/1/50%, bagikan=0/0.
    await managerPage.goto("/pengelola/indikator");
    const posterRow = managerPage.locator('[data-testid="traffic-source-row"][data-source="poster"]');
    await expect(posterRow.getByTestId("source-visits")).toHaveText("3");
    await expect(posterRow.getByTestId("source-clicks")).toHaveText("1");
    await expect(posterRow.getByTestId("source-ratio")).toHaveText("33,3%");

    const tautanRow = managerPage.locator('[data-testid="traffic-source-row"][data-source="tautan"]');
    await expect(tautanRow).toContainText("Tautan dibagikan pengunjung");
    await expect(tautanRow.getByTestId("source-visits")).toHaveText("2");
    await expect(tautanRow.getByTestId("source-clicks")).toHaveText("1");
    await expect(tautanRow.getByTestId("source-ratio")).toHaveText("50%");

    const shareRow = managerPage.locator('[data-testid="traffic-source-row"][data-source="bagikan"]');
    await expect(shareRow.getByTestId("source-visits")).toHaveText("0");
    await expect(shareRow.getByTestId("source-clicks")).toHaveText("0");

    const directRow = managerPage.locator('[data-testid="traffic-source-row"][data-source="langsung"]');
    await expect(directRow.getByTestId("source-visits")).toHaveText("1");
    await expect(directRow.getByTestId("source-clicks")).toHaveText("0");

    // Retired "label" source must not appear in table or CSV.
    await expect(managerPage.locator('[data-testid="traffic-source-row"]')).toHaveCount(4);
    await expect(managerPage.locator('[data-testid="traffic-source-row"][data-source="label"]')).toHaveCount(0);

    await expect(
      managerPage.locator('[data-testid="filter-usage-row"][data-filter="ac"]').getByTestId("filter-usage-count"),
    ).toHaveText("1");
    await expect(
      managerPage.locator('[data-testid="filter-usage-row"][data-filter="kmd"]').getByTestId("filter-usage-count"),
    ).toHaveText("1");
    await expect(
      managerPage.locator('[data-testid="filter-usage-row"][data-filter="tersedia"]').getByTestId("filter-usage-count"),
    ).toHaveText("1");

    // Daily CSV reflects the exact recorded day counts (4 sources + saringan_harian).
    const dailyCsv = await request.get("/pengelola/indikator/unduh?jenis=harian", {
      headers: { cookie: `__session=${account.sessionCookie}`, "sec-fetch-site": "same-origin" },
    });
    const csvText = await dailyCsv.text();
    const today = wibToday();
    expect(csvText).toContain(`${today},poster,3,1,`);
    expect(csvText).toContain(`${today},tautan,2,1,`);
    expect(csvText).toContain(`${today},bagikan,0,0,`);
    expect(csvText).toContain(`${today},langsung,1,0,`);
    expect(csvText).not.toContain(`${today},label,`);
    expect(csvText).toContain(`${today},${CSV_DAILY_FILTER_ROW_SOURCE},,,ac=1;kmd=1;rumah=0;tersedia=1`);
  });
});
