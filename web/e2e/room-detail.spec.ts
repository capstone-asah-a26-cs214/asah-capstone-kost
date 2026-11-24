import { expect, test, type Page, type Request } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { acLabel, formatRupiah, formatWibDate, HOUSE_LABELS, UNCONFIRMED_NOTE } from "@/lib/room-format";
import { toPublicFacilities } from "@/lib/schemas/facilities";
import { FIRESTORE_DOWN_SERVER, SERVER_ENV, serverUrl } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom, updateRoomDocument } from "./helpers";
import { expectFitsPhoneWidth, MIN_TOUCH_TARGET_PX } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// public-catalog task 9: the room page /kamar/{code} on a 360 px phone screen,
// against the standalone build and the emulators. Every room is made up
// (codes E2E-D-...) or a labelled simulated room; no price is Rp600 ribu
// (R6.3).
//   E2E-D-A1  available, a name, three photos, back house, other facilities
//   E2E-D-C1  occupied, without AC, one photo
//   E2E-D-B1  unconfirmed, no photo, no facilities
//   E2E-D-S1  simulated data and status
//   E2E-D-DR  draft;  E2E-D-NA  inactive

const STATUS_TIME = Timestamp.fromDate(new Date("2026-11-21T09:00:00.000Z"));
const STATUS_DATE = formatWibDate(STATUS_TIME.toDate().toISOString()) as string;
const NOT_FOUND_TEXT = "Kamar atau halaman tidak ditemukan.";
const FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
const PHOTO_IDS = ["e2e-d-foto-1", "e2e-d-foto-2", "e2e-d-foto-3"];

async function seedRooms(): Promise<void> {
  const photos = [];
  for (const id of PHOTO_IDS) photos.push(await seedPhoto("E2E-D-A1", id));
  await seedRoom("E2E-D-A1", {
    name: "Kamar jendela",
    roomType: "Besar",
    monthlyPrice: 850000,
    houseLocation: "back",
    facilities: ["bed", "wardrobe", "desk", "wifi"],
    otherFacilities: ["Rak buku"],
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    photos,
  });
  await seedRoom("E2E-D-C1", {
    roomType: "Ekonomi",
    monthlyPrice: 700000,
    hasAc: false,
    status: "occupied",
    statusUpdatedAt: STATUS_TIME,
    photos: [await seedPhoto("E2E-D-C1", "e2e-d-foto-c")],
  });
  await seedRoom("E2E-D-B1", { status: "unconfirmed", statusUpdatedAt: STATUS_TIME, facilities: [] });
  await seedRoom("E2E-D-S1", { status: "available", dataSource: "simulated", statusSource: "simulated" });
  await seedRoom("E2E-D-DR", { status: "available", verificationStatus: "draft" });
  await seedRoom("E2E-D-NA", { status: "available", isActive: false });
}

