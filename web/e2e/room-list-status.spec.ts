import { expect, test, type Page, type Request } from "@playwright/test";
import { CONNECTION_LOST_MESSAGE } from "@/lib/action-client";
import { formatAvailableFrom } from "@/lib/available-from";
import { wibDateOf } from "@/lib/undo-status";
import { clearFirestore, db, seedRoom, updateRoomDocument } from "./helpers";
import { MIN_TOUCH_TARGET_PX, expectFitsPhoneWidth, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 9 (R11.1 to R11.14, R15.2; [turunan PF23]): the status of
// a room changed from the room list, its notice, and "Urungkan", against the
// standalone build and the emulators. Made-up rooms CONTOH-0x only. The
// "without JavaScript" side (segments disabled in the server HTML, the row's
// link) is in room-list-filter.spec.ts, and an action call without a session
// is refused in tests/panel-actions-guard.test.ts and the emulator
// room-actions tests.

const DAY_MS = 24 * 60 * 60 * 1000;
const wibDaysFromNow = (days: number) => wibDateOf(new Date(Date.now() + days * DAY_MS));

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("CONTOH-01", { status: "available" });
  await seedRoom("CONTOH-02", { status: "available" });
  await seedRoom("CONTOH-03", { status: "occupied" });
});

const segment = (page: Page, code: string) => page.getByRole("radiogroup", { name: `Status kamar ${code}` });
const option = (page: Page, code: string, name: "Tersedia" | "Terisi" | "Belum terkonfirmasi") =>
  segment(page, code).getByRole("radio", { name, exact: true });
// The polite live region of the panel's one notice (StatusToast).
const notice = (page: Page) => page.locator('[aria-live="polite"]').filter({ has: page.getByRole("button", { name: "Tutup notifikasi" }) });
const undoButton = (page: Page) => page.getByRole("button", { name: "Urungkan" });

async function roomDocument(code: string) {
  const snapshot = await db().doc(`rooms/${code}`).get();
  return snapshot.data() ?? {};
}

async function statusEvents(code: string) {
  const snapshot = await db().collection("roomStatusEvents").where("roomCode", "==", code).get();
  return snapshot.docs.map((doc) => doc.data()).filter((event) => event.kind === "status");
}

const isActionCall = (request: Request) => request.method() === "POST" && Boolean(request.headers()["next-action"]);

// Opens the list and waits until React has made the segments usable.
async function openList(page: Page, path = "/pengelola/kamar") {
  await page.goto(path);
  await expect(option(page, "CONTOH-01", "Tersedia")).toBeEnabled();
}

async function choose(page: Page, code: string, name: "Tersedia" | "Terisi" | "Belum terkonfirmasi") {
  await option(page, code, name).click();
}

