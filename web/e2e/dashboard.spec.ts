import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { formatWibDateTime } from "@/lib/room-format";
import { accountWithSession } from "./auth-helpers";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom, updateRoomDocument } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-dashboard task 5: the dashboard /pengelola against the room list
// /pengelola/kamar and the catalogue /, on the same emulator data, on a
// 360 px phone screen with the standalone build. Task 6: its loading,
// empty, and failure states, its access, and its screen at 360 and 1280 px.
// Every room is made up
// (codes E2E-R-...) or a labelled simulated room; no price is Rp600 ribu.
//   E2E-R-A1  available
//   E2E-R-A2  available, simulated data and status
//   E2E-R-B1  unconfirmed
//   E2E-R-B2  a status outside the list, written past the schema
//   E2E-R-C1  occupied
//   E2E-R-D1  draft, available; the latest status time of the active rooms
//   E2E-R-D2  draft, occupied
//   E2E-R-X1  inactive, available; a later status time that does not count

const TITLE = "Ringkasan kamar";
const STATUSES = ["available", "unconfirmed", "occupied"] as const;
const at = (iso: string) => Timestamp.fromDate(new Date(iso));
const LATEST_ACTIVE = "2026-11-22T10:30:00.000Z";

async function seedDashboardRooms(): Promise<void> {
  await seedRoom("E2E-R-A1", { status: "available", statusUpdatedAt: at("2026-11-20T03:00:00.000Z") });
  await seedRoom("E2E-R-A2", {
    roomType: "Besar",
    monthlyPrice: 800000,
    status: "available",
    statusUpdatedAt: at("2026-11-20T04:00:00.000Z"),
    dataSource: "simulated",
    statusSource: "simulated",
  });
  await seedRoom("E2E-R-B1", { status: "unconfirmed", statusUpdatedAt: at("2026-11-19T03:00:00.000Z") });
  await seedRoom("E2E-R-B2", { status: "unconfirmed", statusUpdatedAt: at("2026-11-19T04:00:00.000Z") });
  // The repository cannot write this status; it reads as unconfirmed
  // everywhere, never as available (R1.8).
  await updateRoomDocument("E2E-R-B2", { status: "tersedia" });
  await seedRoom("E2E-R-C1", { roomType: "Ekonomi", monthlyPrice: 700000, status: "occupied", statusUpdatedAt: at("2026-11-21T03:00:00.000Z") });
  await seedRoom("E2E-R-D1", { status: "available", verificationStatus: "draft", statusUpdatedAt: at(LATEST_ACTIVE) });
  await seedRoom("E2E-R-D2", { status: "occupied", verificationStatus: "draft", statusUpdatedAt: at("2026-11-18T03:00:00.000Z") });
  await seedRoom("E2E-R-X1", { status: "available", isActive: false, statusUpdatedAt: at("2026-11-23T03:00:00.000Z") });
}

// The three boxes of a panel page, by status, once streamed in.
async function boxCounts(page: Page): Promise<Record<string, number>> {
  const boxes = page.getByTestId("room-count");
  await expect(boxes).toHaveCount(3);
  const counts: Record<string, number> = {};
  for (const status of STATUSES) {
    const box = page.locator(`[data-testid="room-count"][data-status="${status}"]`);
    await expect(box).toBeVisible();
    counts[status] = Number(await box.locator("dd").textContent());
  }
  return counts;
}

async function dashboardNumbers(page: Page) {
  await page.goto("/pengelola");
  await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
  const total = Number((await page.getByTestId("room-total").textContent())?.match(/\d+/)?.[0]);
  const drafts = Number((await page.getByTestId("draft-count").textContent())?.match(/\d+/)?.[0] ?? 0);
  return { total, drafts, boxes: await boxCounts(page) };
}