// The photos once React has moved them out of the streamed hidden part.
async function openRoom(page: Page, code: string): Promise<void> {
  const response = await page.goto(`/kamar/${code}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
  await seedRooms();
});

test.describe("the room page /kamar/{code} at 360 px (public-catalog task 9)", () => {
  test("shows the same values as the stored document (R2.1, R2.2, CP7)", async ({ page }) => {
    await openRoom(page, "E2E-D-A1");
    const stored = (await db().doc("rooms/E2E-D-A1").get()).data() as Record<string, unknown>;

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Kamar E2E-D-A1 ${stored.name as string}`);
    await expect(page.getByTestId("room-type")).toHaveText(stored.roomType as string);
    await expect(page.getByTestId("room-price")).toHaveText(`${formatRupiah(stored.monthlyPrice as number)} per bulan`);
    const boxes = page.locator("dl");
    await expect(boxes.locator("dd").nth(0)).toHaveText(HOUSE_LABELS[stored.houseLocation as "front" | "back"]);
    await expect(boxes.locator("dd").nth(1)).toHaveText(acLabel(stored.hasAc as boolean));
    await expect(page.getByTestId("facility")).toHaveText(toPublicFacilities(stored.facilities, stored.otherFacilities));
    await expect(page.locator('[data-status="available"]')).toHaveText("Tersedia");
    await expect(page.getByTestId("status-note")).toHaveText(
      `Diperbarui ${formatWibDate((stored.statusUpdatedAt as Timestamp).toDate().toISOString())}`,
    );
    // AC is written once, from hasAc only (room-management R11.9).
    const text = await page.locator("main").innerText();
    expect((text.match(/\bac\b/gi) ?? []).length).toBe(1);
    // The location card with the configured address (R5.1).
    await expect(page.getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);

    const back = page.getByRole("link", { name: "Semua kamar" });
    await expect(back).toHaveAttribute("href", "/");
    expect((await back.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await expectFitsPhoneWidth(page);
  });

  test("shows every photo in the stored order, with k / n and thumbnails to #foto-k (R2.1, C11)", async ({ page }) => {
    await openRoom(page, "E2E-D-A1");
    const photos = page.getByTestId("gallery-photo");
    await expect(photos).toHaveCount(3);
    expect(await photos.evaluateAll((items) => items.map((item) => item.getAttribute("data-photo-id")))).toEqual(PHOTO_IDS);
    await expect(page.getByTestId("photo-counter")).toHaveText(["1 / 3", "2 / 3", "3 / 3"]);
    for (const [index, id] of PHOTO_IDS.entries()) {
      await expect(photos.nth(index)).toHaveAttribute("id", `foto-${index + 1}`);
      await expect(photos.nth(index).locator("img")).toHaveAttribute("src", new RegExp(`/foto/E2E-D-A1/${id}/large\\.webp$`));
    }
    const thumbs = page.getByTestId("gallery-thumb");
    await expect(thumbs).toHaveCount(3);
    expect(await thumbs.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual([
      "#foto-1",
      "#foto-2",
      "#foto-3",
    ]);
    expect((await thumbs.first().boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    const first = photos.first().locator("img");
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    expect(Math.round((await first.boundingBox())?.height ?? 0)).toBe(290);

    // The row scrolls inside itself; the page does not (R7.1).
    await thumbs.nth(2).click();
    await expect(page).toHaveURL(/#foto-3$/);
    await expect.poll(() => page.getByTestId("gallery").evaluate((row) => row.scrollLeft)).toBeGreaterThan(0);
    await expectFitsPhoneWidth(page);

    // A new stored order shows after a reload.
    await updateRoomDocument("E2E-D-A1", {
      photos: [...((await db().doc("rooms/E2E-D-A1").get()).get("photos") as unknown[])].reverse(),
    });
    await openRoom(page, "E2E-D-A1");
    await expect(page.getByTestId("gallery-photo")).toHaveCount(3);
    expect(
      await page.getByTestId("gallery-photo").evaluateAll((items) => items.map((item) => item.getAttribute("data-photo-id"))),
    ).toEqual([...PHOTO_IDS].reverse());
  });

  test("gives one photo 1 / 1 without thumbnails", async ({ page }) => {
    await openRoom(page, "E2E-D-C1");
    await expect(page.getByTestId("photo-counter")).toHaveText("1 / 1");
    await expect(page.getByTestId("gallery-thumb")).toHaveCount(0);
  });

  test("replaces photos that fail to load and keeps the facts (R2.6)", async ({ page }) => {
    await page.route("**/foto/**", (route) => route.abort());
    await openRoom(page, "E2E-D-A1");
    const failed = page.getByTestId("gallery-photo").first().getByTestId("photo-failed");
    await expect(failed).toBeVisible();
    await expect(failed).toContainText("Foto kamar E2E-D-A1");
    await expect(failed).toContainText("Foto belum bisa dimuat.");
    expect(Math.round((await failed.boundingBox())?.height ?? 0)).toBe(290);
    await expect(page.getByTestId("room-price")).toHaveText("Rp850.000 per bulan");
    await expect(page.getByTestId("facility").first()).toBeVisible();
  });

  test("shows a stand-in box for a room without photos (R2.7)", async ({ page }) => {
    await openRoom(page, "E2E-D-B1");
    await expect(page.getByTestId("photo-placeholder")).toHaveText("Foto belum tersedia");
    await expect(page.getByTestId("gallery-photo")).toHaveCount(0);
    await expect(page.locator("main img")).toHaveCount(0);
    await expect(page.getByText("Fasilitas belum dicatat.")).toBeVisible();
  });

  test("says Harga belum tersedia, without a number, for an empty price (R2.5)", async ({ page }) => {
    // Written past the repository, which never stores a public room without
    // a price (project-foundation 6.10).
    await updateRoomDocument("E2E-D-C1", { monthlyPrice: null });
    await openRoom(page, "E2E-D-C1");
    await expect(page.getByTestId("room-price")).toHaveText("Harga belum tersedia");
    await expect(page.locator("main")).not.toContainText(/Rp\d/);
  });

  test("shows each status with its date or note, and unconfirmed never as available (R2.3, R2.4, CP1)", async ({
    page,
  }) => {
    await openRoom(page, "E2E-D-A1");
    await expect(page.locator('main [data-status="available"]')).toHaveText("Tersedia");
    await expect(page.getByTestId("status-note")).toHaveText(`Diperbarui ${STATUS_DATE}`);

    await openRoom(page, "E2E-D-C1");
    await expect(page.locator('main [data-status="occupied"]')).toHaveText("Terisi");
    await expect(page.getByTestId("status-note")).toHaveText(`Diperbarui ${STATUS_DATE}`);

    await openRoom(page, "E2E-D-B1");
    const status = page.locator('main [data-status="unconfirmed"]');
    await expect(status).toHaveText("Belum terkonfirmasi");
    await expect(page.getByTestId("status-note")).toHaveText(UNCONFIRMED_NOTE);
    await expect(page.getByTestId("unconfirmed-ask")).toContainText("pengelola");
    await expect(page.locator("main")).not.toContainText("Tersedia");
    await expect(page.locator("main")).not.toContainText("Diperbarui");
    await expect(status.locator('[data-icon="check"]')).toHaveCount(0);
    expect(await status.getAttribute("class")).not.toMatch(/available/);
  });

  test("labels simulated data and simulated status (R6.1)", async ({ page }) => {
    await openRoom(page, "E2E-D-S1");
    await expect(page.getByTestId("simulated-label")).toHaveText([
      "Data simulasi, bukan data Kost Umik Susi.",
      "Status hunian simulasi.",
    ]);
    await openRoom(page, "E2E-D-A1");
    await expect(page.getByTestId("simulated-label")).toHaveCount(0);
  });

  test("gives an unknown code, a draft, and an inactive room the same not-found page (R2.8, R4.7)", async ({ page }) => {
    for (const code of ["ZZ-404", "E2E-D-DR", "E2E-D-NA"]) {
      await page.goto(`/kamar/${code}`);
      await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT }), code).toBeVisible();
      await expect(page.getByRole("link", { name: "Kembali ke katalog" }), code).toHaveAttribute("href", "/");
      await expect(page.locator("main"), code).not.toContainText(/Rp\d/);
    }
  });

  test("shows a failure, not the not-found page, with noindex when Firestore is out of reach (R2.9, C5)", async ({
    page,
  }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/kamar/E2E-D-A1`);
    expect(response?.status()).toBe(200);
    const failed = page.getByTestId("room-failed");
    await expect(failed).toBeVisible({ timeout: 30_000 });
    await expect(failed).toContainText(FAILED_TEXT);
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/kamar/E2E-D-A1");
    await expect(failed.getByRole("link", { name: "Kembali ke katalog" })).toHaveAttribute("href", "/");
    await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT })).toHaveCount(0);
    const robots = await page.locator('meta[name="robots"]').evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
    await expect(page).toHaveTitle("Kost Umik Susi");
  });

  test("has the loading view and the room in the first HTML (R2.10, R7.6)", async ({ request }) => {
    const html = await (await request.get("/kamar/E2E-D-A1")).text();
    expect(html).toContain("Memuat data kamar…");
    expect(html).toContain("Kamar jendela");
    expect(html).toContain("Rp850.000");
    for (const hidden of ["createRequestId", "verificationStatus", "dataSource"]) expect(html).not.toContain(hidden);
  });

  test("sends OpenStreetMap only the origin as Referer from a room page too (C10)", async ({ page, baseURL }) => {
    const blocked: Request[] = [];
    await page.route(/^https?:\/\/([a-z0-9-]+\.)*openstreetmap\.org\//, (route) => {
      blocked.push(route.request());
      return route.abort();
    });
    await openRoom(page, "E2E-D-A1");
    expect(blocked).toEqual([]);
    await page.getByRole("button", { name: "Tampilkan peta" }).click();
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    expect((await blocked[0].allHeaders()).referer).toBe(`${new URL(baseURL as string).origin}/`);
    await expect(page.getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
  });
});
