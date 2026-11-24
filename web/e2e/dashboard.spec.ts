import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { formatWibDateTime } from "@/lib/room-format";
import { clearFirestore, seedRoom, updateRoomDocument } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// room-dashboard task 5: the dashboard /pengelola against the room list
// /pengelola/kamar and the catalogue /, on the same emulator data, on a
// 360 px phone screen with the standalone build. Every room is made up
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

    const dashboard = await dashboardNumbers(page);
    expect(dashboard).toEqual({ total: 7, drafts: 2, boxes: { available: 2, unconfirmed: 2, occupied: 1 } });
    await expect(page.getByTestId("draft-count")).toHaveText("2 draf belum tampil di katalog.");
    await expect(page.getByTestId("inactive-count")).toHaveText("1 kamar tidak aktif, tidak dihitung.");
    await expect(page.getByTestId("simulated-count")).toHaveText("Termasuk 1 kamar simulasi.");
    // Only the three boxes carry a status label with a number: no second
    // "Tersedia" that counts drafts (R1.6).
    await expect(page.getByText("Tersedia", { exact: true })).toHaveCount(1);

    // The room list: the same boxes, the drafts, and the inactive rooms.
    await page.goto("/pengelola/kamar");
    expect(await boxCounts(page)).toEqual(dashboard.boxes);
    await expect(page.getByTestId("not-in-catalog")).toHaveCount(dashboard.drafts);
    await expect(page.getByTestId("inactive-rooms").getByTestId("room-row")).toHaveCount(1);

    // The catalogue: the cards per status, and total minus drafts.
    await page.goto("/");
    const cards = page.getByTestId("room-card");
    await expect(cards.first()).toBeVisible();
    await expect(cards).toHaveCount(dashboard.total - dashboard.drafts);
    for (const status of STATUSES) {
      await expect(page.locator(`[data-testid="room-card"][data-status="${status}"]`), status).toHaveCount(
        dashboard.boxes[status],
      );
    }
    await expect(page.locator('[data-testid="room-card"][data-code="E2E-R-B2"]')).toHaveAttribute(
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
    expect(after).toEqual({ total: 7, drafts: 2, boxes: { available: 1, unconfirmed: 2, occupied: 2 } });
    // The status time is now the save, later than every seeded time.
    const saved = await page.getByTestId("status-updated-at").locator("time").getAttribute("datetime");
    expect(Date.parse(saved as string)).toBeGreaterThan(Date.parse(LATEST_ACTIVE));
  });
});