test.describe("changing a status from the room list (panel-figma-v4 R11)", () => {
  test("saves through the edit page's action, says so in the live region, and the public catalogue shows it (R11.1 to R11.4)", async ({
    page,
    context,
  }) => {
    await updateRoomDocument("CONTOH-01", { statusUpdatedAt: new Date(Date.now() - 2 * DAY_MS) });
    const before = await roomDocument("CONTOH-01");
    await signInAsManager(context);
    await openList(page);

    await choose(page, "CONTOH-01", "Terisi");
    await expect(option(page, "CONTOH-01", "Terisi")).toHaveAttribute("aria-checked", "true");
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan. Katalog sudah diperbarui.");
    await expect(notice(page).getByRole("alert")).toHaveCount(0);
    await expect(undoButton(page)).toBeVisible();

    await expect.poll(async () => (await roomDocument("CONTOH-01")).status).toBe("occupied");
    const after = await roomDocument("CONTOH-01");
    expect(after.availableFrom ?? null).toBeNull();
    expect(after.statusUpdatedAt.toMillis()).toBeGreaterThan(before.statusUpdatedAt.toMillis());
    // Other rows stay as they were.
    await expect(option(page, "CONTOH-02", "Tersedia")).toHaveAttribute("aria-checked", "true");
    expect((await roomDocument("CONTOH-02")).status).toBe("available");
    // The change survives a reload: the server's answer, not only the tap.
    await page.reload();
    await expect(option(page, "CONTOH-01", "Terisi")).toHaveAttribute("aria-checked", "true");

    // The public catalogue and the room page show the new status (R11.2).
    await page.goto("/?rumah=depan");
    await expect(page.locator('[data-testid="room-card"][data-code="CONTOH-01"]')).toHaveAttribute("data-status", "occupied");
    await page.goto("/kamar/CONTOH-01");
    await expect(page.locator('main [data-status="occupied"]').first()).toBeVisible();
  });

  test("sends nothing for a tap on the status already chosen (R11.1)", async ({ page, context }) => {
    await signInAsManager(context);
    await openList(page);
    const calls: Request[] = [];
    page.on("request", (request) => {
      if (isActionCall(request)) calls.push(request);
    });
    await choose(page, "CONTOH-01", "Tersedia");
    await page.waitForTimeout(1000);
    expect(calls).toHaveLength(0);
    await expect(notice(page)).toHaveCount(0);
  });

  test("keeps the notice with no countdown until it is closed, replaced, or the page changes, and keeps it across a filter (R11.5)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await openList(page);

    await choose(page, "CONTOH-01", "Terisi");
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan.");
    // No countdown: still there 8 seconds later.
    await page.waitForTimeout(8000);
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan.");

    // One notice at a time: the next change replaces the one before.
    await choose(page, "CONTOH-02", "Belum terkonfirmasi");
    await expect(notice(page)).toContainText("Status CONTOH-02 disimpan.");
    await expect(page.getByText("Status CONTOH-01 disimpan.")).toHaveCount(0);
    await expect(notice(page)).toHaveCount(1);

    // A filter chip keeps it, even though the changed row leaves the list.
    await page.getByTestId("room-list-chip").filter({ hasText: "Terisi" }).click();
    await expect(page).toHaveURL(/\?status=terisi$/);
    await expect(page.locator('[data-testid="room-row"][data-code="CONTOH-02"]')).toHaveCount(0);
    await expect(notice(page)).toContainText("Status CONTOH-02 disimpan.");
    await expect(undoButton(page)).toBeVisible();

    // The close button, 44 px.
    const close = page.getByRole("button", { name: "Tutup notifikasi" });
    const closeBox = await close.boundingBox();
    expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await close.click();
    await expect(notice(page)).toHaveCount(0);

    // Another page closes it.
    await expect(option(page, "CONTOH-03", "Tersedia")).toBeEnabled();
    await choose(page, "CONTOH-03", "Tersedia");
    await expect(notice(page)).toContainText("Status CONTOH-03 disimpan.");
    await page.locator('[data-testid="room-row"][data-code="CONTOH-01"]').getByTestId("room-row-link").click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/CONTOH-01$/);
    await expect(page.getByText("Status CONTOH-03 disimpan.")).toHaveCount(0);
  });

  test("Urungkan gives back the status and a date that has not passed (R11.6)", async ({ page, context }) => {
    const date = wibDaysFromNow(10);
    await updateRoomDocument("CONTOH-03", { availableFrom: date });
    await signInAsManager(context);
    await openList(page);

    await choose(page, "CONTOH-03", "Tersedia");
    await expect(notice(page)).toContainText("Status CONTOH-03 disimpan.");
    await expect.poll(async () => (await roomDocument("CONTOH-03")).availableFrom ?? null).toBeNull();

    await undoButton(page).click();
    await expect(notice(page)).toContainText("Status CONTOH-03 dikembalikan ke Terisi.");
    await expect(notice(page)).not.toContainText("sudah lewat");
    await expect(undoButton(page)).toHaveCount(0);
    await expect(option(page, "CONTOH-03", "Terisi")).toHaveAttribute("aria-checked", "true");
    const restored = await roomDocument("CONTOH-03");
    expect(restored.status).toBe("occupied");
    expect(restored.availableFrom).toBe(date);
    // The known limit (docs/tampilan.md): the change and its undo are two
    // status events.
    expect(await statusEvents("CONTOH-03")).toHaveLength(2);
  });

  // [turunan PF34]: the page data requested after the first save is held back
  // until the undo is done, so the row never hears of the status in between.
  test("Urungkan before the page has refreshed shows the earlier status again (R11.6)", async ({ page, context }) => {
    await signInAsManager(context);
    await openList(page);
    let release = () => {};
    const undone = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = 0;
    await page.route(
      (url) => url.pathname === "/pengelola/kamar",
      async (route) => {
        if (route.request().method() === "GET" && route.request().headers()["rsc"]) {
          held += 1;
          await undone;
        }
        await route.continue();
      },
    );

    await choose(page, "CONTOH-03", "Tersedia");
    await expect(option(page, "CONTOH-03", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await undoButton(page).click();
    await expect(notice(page)).toContainText("Status CONTOH-03 dikembalikan ke Terisi.");
    expect(held).toBeGreaterThan(0);
    await expect(option(page, "CONTOH-03", "Terisi")).toHaveAttribute("aria-checked", "true");
    release();
    await page.waitForLoadState("networkidle");
    await expect(option(page, "CONTOH-03", "Terisi")).toHaveAttribute("aria-checked", "true");
    expect((await roomDocument("CONTOH-03")).status).toBe("occupied");
  });

  test("Urungkan leaves out a date that has passed, and the notice says so (R11.7)", async ({ page, context }) => {
    const past = wibDaysFromNow(-3);
    await updateRoomDocument("CONTOH-03", { availableFrom: past });
    await signInAsManager(context);
    await openList(page);

    await choose(page, "CONTOH-03", "Tersedia");
    await expect(notice(page)).toContainText("Status CONTOH-03 disimpan.");
    await undoButton(page).click();
    await expect(notice(page)).toContainText(
      `Status CONTOH-03 dikembalikan ke Terisi. Tanggal tersedia lama (${formatAvailableFrom(past)}) sudah lewat, jadi dikosongkan.`,
    );
    await expect(option(page, "CONTOH-03", "Terisi")).toHaveAttribute("aria-checked", "true");
    const restored = await roomDocument("CONTOH-03");
    expect(restored.status).toBe("occupied");
    expect(restored.availableFrom ?? null).toBeNull();
  });

  test("after a failed save the segment shows the stored status again and the error is announced (R11.10)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await openList(page);
    await page.route("**/*", (route) => (isActionCall(route.request()) ? route.abort() : route.continue()));

    await choose(page, "CONTOH-01", "Terisi");
    const alert = notice(page).getByRole("alert");
    await expect(alert).toHaveText(CONNECTION_LOST_MESSAGE);
    await expect(option(page, "CONTOH-01", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await expect(option(page, "CONTOH-01", "Terisi")).toHaveAttribute("aria-checked", "false");
    await expect(undoButton(page)).toHaveCount(0);
    await expect(segment(page, "CONTOH-01")).toHaveAttribute("aria-busy", "false");
    expect((await roomDocument("CONTOH-01")).status).toBe("available");
  });

  test("a failed Urungkan keeps the new status, says why, and can be tried again (R11.11)", async ({ page, context }) => {
    await signInAsManager(context);
    await openList(page);

    await choose(page, "CONTOH-01", "Terisi");
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan.");
    await expect.poll(async () => (await roomDocument("CONTOH-01")).status).toBe("occupied");

    await page.route("**/*", (route) => (isActionCall(route.request()) ? route.abort() : route.continue()));
    await undoButton(page).click();
    await expect(notice(page).getByRole("alert")).toHaveText(CONNECTION_LOST_MESSAGE);
    await expect(undoButton(page)).toBeEnabled();
    await expect(option(page, "CONTOH-01", "Terisi")).toHaveAttribute("aria-checked", "true");
    expect((await roomDocument("CONTOH-01")).status).toBe("occupied");

    await page.unroute("**/*");
    await undoButton(page).click();
    await expect(notice(page)).toContainText("Status CONTOH-01 dikembalikan ke Tersedia.");
    await expect(option(page, "CONTOH-01", "Tersedia")).toHaveAttribute("aria-checked", "true");
    expect((await roomDocument("CONTOH-01")).status).toBe("available");
  });

  test("an ended session changes nothing and links to the sign-in page (R11.12)", async ({ page, context }) => {
    await signInAsManager(context);
    await openList(page);
    await context.clearCookies();

    await choose(page, "CONTOH-01", "Terisi");
    await expect(notice(page).getByRole("alert")).toHaveText(
      "Sesi pengelola tidak sah atau sudah berakhir. Silakan masuk lagi.",
    );
    const signIn = notice(page).getByRole("link", { name: "Masuk lagi" });
    await expect(signIn).toHaveAttribute("href", "/pengelola/masuk");
    expect((await signIn.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await expect(option(page, "CONTOH-01", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await expect(undoButton(page)).toHaveCount(0);
    expect((await roomDocument("CONTOH-01")).status).toBe("available");
  });

  test("keeps the segment and Urungkan 44 px tall on a 360 px page with no sideways scroll (R11.14)", async ({ page, context }) => {
    await signInAsManager(context);
    await openList(page);
    for (const name of ["Tersedia", "Terisi", "Belum terkonfirmasi"] as const) {
      expect((await option(page, "CONTOH-01", name).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
    await choose(page, "CONTOH-01", "Terisi");
    await expect(undoButton(page)).toBeVisible();
    expect((await undoButton(page).boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await expectFitsPhoneWidth(page);
  });

  test("puts the notice 420 px wide in the bottom right corner at 1280 px (R11.4)", async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsManager(context);
    await openList(page);
    await choose(page, "CONTOH-01", "Terisi");
    await expect(undoButton(page)).toBeVisible();
    const box = await notice(page).boundingBox();
    expect(box?.width).toBe(420);
    expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(1280 - 24);
    expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBe(800 - 24);
  });
});
