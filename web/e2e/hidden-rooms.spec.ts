import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";

// room-management task 18 (R12.1 to R12.9, R12.12; owner 8 December 2026):
// the panel shows only the catalogue rooms by default, with the drafts and
// inactive rooms behind "Tampilkan kamar nonaktif (N)", at 360 px and
// 1280 px. Then history that names a room whose document is gone (as after
// the one-off cleanup of R13): the panel pages and the catalogue still answer,
// and the code is never shown as an empty room. Every room is made up
// (codes E2E-HR-...).

const DAY_MS = 24 * 60 * 60 * 1000;
const GONE = "E2E-HR-GONE";
const VIEWPORTS = [
  { width: 360, height: 780 },
  { width: 1280, height: 900 },
] as const;

function wibDay(offsetDays = 0): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000 + offsetDays * DAY_MS).toISOString().slice(0, 10);
}

async function seedRooms(): Promise<void> {
  await seedRoom("E2E-HR-A1", { status: "available" });
  await seedRoom("E2E-HR-O1", { status: "occupied" });
  await seedRoom("E2E-HR-D1", { status: "available", verificationStatus: "draft" });
  await seedRoom("E2E-HR-X1", { status: "available", isActive: false });
}

// History of a room that has no document: status events that made it
// available weeks ago, WhatsApp clicks, page visits, and a maintenance note.
async function seedHistoryOfGoneRoom(): Promise<void> {
  const longAgo = Timestamp.fromMillis(Date.now() - 20 * DAY_MS);
  for (const [kind, from, to] of [
    ["created", null, "unconfirmed"],
    ["verified", "draft", "verified"],
    ["status", "unconfirmed", "available"],
  ] as const) {
    await db().collection("roomStatusEvents").add({ roomCode: GONE, kind, from, to, at: longAgo, isSimulated: false });
  }
  const now = Timestamp.now();
  await db().doc(`whatsappClickDays/${wibDay()}`).set({ counts: { [GONE]: 5 }, bySource: { langsung: 5 }, updatedAt: now });
  await db().doc(`visitDays/${wibDay()}`).set({ sources: { langsung: 3 }, pages: { kamar: 3 }, rooms: { [GONE]: 3 }, updatedAt: now });
  await db().collection("maintenanceLogs").add({
    location: GONE,
    category: "water",
    note: "Catatan E2E-HR.",
    status: "reported",
    reportedDay: wibDay(-2),
    doneDay: null,
    createdAt: now,
    updatedAt: now,
  });
}

async function checkScreen(page: Page, width: number): Promise<void> {
  if (width === 360) await expectFitsPhoneWidth(page);
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
  await expectTouchTargets(page);
}

test.beforeEach(async () => {
  await clearFirestore();
});