// Firestore pointed at a closed port, for the failure view (R5.3).
let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("the dashboard agrees with the room list and the catalogue (room-dashboard task 5)", () => {
  test("each box equals the room list's box and the catalogue's cards; total, drafts, and inactive rooms reconcile (R1.3 to R1.9, R3.4)", async ({
    page,
    context,
  }) => {
    await seedDashboardRooms();
    await signInAsManager(context);

    // Since 8 December 2026 the total is the catalogue rooms, the sum of the
    // boxes; the 2 drafts and 1 inactive room are behind one button
    // (room-management R12.5, R12.6).
    const dashboard = await dashboardNumbers(page);
    expect(dashboard).toEqual({ total: 5, drafts: 2, boxes: { available: 2, unconfirmed: 2, occupied: 1 } });
    await expect(page.getByTestId("draft-count")).toHaveText("2 draf belum tampil di katalog.");
    await expect(page.getByTestId("inactive-count")).toHaveCount(0);
    // panel-figma-v4 R8, R9.6 (K7): the hidden-rooms button and the
    // simulated line left the dashboard. The drafts are in the details of
    // item (3) of "Perlu perhatian", the inactive room is not, and the
    // simulated room is item (7), labelled "Simulasi".
    await expect(page.getByTestId("dashboard-hidden-rooms")).toHaveCount(0);
    const card = page.getByTestId("attention-card");
    await card.getByTestId("attention-details").locator("summary").click();
    const drafts = card.locator('[data-testid="attention-detail"]:has([data-testid="attention-detail-draft"])');
    await expect(drafts).toHaveCount(2);
    expect(await drafts.evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code")))).toEqual(["E2E-R-D1", "E2E-R-D2"]);
    await expect(card).not.toContainText("E2E-R-X1");
    const simulated = card.locator('[data-testid="attention-item"][data-kind="simulated"]');
    await expect(simulated).toContainText("1 kamar memakai data simulasi");
    await expect(simulated).toContainText("Simulasi");
    // Only the three boxes carry a status label with a number: no second
    // "Tersedia" that counts drafts (R1.6).
    await expect(page.getByText("Tersedia", { exact: true })).toHaveCount(1);

    // The room list: the same boxes, the drafts, and the inactive rooms.
    await page.goto("/pengelola/kamar");
    expect(await boxCounts(page)).toEqual(dashboard.boxes);
    await expect(page.getByTestId("not-in-catalog")).toHaveCount(dashboard.drafts);
    await expect(page.getByTestId("inactive-rooms").getByTestId("room-row")).toHaveCount(1);

    // The catalogue: the rooms per status, and the total (R12.5). Since
    // public-figma-v4 Task 7 (Q4) every public room is a tile of the status
    // grid; the unfiltered cards are the available rooms only.
    await page.goto("/");
    const tiles = page.getByTestId("status-tile");
    await expect(tiles.first()).toBeVisible();
    await expect(tiles).toHaveCount(dashboard.total);
    for (const status of STATUSES) {
      await expect(page.locator(`[data-testid="status-tile"][data-status="${status}"]`), status).toHaveCount(
        dashboard.boxes[status],
      );
    }
    await expect(page.locator('[data-testid="room-card"]')).toHaveCount(dashboard.boxes.available);
    await expect(page.locator('[data-testid="status-tile"][data-code="E2E-R-B2"]')).toHaveAttribute(
      "data-status",
      "unconfirmed",
    );
  });

  test("shows the latest status time of the active rooms and the time the numbers were computed, in WIB (R2.1, R2.2)", async ({
    page,
    context,
  }) => {
    await seedDashboardRooms();
    await signInAsManager(context);
    const before = Date.now();
    await page.goto("/pengelola");
    const statusTime = page.getByTestId("status-updated-at").locator("time");
    await expect(statusTime).toHaveText(formatWibDateTime(LATEST_ACTIVE) as string);
    await expect(statusTime).toHaveAttribute("datetime", LATEST_ACTIVE);
    const computed = page.getByTestId("computed-at").locator("time");
    await expect(computed).toHaveText(/WIB$/);
    const computedAt = Date.parse((await computed.getAttribute("datetime")) as string);
    expect(computedAt).toBeGreaterThanOrEqual(before - 1000);
    expect(computedAt).toBeLessThanOrEqual(Date.now() + 1000);
    await expect(computed).toHaveText(formatWibDateTime(new Date(computedAt).toISOString()) as string);
  });

  test("shows new numbers after a status is saved, without a new build (R3.3)", async ({ page, context }) => {
    await seedDashboardRooms();
    await signInAsManager(context);
    expect((await dashboardNumbers(page)).boxes).toEqual({ available: 2, unconfirmed: 2, occupied: 1 });

    await page.goto("/pengelola/kamar/E2E-R-A1");
    const form = page.getByRole("form", { name: "Status kamar" });
    await form.getByLabel("Terisi", { exact: true }).check();
    await form.getByRole("button", { name: "Simpan status" }).click();
    await expect(form.getByRole("status")).toHaveText("Status tersimpan: Terisi.");

    const after = await dashboardNumbers(page);
    expect(after).toEqual({ total: 5, drafts: 2, boxes: { available: 1, unconfirmed: 2, occupied: 2 } });
    // The status time is now the save, later than every seeded time.
    const saved = await page.getByTestId("status-updated-at").locator("time").getAttribute("datetime");
    expect(Date.parse(saved as string)).toBeGreaterThan(Date.parse(LATEST_ACTIVE));
  });
});

const SIGN_IN_URL = /\/pengelola\/masuk$/;
const FAILED_TITLE = "Ringkasan kamar belum bisa dimuat";
const NO_ACTIVE_ROOMS = "Belum ada kamar di katalog.";

test.describe("the dashboard's states, access, and screen (room-dashboard task 6)", () => {
  test("sends the loading view first and the numbers in the same HTML, not stored (R4.3, R5.1)", async ({ request }) => {
    await seedDashboardRooms();
    const account = await accountWithSession({ admin: true });
    const response = await request.get("/pengelola", { headers: { cookie: `__session=${account.sessionCookie}` } });
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"] ?? "").toContain("no-store");
    const html = await response.text();
    const loading = html.indexOf("Memuat ringkasan kamar…");
    expect(loading).toBeGreaterThan(-1);
    expect(html.slice(Math.max(0, loading - 200), loading)).toContain('role="status"');
    const total = html.search(/data-testid="room-total"[^>]*><span[^>]*>5<\/span>/);
    expect(total).toBeGreaterThan(loading);
    expect(html).not.toContain(account.email);
    expect(html).not.toContain(account.uid);
  });

  // panel-figma-v4 R9.6 replaced "keeps the hidden-rooms button" with: no
  // hidden-rooms button on the dashboard, and the inactive room is not an
  // item of "Perlu perhatian" (it stays on /pengelola/kamar).
  test("without catalogue rooms shows 0, says so, and links to adding a room (R5.2; room-management R12.6; panel-figma-v4 R7.8, R9.6)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-R-X1", { status: "available", isActive: false });
    await signInAsManager(context);
    await page.goto("/pengelola");
    await expect(page.getByRole("heading", { name: TITLE, exact: true })).toBeVisible();
    await expect(page.getByTestId("room-total")).toHaveText("0kamar di katalog");
    for (const status of STATUSES) {
      await expect(page.locator(`[data-testid="room-count"][data-status="${status}"] dd`)).toHaveText("0");
    }
    await expect(page.getByTestId("no-active-rooms")).toHaveText(NO_ACTIVE_ROOMS);
    await expect(page.getByTestId("dashboard-hidden-rooms")).toHaveCount(0);
    await expect(page.getByTestId("attention-card")).not.toContainText("E2E-R-X1");
    await expect(page.getByTestId("status-updated-at")).toHaveText("Belum ada pembaruan status.");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.getByRole("link", { name: "Tambah kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
  });

  test("with Firestore out of reach shows a failure with a retry link, and no 0 or empty text (R5.3)", async ({
    page,
    context,
  }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const base = serverUrl(FIRESTORE_DOWN_SERVER.port);
    // The cookie does not depend on the port.
    await signInAsManager(context);

    const response = await page.goto(`${base}/pengelola`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    const failed = page.getByRole("alert");
    await expect(failed.getByRole("heading", { name: FAILED_TITLE })).toBeVisible();
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/pengelola");
    await expect(page.getByRole("heading", { name: TITLE, exact: true })).toHaveCount(0);
    await expect(page.getByTestId("room-total")).toHaveCount(0);
    await expect(page.getByTestId("room-count")).toHaveCount(0);
    await expect(page.getByText(NO_ACTIVE_ROOMS)).toHaveCount(0);
    // The panel header stays, with "Keluar" (design "Jalur cadangan").
    await expect(page.getByRole("button", { name: "Keluar", exact: true })).toBeVisible();
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
  });

  test("without a session goes to the sign-in page and shows no number (R4.1)", async ({ page }) => {
    await seedDashboardRooms();
    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByTestId("room-total")).toHaveCount(0);
    await expect(page.getByTestId("room-count")).toHaveCount(0);
  });

  test("shows no email or uid of the manager (R4.4)", async ({ page, context }) => {
    await seedDashboardRooms();
    const account = await signInAsManager(context);
    await page.goto("/pengelola");
    await expect(page.getByTestId("room-total")).toBeVisible();
    const rendered = await page.content();
    expect(rendered).not.toContain(account.email);
    expect(rendered).not.toContain(account.uid);
  });

  for (const width of [360, 1280]) {
    test(`fits ${width} px without sideways scrolling, with every control at least 44 px (R6.1, R6.2)`, async ({
      page,
      context,
    }) => {
      await seedDashboardRooms();
      await signInAsManager(context);
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/pengelola");
      await expect(page.getByTestId("room-total")).toBeVisible();
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `page width at ${width} px`).toBeLessThanOrEqual(width);
      await expectTouchTargets(page);
      // panel-figma-v4 Task 4: "Kelola kamar" and "Lihat katalog" left the
      // dashboard; the room list and the catalogue are reached from the
      // panel navigation (bottom tabs at 360 px, side menu at 1280 px).
      const nav = page.getByRole("navigation", { name: "Navigasi panel" });
      for (const name of width < 1024 ? ["Kamar", "Lainnya"] : ["Kamar", "Lihat katalog publik"]) {
        const link = nav.getByRole("link", { name });
        await expect(link).toBeVisible();
        expect((await link.boundingBox())?.height ?? 0, name).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      }
    });
  }
});

// panel-figma-v4 Task 6 (R7.1 to R7.8, R8.2 to R8.8; K7, K8; [turunan
// PF17 to PF19]): the "Klik WhatsApp" card and "Perlu perhatian" in the
// built server. Made-up rooms CONTOH-0x only. A failure of one extra read is
// tested in tests/dashboard-reads.test.ts ([turunan PF18]).
test.describe("the v4 dashboard cards (panel-figma-v4 R7, R8)", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const wibDay = (offsetDays = 0) => new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY).toISOString().slice(0, 10);
  const profile = (officialDataFrom: string | null) =>
    db().doc("siteSettings/kostProfile").set({
      gender: "campur",
      electricityIncluded: "tidak_diketahui",
      sharedFacilities: [],
      nearestCampus: null,
      distNearestCampusKm: null,
      officialDataFrom,
      updatedAt: Timestamp.now(),
    });

  test("counts the WhatsApp clicks of 30 days over every source, with the period and the note (R7.3)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "available" });
    const now = Timestamp.now();
    await db().doc(`whatsappClickDays/${wibDay()}`).set({ counts: { "CONTOH-01": 3 }, bySource: { poster: 2, langsung: 1 }, updatedAt: now });
    await db().doc(`whatsappClickDays/${wibDay(-29)}`).set({ counts: { "CONTOH-01": 4 }, bySource: { bagikan: 4 }, updatedAt: now });
    // Outside the window: not counted.
    await db().doc(`whatsappClickDays/${wibDay(-30)}`).set({ counts: { "CONTOH-01": 9 }, bySource: { tautan: 9 }, updatedAt: now });
    await signInAsManager(context);
    await page.goto("/pengelola");
    const card = page.getByTestId("whatsapp-clicks-card");
    await expect(card.getByTestId("whatsapp-clicks-total")).toHaveText("7");
    await expect(card.getByRole("heading", { name: "Klik WhatsApp" })).toBeVisible();
    await expect(card.getByTestId("whatsapp-clicks-period")).toContainText("klik tombol WhatsApp di katalog, 30 hari terakhir");
    await expect(card.getByTestId("whatsapp-clicks-note")).toHaveText(
      "Klik dari sesi pengelola tidak dihitung. Ini bukan jumlah penyewa.",
    );

    // From 1024 px the card is the fourth box of the row of status boxes.
    await page.setViewportSize({ width: 1280, height: 800 });
    const box = await card.boundingBox();
    const available = await page.locator('[data-testid="room-count"][data-status="available"]').boundingBox();
    expect(Math.abs((box?.y ?? 0) - (available?.y ?? 0))).toBeLessThan(40);
    expect(box?.x ?? 0).toBeGreaterThan(available?.x ?? 0);
  });

  test("says there is nothing to look at when nothing needs the manager (R8.8)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "occupied", roomLengthM: 3, roomWidthM: 4, photos: [await seedPhoto("CONTOH-01", "contoh-01-1")] });
    await profile("2026-11-01");
    await signInAsManager(context);
    await page.goto("/pengelola");
    const card = page.getByTestId("attention-card");
    await expect(card.getByTestId("attention-none")).toHaveText("Tidak ada yang perlu diperhatikan.");
    await expect(card.getByTestId("attention-count")).toHaveCount(0);
    await expect(card.getByTestId("attention-item")).toHaveCount(0);
  });

  test("lists the items in the order of K7 as 44 px links with the badge, and leaves every status as it was (R8.2 to R8.6, R8.9)", async ({
    page,
    context,
  }) => {
    // CONTOH-01: available, no photo or size (items 3 and 6). CONTOH-02:
    // occupied with a passed date (item 1). No kost profile (item 5).
    await seedRoom("CONTOH-01", { status: "available" });
    await seedRoom("CONTOH-02", {
      status: "occupied",
      availableFrom: wibDay(-2),
      roomLengthM: 3,
      roomWidthM: 4,
      photos: [await seedPhoto("CONTOH-02", "contoh-02-1")],
    });
    await signInAsManager(context);
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/pengelola");
      const card = page.getByTestId("attention-card");
      const items = card.getByTestId("attention-item");
      // The numbers stream in after the loading view; measure them once shown.
      await expect(items.first()).toBeVisible();
      expect(await items.evaluateAll((links) => links.map((link) => [link.getAttribute("data-kind"), link.getAttribute("href")]))).toEqual([
        ["expired-date", "/pengelola/kamar/CONTOH-02"],
        ["rooms-to-finish", "/pengelola/kamar"],
        ["official-date", "/pengelola/profil-kost"],
        ["share", "/pengelola/bagikan"],
      ]);
      await expect(card.getByTestId("attention-count")).toHaveText("4");
      for (const height of await items.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().height))) {
        expect(height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      }
      // The yellow badge has ink text (R3.5).
      expect(await card.getByTestId("attention-count").evaluate((element) => getComputedStyle(element).color)).toBe(
        "rgb(15, 23, 42)",
      );
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth).toBeLessThanOrEqual(width);
      await expectTouchTargets(page);
    }
    // R8.9: the passed date changes nothing.
    expect((await db().doc("rooms/CONTOH-02").get()).get("status")).toBe("occupied");
    await page.setViewportSize({ width: 360, height: 780 });
    await page.getByTestId("attention-card").locator('[data-kind="share"]').click();
    await expect(page).toHaveURL(/\/pengelola\/bagikan$/);
  });

  test("puts Tambah kamar in the heading row from 1024 px only, as the one blue button there ([turunan PF19])", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengelola");
    const add = page.getByTestId("dashboard-add-room");
    await expect(add).toBeVisible();
    await expect(add).toHaveAttribute("href", "/pengelola/kamar/baru");
    // The empty catalogue's own button is hidden here.
    await expect(page.getByRole("main").getByRole("link", { name: "Tambah kamar" })).toHaveCount(1);
    await page.setViewportSize({ width: 360, height: 780 });
    await expect(add).toBeHidden();
    await expect(page.getByRole("main").getByRole("link", { name: "Tambah kamar" })).toHaveCount(1);
  });
});