for (const viewport of VIEWPORTS) {
  test.describe(`catalogue rooms by default at ${viewport.width} px`, () => {
    test("the room list hides drafts and inactive rooms behind one button (R12.1, R12.2)", async ({ page, context }) => {
      await seedRooms();
      await signInAsManager(context);
      await page.setViewportSize(viewport);
      await page.goto("/pengelola/kamar");

      const visibleRows = page.locator('[data-testid="room-row"]:visible');
      await expect(visibleRows).toHaveCount(2);
      expect(await visibleRows.evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code")))).toEqual([
        "E2E-HR-A1",
        "E2E-HR-O1",
      ]);
      const toggle = page.getByTestId("hidden-rooms-toggle");
      await expect(toggle).toHaveText("Tampilkan kamar nonaktif (2)");
      expect((await toggle.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      await checkScreen(page, viewport.width);

      await toggle.click();
      await expect(visibleRows).toHaveCount(4);
      await expect(page.locator('[data-code="E2E-HR-D1"]').getByTestId("not-in-catalog")).toBeVisible();
      await expect(page.getByTestId("inactive-rooms").locator('[data-code="E2E-HR-X1"]')).toBeVisible();
      await checkScreen(page, viewport.width);
    });

    test("no button when every room is in the catalogue (R12.3)", async ({ page, context }) => {
      await seedRoom("E2E-HR-A1", { status: "available" });
      await signInAsManager(context);
      await page.setViewportSize(viewport);
      await page.goto("/pengelola/kamar");
      await expect(page.locator('[data-code="E2E-HR-A1"]')).toBeVisible();
      await expect(page.getByTestId("hidden-rooms")).toHaveCount(0);
      await page.goto("/pengelola");
      await expect(page.getByTestId("room-total")).toHaveText("1kamar di katalog");
      // panel-figma-v4 R9.6: the dashboard has no hidden-rooms button at all.
      await expect(page.getByTestId("dashboard-hidden-rooms")).toHaveCount(0);
      await expect(page.getByTestId("attention-detail-draft")).toHaveCount(0);
      await checkScreen(page, viewport.width);
    });

    test("the list says no catalogue room yet when every room is hidden (R12.4)", async ({ page, context }) => {
      await seedRoom("E2E-HR-D1", { status: "available", verificationStatus: "draft" });
      await signInAsManager(context);
      await page.setViewportSize(viewport);
      await page.goto("/pengelola/kamar");
      await expect(page.getByTestId("no-catalog-rooms")).toHaveText("Belum ada kamar di katalog.");
      await expect(page.getByTestId("hidden-rooms-toggle")).toHaveText("Tampilkan kamar nonaktif (1)");
      await checkScreen(page, viewport.width);
    });

    // panel-figma-v4 R8.5, R9.6 (K7, Q3; [turunan PF17]) replaced "the
    // dashboard totals the catalogue, lists hidden rooms behind the button,
    // labels drafts in the completeness card": the dashboard has no
    // hidden-rooms button; the drafts are in the details of item (3) of
    // "Perlu perhatian" with the draft label, the inactive room is not
    // there (it stays on /pengelola/kamar), and a draft with a passed date
    // is never item (1).
    test("the dashboard totals the catalogue and lists the drafts, labelled, in Perlu perhatian, without the inactive room (R12.5 to R12.8; panel-figma-v4 R8.5, R9.6)", async ({
      page,
      context,
    }) => {
      await seedRooms();
      await seedRoom("E2E-HR-D2", { status: "occupied", verificationStatus: "draft", availableFrom: wibDay(-3) });
      await signInAsManager(context);
      await page.setViewportSize(viewport);
      await page.goto("/pengelola");

      await expect(page.getByTestId("room-total")).toHaveText("2kamar di katalog");
      await expect(page.getByTestId("dashboard-hidden-rooms")).toHaveCount(0);
      const card = page.getByTestId("attention-card");
      const details = card.getByTestId("attention-details");
      await expect(card.getByTestId("attention-detail").first()).toBeHidden();
      await checkScreen(page, viewport.width);
      await details.locator("summary").click();
      const draft = card.locator('[data-testid="attention-detail"][data-code="E2E-HR-D2"]');
      await expect(draft.getByTestId("attention-detail-draft")).toHaveText("draf");
      await expect(card.locator('[data-testid="attention-detail"][data-code="E2E-HR-D1"]').getByTestId("attention-detail-draft")).toHaveText(
        "draf",
      );
      await expect(card.locator('[data-testid="attention-detail"][data-code="E2E-HR-A1"]').getByTestId("attention-detail-draft")).toHaveCount(0);
      await expect(card).not.toContainText("E2E-HR-X1");
      await expect(card.locator('[data-kind="expired-date"]')).toHaveCount(0);
      await checkScreen(page, viewport.width);

      await draft.click();
      await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-HR-D2$/);
    });

    test("history of a deleted room breaks no page and never shows it as empty (R12.9)", async ({ page, context }) => {
      await seedRooms();
      await seedHistoryOfGoneRoom();
      await signInAsManager(context);
      await page.setViewportSize(viewport);

      for (const route of ["/pengelola", "/pengelola/indikator", "/pengelola/ringkasan", "/pengelola/perawatan", "/pengelola/kamar"]) {
        const response = await page.goto(route);
        expect(response?.status(), route).toBe(200);
        await expect(page.getByRole("alert").filter({ hasText: /belum bisa dimuat/ }), route).toHaveCount(0);
        await expect(page.locator("main h1").first(), route).toBeVisible();
        await checkScreen(page, viewport.width);
      }

      await page.goto("/pengelola/indikator");
      const vacant = page.getByTestId("vacant-room-row");
      await expect(vacant.first()).toBeVisible();
      await expect(page.getByTestId("vacant-rooms-list")).not.toContainText(GONE);
      await expect(page.getByTestId("longest-vacant")).not.toContainText(GONE);

      // The monthly summary's empty rooms never include it (its maintenance
      // note may still be listed there as history).
      await page.goto("/pengelola/ringkasan");
      const summaryVacant = page.locator('[data-testid="owner-summary-vacant"], [data-testid="owner-summary-vacant-empty"]');
      await expect(summaryVacant).toHaveCount(1);
      await expect(summaryVacant).not.toContainText(GONE);

      // The maintenance note stays as history, by its code.
      await page.goto("/pengelola/perawatan");
      await expect(page.getByTestId("maintenance-item").filter({ hasText: GONE })).toHaveCount(1);

      // The catalogue and its "Paling banyak ditanyakan" never name it.
      const catalog = await page.goto("/");
      expect(catalog?.status()).toBe(200);
      // public-figma-v4 Task 7 (Q4): every public room is a grid tile.
      await expect(page.getByTestId("status-tile")).toHaveCount(2);
      await expect(page.getByTestId("room-card")).toHaveCount(1);
      await expect(page.getByTestId("most-asked")).toBeVisible();
      await expect(page.locator("body")).not.toContainText(GONE);
    });
  });
}
