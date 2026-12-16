import { expect, test, type BrowserContext, type Page, type Request } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import qrcode from "qrcode-generator";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { acLabel, formatRupiah, formatWibDate, HOUSE_LABELS, UNCONFIRMED_NOTE } from "@/lib/room-format";
import { toPublicFacilities } from "@/lib/schemas/facilities";
import { whatsappRoomUrl } from "@/lib/whatsapp";
import { BARE_SITE_SERVER, E2E_SITE, FIRESTORE_DOWN_SERVER, SERVER_ENV, SERVERS, serverUrl, USER_AGENTS } from "./env";
import {
  clearFirestore,
  db,
  headOf,
  metaContent,
  seedPhoto,
  seedRoom,
  titleOf,
  unescapeHtml,
  updateRoomDocument,
} from "./helpers";
import { expectFitsPhoneWidth, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";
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

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      `Kamar E2E-D-A1 · ${stored.roomType as string} ${stored.name as string}`,
    );
    await expect(page.getByTestId("room-type")).toHaveText(stored.roomType as string);
    await expect(page.getByTestId("room-price")).toHaveText(`${formatRupiah(stored.monthlyPrice as number)} per bulan`);
    const boxes = page.locator("dl");
    await expect(boxes.locator("dd").nth(0)).toHaveText(HOUSE_LABELS[stored.houseLocation as "front" | "back"]);
    await expect(boxes.locator("dd").nth(1)).toHaveText(acLabel(stored.hasAc as boolean));
    await expect(boxes.locator("dd").nth(2)).toHaveText("Belum dicatat");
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

    // public-figma-v4 Task 11 (R14.1): the round "Kembali" button on the photo
    // replaced the "Semua kamar" link above the board on a phone.
    const back = page.getByRole("link", { name: "Kembali ke katalog" });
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
    const dots = page.getByTestId("gallery-dot");
    await expect(dots).toHaveCount(3);
    expect(await dots.evaluateAll((links) => links.map((link) => link.getAttribute("href")))).toEqual([
      "#foto-1",
      "#foto-2",
      "#foto-3",
    ]);
    // Each dot has a 24 x 44 px tap area (repo owner, 3 December 2026).
    for (const box of await dots.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().toJSON()))) {
      expect(box.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      expect(box.width).toBeGreaterThanOrEqual(24);
    }
    const first = photos.first().locator("img");
    await expect.poll(() => first.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    const photoBox = await first.boundingBox();
    expect(Math.round(photoBox?.height ?? 0)).toBe(320);

    // The dots sit ON the photo, bottom centre, in a dark translucent pill,
    // and leave no empty row under the photo (C11, responsive-public R3.3).
    const pill = page.getByTestId("gallery-dots");
    const pillBox = await pill.boundingBox();
    expect(pillBox).not.toBeNull();
    expect(pillBox!.y).toBeGreaterThan(photoBox!.y);
    expect(pillBox!.y + pillBox!.height).toBeLessThanOrEqual(photoBox!.y + photoBox!.height);
    expect(Math.abs(pillBox!.x + pillBox!.width / 2 - (photoBox!.x + photoBox!.width / 2))).toBeLessThanOrEqual(2);
    for (const box of await dots.evaluateAll((links) => links.map((link) => link.getBoundingClientRect().toJSON()))) {
      expect(box.top).toBeGreaterThanOrEqual(photoBox!.y);
      expect(box.bottom).toBeLessThanOrEqual(photoBox!.y + photoBox!.height);
    }
    const pillColor = await pill.evaluate((list) => getComputedStyle(list).backgroundColor);
    expect(pillColor).not.toBe("rgba(0, 0, 0, 0)");
    // Black at 45 % opacity, however the browser spells the computed colour.
    expect(pillColor).toMatch(/^\w+\(0[ ,]+0[ ,]+0[ ,/]+0\.45\)$/);
    const galleryWrap = page.getByTestId("gallery").locator("xpath=..");
    expect(Math.round((await galleryWrap.boundingBox())?.height ?? 0)).toBe(320);

    // The row scrolls inside itself; the page does not (R7.1).
    await dots.nth(2).click();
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

  test("gives one photo no counter, dots, or thumbnails (C11, 3 December 2026)", async ({ page }) => {
    await openRoom(page, "E2E-D-C1");
    await expect(page.getByTestId("gallery-photo")).toHaveCount(1);
    await expect(page.getByTestId("photo-counter")).toHaveCount(0);
    await expect(page.getByTestId("gallery-dot")).toHaveCount(0);
    await expect(page.getByTestId("gallery-thumb")).toHaveCount(0);
  });

  test("replaces photos that fail to load and keeps the facts (R2.6)", async ({ page }) => {
    await page.route("**/foto/**", (route) => route.abort());
    await openRoom(page, "E2E-D-A1");
    const failed = page.getByTestId("gallery-photo").first().getByTestId("photo-failed");
    await expect(failed).toBeVisible();
    await expect(failed).toContainText("Foto kamar E2E-D-A1");
    await expect(failed).toContainText("Foto belum bisa dimuat.");
    expect(Math.round((await failed.boundingBox())?.height ?? 0)).toBe(320);
    await expect(page.getByTestId("room-price")).toHaveText("Rp850.000 per bulan");
    await expect(page.getByTestId("facility").first()).toBeVisible();
  });

  test("shows a stand-in box for a room without photos (R2.7)", async ({ page }) => {
    await openRoom(page, "E2E-D-B1");
    await expect(page.getByTestId("photo-placeholder")).toHaveText("Foto belum tersedia");
    await expect(page.getByTestId("gallery-photo")).toHaveCount(0);
    // The only images of the room's own page are the QR Code of the share card
    // (task 11) and the static OSM map preview in Lokasi; the cards of "Kamar
    // lain yang mirip" (catalog-reach R4) show other rooms' photos.
    await expect(
      page.locator(
        'main img:not([alt^="QR Code untuk "]):not([data-testid="similar-rooms"] img):not([data-testid="site-location"] img)',
      ),
    ).toHaveCount(0);
    await expect(page.getByText("Fasilitas belum dicatat.")).toBeVisible();
  });

  test("says Harga belum tersedia, without a number, for an empty price (R2.5)", async ({ page }) => {
    // Written past the repository, which never stores a public room without
    // a price (project-foundation 6.10).
    await updateRoomDocument("E2E-D-C1", { monthlyPrice: null });
    await openRoom(page, "E2E-D-C1");
    await expect(page.getByTestId("room-price")).toHaveText("Harga belum tersedia");
    // The room's own text, without "Kamar yang masih tersedia" (catalog-reach
    // R4.8), whose cards show the prices of other, available rooms.
    const ownText = await page.locator("main").evaluate((main) => {
      const copy = main.cloneNode(true) as HTMLElement;
      copy.querySelector('[data-testid="similar-rooms"]')?.replaceChildren();
      return copy.textContent ?? "";
    });
    expect(ownText).toContain("Harga belum tersedia");
    expect(ownText).not.toMatch(/Rp\d/);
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
    // The room's own text, without "Kamar lain yang mirip" (catalog-reach R4),
    // whose cards are other, available rooms.
    const ownText = await page.locator("main").evaluate((main) => {
      const copy = main.cloneNode(true) as HTMLElement;
      copy.querySelector('[data-testid="similar-rooms"]')?.replaceChildren();
      return copy.textContent ?? "";
    });
    expect(ownText).not.toContain("Tersedia");
    expect(ownText).not.toContain("Diperbarui");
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
    // public-figma-v4 Task 17 (Figma 67:306) replaced "the way back is an ink
    // underlined link" (public-redesign R7.6): the v4 BackLink, strong blue
    // and underlined, in a white card.
    expect(
      await failed
        .getByRole("link", { name: "Kembali ke katalog" })
        .evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine]),
    ).toEqual([PRIMARY_STRONG, "underline"]);
    expect(await failed.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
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

// public-catalog task 10: the WhatsApp button in its sticky bar (R3.1 to
// R3.7; C12; CP4, CP5; project-foundation 15.12 to 15.14). wa.me is never
// reached: every request to it gets an empty page from the test. R3.10 was
// revoked on 3 December 2026 (task 16): the editable note must not show.
const KOST_NAME = "Kost Umik Susi";
const BUTTON_NAME = "Tanya lewat WhatsApp";
const EDITABLE_NOTE = "Pesan bisa diubah sebelum dikirim.";
const NUMBER_MISSING_TEXT = "Kontak WhatsApp pengelola belum tersedia.";
const A1_ROOM_URL = `${SERVERS[0].publicBaseUrl}/kamar/E2E-D-A1`;
const A1_CHAT = whatsappRoomUrl(
  E2E_SITE.whatsappNumber,
  KOST_NAME,
  { code: "E2E-D-A1", roomType: "Besar" },
  SERVERS[0].publicBaseUrl,
) as string;

// The WIB date of today, as lib/server/day.ts gives it (fixed +07:00).
function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function clicksOf(code: string): Promise<number> {
  const snapshot = await db().doc(`whatsappClickDays/${wibToday()}`).get();
  const counts = (snapshot.data()?.counts ?? {}) as Record<string, number>;
  return counts[code] ?? 0;
}

async function stubWhatsapp(context: BrowserContext): Promise<void> {
  await context.route(/^https:\/\/wa\.me\//, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
}

// Clicks the button and gives the URL of the tab it opened.
async function openChat(page: Page, context: BrowserContext): Promise<string> {
  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: BUTTON_NAME }).click();
  const chat = await opened;
  await chat.waitForLoadState();
  const url = chat.url();
  await chat.close();
  return url;
}

test.describe("the WhatsApp bar of the room page (public-catalog task 10)", () => {
  test("opens a chat with the room message, shows no editable note, and records one click (R3.1 to R3.4, CP5)", async ({
    page,
    context,
  }) => {
    await stubWhatsapp(context);
    const beacons: Request[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/whatsapp-clicks")) beacons.push(request);
    });
    await openRoom(page, "E2E-D-A1");

    const button = page.getByRole("link", { name: BUTTON_NAME });
    await expect(button).toHaveAttribute("href", A1_CHAT);
    await expect(button).toHaveAttribute("target", "_blank");
    // The message holds the kost name, the code, the type, and the public room
    // URL from PUBLIC_BASE_URL on the last line, encoded with %0A (CP5, C24).
    expect(A1_CHAT).toContain(`%0A${encodeURIComponent(A1_ROOM_URL)}`);
    const message = new URL(A1_CHAT).searchParams.get("text") ?? "";
    expect(message).toBe(
      `Halo, saya ingin bertanya tentang kamar E2E-D-A1 (Besar) di Kost Umik Susi. Apakah kamar ini masih tersedia?\n${A1_ROOM_URL}`,
    );
    expect(message.split("\n")).toHaveLength(2);
    expect(message.split("\n")[1]).toBe(A1_ROOM_URL);
    expect(message).not.toContain("/pengelola");
    expect(message).not.toContain("127.0.0.1");
    expect(new URL(A1_CHAT).pathname).toBe(`/${E2E_SITE.whatsappNumber}`);
    const height = (await button.boundingBox())?.height ?? 0;
    expect(height).toBeGreaterThanOrEqual(48);
    expect(height).toBeLessThanOrEqual(52);
    // R3.10 revoked (3 December 2026): the note is nowhere on the page, the
    // bar still holds the button.
    await expect(page.getByTestId("whatsapp-bar").getByRole("link", { name: BUTTON_NAME })).toHaveCount(1);
    await expect(page.getByText(EDITABLE_NOTE)).toHaveCount(0);
    expect(await page.content()).not.toContain(EDITABLE_NOTE);
    await expect(page.getByTestId("message-editable")).toHaveCount(0);
    // Exactly one room WhatsApp link in <main>.
    await expect(page.locator('main a[href*="wa.me"]')).toHaveCount(1);

    const counted = page.waitForResponse("**/api/whatsapp-clicks");
    expect(await openChat(page, context)).toBe(A1_CHAT);
    expect((await counted).status()).toBe(204);
    await expect.poll(() => clicksOf("E2E-D-A1")).toBe(1);
    await page.waitForTimeout(500);
    expect(beacons).toHaveLength(1);
    expect(beacons[0].method()).toBe("POST");
    expect(beacons[0].postData()).toBe('{"room_code":"E2E-D-A1","source":"langsung"}');
  });

  test("still opens the chat when the click cannot be recorded (R3.5, CP4)", async ({ page, context }) => {
    await stubWhatsapp(context);
    // The route refuses every beacon.
    await page.route("**/api/whatsapp-clicks", (route) => route.abort());
    await openRoom(page, "E2E-D-A1");
    expect(await openChat(page, context)).toBe(A1_CHAT);

    // And a browser whose sendBeacon throws.
    const throwing = await context.newPage();
    await throwing.addInitScript(() => {
      Object.defineProperty(navigator, "sendBeacon", {
        configurable: true,
        value: () => {
          throw new Error("refused for the test");
        },
      });
    });
    await openRoom(throwing, "E2E-D-A1");
    expect(await openChat(throwing, context)).toBe(A1_CHAT);
    expect(await clicksOf("E2E-D-A1")).toBe(0);
  });

  // Without JavaScript the link is in the first HTML, but the streamed part
  // of the page, room and button included, stays hidden: the room is read on
  // every request, without a cache shared between instances, so its content
  // streams in and needs JavaScript to be shown (design "Risks", owner 24
  // November 2026). What WhatsApp reads, the link preview metadata, is in the
  // first HTML without JavaScript.
  test("keeps the link and the preview metadata in the first HTML without JavaScript (R3.5, R2.11)", async ({
    browser,
    baseURL,
  }) => {
    const firstPhoto = ((await db().doc("rooms/E2E-D-A1").get()).get("photos") as Array<{ id: string }>)[0].id;
    const publicBaseUrl = SERVERS[0].publicBaseUrl;
    expect(serverUrl(SERVERS[0].port)).toBe(baseURL);
    for (const userAgent of [USER_AGENTS.whatsapp, undefined]) {
      const noScript = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 360, height: 780 },
        ...(userAgent ? { userAgent } : {}),
      });
      try {
        const page = await noScript.newPage();
        const response = await page.goto(`${baseURL}/kamar/E2E-D-A1`);
        const html = (await response?.text()) ?? "";
        const label = userAgent ? "WhatsApp" : "browser";

        const link = page.locator(`a[href="${A1_CHAT}"]`);
        await expect(link, label).toHaveCount(1);
        await expect(link, label).toHaveAttribute("target", "_blank");
        expect(A1_CHAT).not.toMatch(/[&"<>]/);
        expect(html, label).toContain(`href="${A1_CHAT}"`);
        console.info(`no JavaScript (${label}): link visible=${await link.isVisible()}`);

        // The preview metadata, in the first HTML.
        const where = userAgent ? headOf(html) : html;
        expect(titleOf(where), label).toBe("Kamar E2E-D-A1 (Besar) | Kost Umik Susi");
        expect(unescapeHtml(metaContent(where, "name", "description") ?? ""), label).toMatch(/^Rp850\.000 per bulan\. /);
        expect(metaContent(where, "property", "og:image"), label).toBe(
          `${publicBaseUrl}/foto/E2E-D-A1/${firstPhoto}/og.jpg`,
        );
        console.info(`no JavaScript (${label}): metadata in head=${titleOf(headOf(html)) !== null}`);
      } finally {
        await noScript.close();
      }
    }
  });

  test("does not count a click from the manager's session (project-foundation 15.5)", async ({ page, context }) => {
    await stubWhatsapp(context);
    await signInAsManager(context);
    await openRoom(page, "E2E-D-A1");
    const answered = page.waitForResponse("**/api/whatsapp-clicks");
    expect(await openChat(page, context)).toBe(A1_CHAT);
    expect((await answered).status()).toBe(204);
    // A visitor's click afterwards shows the route has done its work.
    await context.clearCookies();
    const visitor = page.waitForResponse("**/api/whatsapp-clicks");
    await openChat(page, context);
    await visitor;
    await expect.poll(() => clicksOf("E2E-D-A1")).toBe(1);
  });

  test("shows the note instead of the button on a server without a number (R3.6)", async ({ page }) => {
    await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/kamar/E2E-D-A1`);
    const bar = page.getByTestId("whatsapp-bar");
    await expect(bar.getByTestId("whatsapp-missing")).toHaveText(NUMBER_MISSING_TEXT);
    await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    await expect(page.getByText(EDITABLE_NOTE)).toHaveCount(0);
    await expect(page.getByTestId("room-price")).toHaveText("Rp850.000 per bulan");
  });

  test("sticks to the bottom of the screen and covers nothing at the end (C12)", async ({ page }) => {
    await openRoom(page, "E2E-D-A1");
    const bar = page.getByTestId("whatsapp-bar");
    const viewportHeight = page.viewportSize()?.height ?? 0;
    // At the top of a long page the bar is already at the bottom of the screen.
    const atTop = await bar.boundingBox();
    expect(Math.abs((atTop?.y ?? 0) + (atTop?.height ?? 0) - viewportHeight)).toBeLessThanOrEqual(1);
    await expect(page.getByRole("link", { name: BUTTON_NAME })).toBeInViewport();

    // At the end, the last card (share-room on HP) ends above the bar.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    const last = page.getByTestId("share-room");
    await expect(last).toBeVisible();
    const lastBox = await last.boundingBox();
    const barBox = await bar.boundingBox();
    expect((lastBox?.y ?? 0) + (lastBox?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);
    expect(await last.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.bottom - 2;
      return element.contains(document.elementFromPoint(x, y));
    })).toBe(true);
    await expectFitsPhoneWidth(page);
  });

  test("builds the WhatsApp room link from PUBLIC_BASE_URL, not Host, on both servers of one build (R3.2, C24)", async ({
    page,
  }) => {
    for (const { port, publicBaseUrl } of SERVERS) {
      const response = await page.goto(`${serverUrl(port)}/kamar/E2E-D-A1`);
      expect(response?.status()).toBe(200);
      const expectedRoomUrl = `${publicBaseUrl}/kamar/E2E-D-A1`;
      const expectedChatUrl = whatsappRoomUrl(
        E2E_SITE.whatsappNumber,
        KOST_NAME,
        { code: "E2E-D-A1", roomType: "Besar" },
        publicBaseUrl,
      ) as string;
      const button = page.getByRole("link", { name: BUTTON_NAME });
      await expect(button).toHaveAttribute("href", expectedChatUrl);
      const href = (await button.getAttribute("href")) ?? "";
      expect(href).toContain(`%0A${encodeURIComponent(expectedRoomUrl)}`);
      const text = new URL(href).searchParams.get("text") ?? "";
      expect(text.split("\n").at(-1)).toBe(expectedRoomUrl);
      expect(text).not.toContain("/pengelola");
      expect(text).not.toContain("127.0.0.1");
    }
    expect(SERVERS[0].publicBaseUrl).not.toBe(SERVERS[1].publicBaseUrl);
  });
});

// public-catalog task 11: the share card of the room page (R4.1 to R4.4,
// R4.6, R4.7; C22; CP3; project-foundation 18.8).

// The SVG of the same library call as lib/server/qr-code.ts (C8), which
// cannot be imported here because it is server-only.
function expectedQrSvg(url: string): string {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}

const NOT_COPIED_TEXT = "Tautan belum tersalin. Salin teks di kolom ini secara manual.";

test.describe("the share card of the room page (public-catalog task 11; business-indicators BI9)", () => {
  test("shares PUBLIC_BASE_URL/kamar/{code} as a link and a QR Code on both servers of one build (R4.1, R4.3, R4.6, CP3)", async ({
    page,
    context,
  }) => {
    // No session in this context: the page is a public page (R4.4).
    expect(await context.cookies()).toEqual([]);
    for (const { port, publicBaseUrl } of SERVERS) {
      const response = await page.goto(`${serverUrl(port)}/kamar/E2E-D-A1`);
      expect(response?.status()).toBe(200);
      const canonicalUrl = `${publicBaseUrl}/kamar/E2E-D-A1`;
      const shareUrl = `${canonicalUrl}?dari=tautan`;
      const share = page.getByTestId("share-room");
      await expect(share.getByRole("heading", { name: "Bagikan kamar ini" })).toBeVisible();
      const field = share.getByLabel("Tautan kamar ini");
      await expect(field).toHaveValue(shareUrl);
      expect(shareUrl).not.toContain("/pengelola");
      expect(shareUrl.startsWith(`${publicBaseUrl}/kamar/`)).toBe(true);

      const image = share.getByRole("img", { name: `QR Code untuk ${shareUrl}` });
      await expect(image).toBeVisible();
      const src = (await image.getAttribute("src")) ?? "";
      expect(src.startsWith("data:image/svg+xml;base64,")).toBe(true);
      expect(Buffer.from(src.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8")).toBe(
        expectedQrSvg(shareUrl),
      );
      await expect(share.locator("figcaption")).toHaveText("Pindai untuk membuka halaman ini");
      // Canonical URL and og:url stay clean without ?dari= (18.8; BI9).
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonicalUrl);
      await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonicalUrl);
    }
    expect(SERVERS[0].publicBaseUrl).not.toBe(SERVERS[1].publicBaseUrl);
  });

  test("copies the room link with ?dari=tautan (never forwarding an incoming ?dari=), and selects it when copying fails (R4.2, BI9)", async ({
    page,
    context,
    baseURL,
  }) => {
    const canonicalUrl = `${SERVERS[0].publicBaseUrl}/kamar/E2E-D-C1`;
    const shareUrl = `${canonicalUrl}?dari=tautan`;
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/kamar/E2E-D-C1?dari=poster");
    const share = page.getByTestId("share-room");
    const button = share.getByRole("button", { name: "Salin tautan" });
    expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await button.click();
    await expect(share.getByTestId("copy-result")).toHaveText("Tautan tersalin.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(shareUrl);
    // WhatsApp message keeps the clean room URL without ?dari=.
    const waHref = (await page.getByTestId("whatsapp-button").getAttribute("href")) ?? "";
    expect(new URL(waHref).searchParams.get("text")?.split("\n").at(-1)).toBe(canonicalUrl);

    // A clipboard that refuses.
    const refusing = await context.newPage();
    await refusing.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("refused for the test")) },
      });
    });
    await openRoom(refusing, "E2E-D-C1");
    const refusedShare = refusing.getByTestId("share-room");
    await refusedShare.getByRole("button", { name: "Salin tautan" }).click();
    await expect(refusedShare.getByTestId("copy-result")).toHaveText(NOT_COPIED_TEXT);
    const field = refusedShare.getByLabel("Tautan kamar ini");
    await expect(field).toBeFocused();
    expect(await field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([
      0,
      shareUrl.length,
    ]);
    await expectFitsPhoneWidth(refusing);
  });

  test("comes after facilities and location on phone, and fits the phone width", async ({ page }) => {
    await openRoom(page, "E2E-D-A1");
    const facilitiesBox = await page.locator('article section[aria-labelledby="facilities-title"]').boundingBox();
    const locationBox = await page.getByTestId("site-location").boundingBox();
    const shareBox = await page.getByTestId("share-room").boundingBox();
    expect((facilitiesBox?.y ?? 0) + (facilitiesBox?.height ?? 0)).toBeLessThanOrEqual((locationBox?.y ?? 0) + 1);
    expect((locationBox?.y ?? 0) + (locationBox?.height ?? 0)).toBeLessThanOrEqual((shareBox?.y ?? 0) + 1);
    await expectFitsPhoneWidth(page);
  });
});

// public-redesign Task 8 (R7.1 to R7.6, R2.2, R11.1; design.md 6.5): the
// navy room board, the fact rows, the navy WhatsApp bar, and the failure and
// not-found views in the public style.
const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
// History: the navy board and its light ring of public-redesign, removed with
// their tokens in public-figma-v4 Task 21; only checked as absent.
const OLD_BOARD = rgb("#123057");
const OLD_RING = rgb("#C9D6E8");
const WHITE = "rgb(255, 255, 255)";
const PUBLIC_INK = rgb(PUBLIC_THEME_OVERRIDES.ink);
// public-figma-v4 (docs/tampilan.md): blue, strong blue, light blue.
const PRIMARY = rgb("#2563EB");
const PRIMARY_SOFT = rgb("#E8EFFE");
const PRIMARY_STRONG = rgb("#1D4ED8");
const INK_3 = rgb(PUBLIC_THEME_OVERRIDES["ink-3"]);

const top = async (page: Page, testId: string) => (await page.getByTestId(testId).first().boundingBox())?.y ?? -1;

test.describe("the room page in the public style (public-redesign Task 8)", () => {
  // public-figma-v4 Task 11 (R14.1, R14.2, Q7) replaced "the navy board comes
  // before the gallery" (public-redesign R7.1, PD7).
  test("at 360x800 the gallery comes first with round Kembali and Bagikan buttons, the white sheet overlaps it, and the first photo stays on the first screen (R14.1, R14.2, R14.9)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openRoom(page, "E2E-D-A1");

    const gallery = page.getByTestId("gallery");
    expect((await gallery.boundingBox())?.y).toBe(0);
    expect((await gallery.boundingBox())?.width).toBe(360);
    // The round buttons on the photo: 44 px, white, named for screen readers.
    const back = page.getByRole("link", { name: "Kembali ke katalog" });
    const share = page.getByRole("link", { name: "Bagikan kamar ini" });
    await expect(back).toHaveAttribute("href", "/");
    await expect(share).toHaveAttribute("href", "#bagikan");
    for (const button of [back, share]) {
      const box = await button.boundingBox();
      expect(Math.round(box?.width ?? 0)).toBe(44);
      expect(Math.round(box?.height ?? 0)).toBe(44);
      expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
    }
    await share.click();
    await expect(page).toHaveURL(/#bagikan$/);
    await expect(page.getByTestId("share-room")).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));

    // The sheet: white, rounded on top, overlapping the photo by 28 px, with
    // the pills, the H1, the house row, and the date in ink colours.
    const sheet = page.getByTestId("room-sheet");
    expect(await sheet.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopLeftRadius])).toEqual([
      WHITE,
      "28px",
    ]);
    const galleryBox = await gallery.boundingBox();
    const sheetBox = await sheet.boundingBox();
    expect(Math.round((galleryBox?.y ?? 0) + (galleryBox?.height ?? 0) - (sheetBox?.y ?? 0))).toBe(28);
    for (const inside of ["room-code-plate", "room-title", "room-type-pill", "room-house", "status-note"]) {
      expect(await sheet.locator(`[data-testid="${inside}"]`).count(), inside).toBe(1);
    }
    await expect(sheet.locator('[data-status="available"]')).toBeVisible();
    await expect(page.getByTestId("room-type-pill")).toHaveText("Besar");
    await expect(page.getByTestId("room-house")).toHaveText(HOUSE_LABELS.back);
    expect(await page.getByTestId("room-title").evaluate((el) => getComputedStyle(el).color)).toBe(PUBLIC_INK);
    // The price is in the bar below 1024 px (design.md 6.5 [asumsi Task 11] (e)).
    await expect(page.getByTestId("room-price")).toBeHidden();

    // Order on a phone: gallery, sheet, facts, facilities, location, share card.
    const order = [
      await top(page, "gallery"),
      await top(page, "room-sheet"),
      await top(page, "room-facts"),
      (await page.locator('article section[aria-labelledby="facilities-title"]').boundingBox())?.y ?? -1,
      await top(page, "site-location"),
      await top(page, "share-room"),
    ];
    expect(order).toEqual([...order].sort((a, b) => a - b));

    // PD7: the first photo is on the first screen, above the bar, so it keeps
    // priority (eager, fetchpriority high); the second photo stays lazy.
    const first = page.getByTestId("gallery-photo").first().locator("img");
    await expect(first).toHaveAttribute("loading", "eager");
    await expect(first).toHaveAttribute("fetchpriority", "high");
    await expect(page.getByTestId("gallery-photo").nth(1).locator("img")).toHaveAttribute("loading", "lazy");
    const photoBox = await first.boundingBox();
    const barBox = await page.getByTestId("whatsapp-bar").boundingBox();
    const shownHeight = Math.min((photoBox?.y ?? 0) + (photoBox?.height ?? 0), barBox?.y ?? 0) - (photoBox?.y ?? 0);
    const measurement = `photo top ${photoBox?.y}, photo height ${photoBox?.height}, bar top ${barBox?.y}, photo shown ${shownHeight} px`;
    test.info().annotations.push({ type: "PD7 measurement 360x800", description: measurement });
    console.log(`PD7 measurement 360x800: ${measurement}`);
    expect(photoBox?.y ?? 9999).toBeLessThan(barBox?.y ?? 0);
    expect(shownHeight).toBeGreaterThanOrEqual((photoBox?.height ?? 0) / 2);
    await expectFitsPhoneWidth(page);
  });

  // public-figma-v4 Task 11 (R14.2, R14.3) replaced "the facts are pictogram
  // rows on a white card" (public-redesign R7.2).
  test("the spec tiles: a 48 px light blue circle, the value, then the label; three without a size, four with one (R14.2, R14.3)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openRoom(page, "E2E-D-A1");
    const facts = page.getByTestId("room-facts");
    expect(await facts.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
    await expect(facts.locator("dt")).toHaveText(["Letak", "Pendingin", "Kamar mandi"]);
    await expect(facts.locator("dd")).toHaveText([HOUSE_LABELS.back, acLabel(true), "Belum dicatat"]);
    await expect(page.getByTestId("room-size")).toHaveCount(0);
    const circles = facts.locator('dt > span[aria-hidden="true"]');
    await expect(circles).toHaveCount(3);
    expect(await circles.evaluateAll((items) => items.map((item) => item.querySelectorAll("svg").length))).toEqual([1, 1, 1]);
    const circle = await circles.first().evaluate((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return [Math.round(box.width), Math.round(box.height), style.backgroundColor];
    });
    expect(circle).toEqual([48, 48, PRIMARY_SOFT]);
    // Circle above the value, value above the label, in one column.
    const circleBox = await circles.first().boundingBox();
    const ddBox = await facts.locator("dd").first().boundingBox();
    const dtBox = await facts.locator("dt").first().boundingBox();
    expect((circleBox?.y ?? 0) + (circleBox?.height ?? 0)).toBeLessThanOrEqual((ddBox?.y ?? 0) + 1);
    expect((ddBox?.y ?? 0) + (ddBox?.height ?? 0)).toBeLessThanOrEqual((dtBox?.y ?? 0) + 1);
    await expectFitsPhoneWidth(page);

    await updateRoomDocument("E2E-D-A1", { roomLengthM: 3, roomWidthM: 4 });
    await openRoom(page, "E2E-D-A1");
    await expect(facts.locator("dt")).toHaveText(["Letak", "Pendingin", "Kamar mandi", "Ukuran"]);
    await expect(circles).toHaveCount(4);
    await expectFitsPhoneWidth(page);
  });

  // public-figma-v4 Task 21 (owner, 11 December 2026; Figma 72:73) replaced
  // "the facilities, location, and share cards each start with one navy
  // pictogram": the pictogram is light-blue primary-soft with a
  // primary-strong icon, 36 px with corners of 10 px.
  test("the facilities, location, and share cards each start with one light-blue pictogram (R7.8, public-figma-v4 Task 21)", async ({ page }) => {
    await openRoom(page, "E2E-D-A1");
    for (const [id, name] of [
      ["facilities-title", "Fasilitas kamar"],
      ["site-location-title", "Lokasi"],
      ["share-room-title", "Bagikan kamar ini"],
    ]) {
      const title = page.locator(`main #${id}`);
      const pictogram = title.getByTestId("panel-pictogram");
      await expect(pictogram, id).toHaveCount(1);
      await expect(pictogram, id).toHaveAttribute("aria-hidden", "true");
      const look = await pictogram.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.backgroundColor, style.color, style.width, style.height, style.borderTopLeftRadius];
      });
      expect(look, id).toEqual([PRIMARY_SOFT, PRIMARY_STRONG, "36px", "36px", "10px"]);
      expect(look[0], id).not.toBe(OLD_BOARD);
      expect(await pictogram.locator("svg").count(), id).toBe(1);
      // The heading reads as its text only.
      await expect(page.getByRole("heading", { level: 2, name, exact: true }), id).toBeVisible();
      expect(await title.evaluate((el) => getComputedStyle(el).fontSize), id).toBe("18px");
    }
  });

  // public-figma-v4 Task 11 (R14.4, R14.5, R14.6) replaced "the bar below
  // 1024 px is navy with light text and one yellow button" (public-redesign
  // R7.3, R7.5).
  test("the bar below 1024 px is white with a blue price, the soft 48 px chatbot button, and the one blue WhatsApp button; no launcher (R14.4–R14.6)", async ({
    page,
  }) => {
    for (const viewport of [
      { width: 360, height: 800 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(viewport);
      await openRoom(page, "E2E-D-A1");
      const bar = page.getByTestId("whatsapp-bar");
      const look = await bar.evaluate((el) => ({
        position: getComputedStyle(el).position,
        background: getComputedStyle(el).backgroundColor,
        radius: getComputedStyle(el).borderTopLeftRadius,
        price: getComputedStyle(el.querySelector("p")!).color,
        note: getComputedStyle(el.querySelector('[data-testid="whatsapp-bar-note"]')!).color,
      }));
      expect(look, `${viewport.width}`).toEqual({ position: "sticky", background: WHITE, radius: "20px", price: PRIMARY, note: INK_3 });
      await expect(bar.getByTestId("whatsapp-bar-note")).toHaveText("per bulan, tersedia");
      const button = bar.getByTestId("whatsapp-button");
      await expect.poll(() => button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PRIMARY);
      expect(await button.evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
      expect(Math.round((await button.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(48);
      await expect(page.locator('main a[href*="wa.me"]')).toHaveCount(1);
      // The message and the room link on its last line are unchanged (R11.1).
      await expect(button).toHaveAttribute("href", A1_CHAT);
      const chatbot = bar.getByTestId("room-chatbot-button-compact");
      await expect(chatbot).toBeVisible();
      await expect(chatbot).toHaveAccessibleName("Tanya chatbot soal kamar ini");
      const chatbotLook = await chatbot.evaluate((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return [Math.round(box.width), Math.round(box.height), style.backgroundColor, style.color];
      });
      expect(chatbotLook).toEqual([48, 48, PRIMARY_SOFT, PRIMARY_STRONG]);
      // Everything stays inside the bar, and the floating launcher is gone.
      const barBox = await bar.boundingBox();
      for (const inside of [button, chatbot]) {
        const box = await inside.boundingBox();
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual((barBox?.x ?? 0) + (barBox?.width ?? 0));
        expect(box?.x ?? -1).toBeGreaterThanOrEqual(barBox?.x ?? 0);
      }
      await expect(page.getByTestId("chat-widget")).toBeAttached();
      await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${viewport.width}`).toBeLessThanOrEqual(viewport.width);
    }
  });

  // public-figma-v4 Task 11 (R17.3; design.md 6.5 [asumsi Task 11] (a))
  // replaced "from 1024 px only the navy board sticks on the right, with the
  // WhatsApp button and a light outlined chatbot button" (public-redesign
  // R7.4): the same layout, in the v4 colours.
  test("from 1024 px only the white room card sticks on the right, with the blue WhatsApp button and the outlined chatbot button (R17.3)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openRoom(page, "E2E-D-A1");
    const panel = page.getByTestId("room-summary-panel");
    expect(await panel.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopLeftRadius])).toEqual([
      WHITE,
      "20px",
    ]);
    await expect(panel.getByTestId("room-price")).toBeVisible();
    await expect(panel.getByTestId("room-price")).toHaveText("Rp850.000 per bulan");
    const button = panel.getByTestId("whatsapp-button");
    await expect(button).toBeVisible();
    // innerText leaves out the phone label, which is display: none here.
    expect((await button.innerText()).trim()).toBe("Tanya kamar ini lewat WhatsApp");
    expect(await button.evaluate((el) => Math.round(el.getBoundingClientRect().height))).toBeGreaterThanOrEqual(52);
    await expect.poll(() => button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PRIMARY);
    expect(await page.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    const chatbot = panel.getByTestId("room-chatbot-button");
    await expect(chatbot).toBeVisible();
    await expect(page.getByTestId("room-chatbot-button-compact")).toBeHidden();
    expect(
      await chatbot.evaluate((el) => {
        const style = getComputedStyle(el);
        return [style.backgroundColor, style.borderTopColor, style.color];
      }),
    ).toEqual([WHITE, PRIMARY, PRIMARY]);
    // public-figma-v4 Task 14 (R14.6, owner 11 December 2026) replaced "the
    // floating launcher shows from 1024 px": no launcher on a room page.
    await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
    // The right column holds only the room card (public-redesign R7.4; not sticky since 15 Dec 2026).
    const rail = page.getByTestId("room-card-rail");
    expect(await rail.locator('[data-testid="room-facts"], [data-testid="share-room"]').count()).toBe(0);
    expect(await rail.evaluate((el) => el.children.length)).toBe(1);
    // public-figma-v4 Task 14 (Figma 65:74) replaced "facts and share in the
    // left column, the circle above the value": the spec card spans the grid
    // under the gallery and the card, with the circle left of the value; the
    // share card sits right of "Lokasi".
    const panelBox = await panel.boundingBox();
    const galleryBox = await page.getByTestId("gallery").boundingBox();
    const factsBox = await page.getByTestId("room-facts").boundingBox();
    const locationBox = await page.getByTestId("site-location").boundingBox();
    const shareBox = await page.getByTestId("share-room").boundingBox();
    expect(Math.abs((factsBox?.x ?? -1) - (galleryBox?.x ?? 0))).toBeLessThanOrEqual(1);
    expect((factsBox?.x ?? 0) + (factsBox?.width ?? 0)).toBeGreaterThanOrEqual((panelBox?.x ?? 0) + (panelBox?.width ?? 0) - 1);
    expect(factsBox?.y ?? 0).toBeGreaterThanOrEqual((galleryBox?.y ?? 0) + (galleryBox?.height ?? 0));
    expect(Math.abs((locationBox?.x ?? -1) - (galleryBox?.x ?? 0))).toBeLessThanOrEqual(1);
    expect(shareBox?.x ?? 0).toBeGreaterThanOrEqual((locationBox?.x ?? 0) + (locationBox?.width ?? 0));
    expect(Math.abs((shareBox?.y ?? 0) - (locationBox?.y ?? 0))).toBeLessThanOrEqual(1);
    const dtBox = await page.getByTestId("room-facts").locator("dt").first().boundingBox();
    const iconBox = await page.getByTestId("room-facts").locator('dt > span[aria-hidden="true"]').first().boundingBox();
    expect((iconBox?.x ?? 0) + (iconBox?.width ?? 0)).toBeLessThanOrEqual((dtBox?.x ?? 0) + 1);
  });

  // public-figma-v4 Task 11 replaced "every status pill on the board has a
  // light 1 px ring" (owner, 10 December 2026): the navy board is gone, so
  // the room page pill is the v4 pill of the catalogue card, without a ring.
  test("the status pill of the room page has no ring at 360 and 1280 px, like the catalogue card pill (public-figma-v4 Task 11)", async ({
    page,
  }) => {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [code, status] of [
        ["E2E-D-A1", "available"],
        ["E2E-D-C1", "occupied"],
        ["E2E-D-B1", "unconfirmed"],
      ] as const) {
        await openRoom(page, code);
        const pill = page.getByTestId("room-sheet").locator(`[data-status="${status}"]`);
        await expect(pill, `${code} ${width}`).toBeVisible();
        expect(await pill.evaluate((el) => getComputedStyle(el).boxShadow), `${code} ${width}`).not.toContain(OLD_RING);
      }
    }
    // public-figma-v4 Task 7 (Q4): the occupied card shows with a matching filter.
    await page.goto("/?ac=tidak");
    const cardPill = page.locator('[data-theme="public"] [data-testid="room-card"][data-code="E2E-D-C1"] [data-status="occupied"]');
    await expect(cardPill).toBeVisible();
    expect(await cardPill.evaluate((el) => getComputedStyle(el).boxShadow)).not.toContain(OLD_RING);
  });

  // public-figma-v4 Task 17 (Figma 67:339) replaced "an ink underlined way
  // back" (public-redesign R7.6): the header, then the v4 card with the strong
  // blue BackLink and no retry.
  test("the not-found view takes the v4 card under the header (R7.6; public-figma-v4 Task 17)", async ({ page }) => {
    await page.goto("/kamar/ZZ-404");
    const view = page.locator('[data-theme="public"] [data-testid="room-not-found"]');
    await expect(view.getByRole("heading", { level: 1, name: NOT_FOUND_TEXT })).toBeVisible();
    await expect(page.getByRole("banner")).toBeVisible();
    const card = view.getByTestId("room-not-found-card");
    // The not-found boundary can replace the server card during hydration.
    // Check the active card and its link after the chat action has mounted.
    await expect(view.getByRole("button", { name: "Tanya chatbot" })).toBeVisible();
    await expect(card).toHaveCSS("background-color", WHITE);
    await expect(card.getByRole("link", { name: "Muat ulang" })).toHaveCount(0);
    const back = view.getByRole("link", { name: "Kembali ke katalog" });
    await expect(back).toHaveAttribute("href", "/");
    await expect(back).toHaveCSS("color", PRIMARY_STRONG);
    await expect(back).toHaveCSS("text-decoration-line", "underline");
    await expect(page.locator("main")).toHaveCount(1);
  });

  test("aligns icons, values, and labels across all four spec columns on a 360 px phone even when text wraps unevenly (16 December 2026)", async ({
    page,
  }) => {
    await seedRoom("E2E-D-ALIGN", {
      roomType: "Standar",
      monthlyPrice: 700000,
      houseLocation: "front",
      hasAc: false,
      facilities: [],
      roomLengthM: 3,
      roomWidthM: 2,
      status: "available",
      statusUpdatedAt: STATUS_TIME,
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await openRoom(page, "E2E-D-ALIGN");

    const facts = page.getByTestId("room-facts");
    await expect(facts.locator("dd").nth(0)).toHaveText("Rumah depan");
    await expect(facts.locator("dd").nth(1)).toHaveText("Tanpa AC");
    await expect(facts.locator("dd").nth(2)).toHaveText("Belum dicatat");
    await expect(page.getByTestId("room-size-dimensions")).toHaveText("3 x 2 m");

    const metrics = await facts.evaluate((dl) => {
      const tiles = Array.from(dl.querySelectorAll<HTMLElement>(":scope > div"));
      return tiles.map((tile) => {
        const icon = tile.querySelector<HTMLElement>('dt > span[aria-hidden="true"]')!.getBoundingClientRect();
        const dd = tile.querySelector<HTMLElement>("dd")!.getBoundingClientRect();
        const dt = tile.querySelector<HTMLElement>("dt")!.getBoundingClientRect();
        return {
          iconTop: icon.top,
          iconBottom: icon.bottom,
          ddTop: dd.top,
          ddBottom: dd.bottom,
          dtTop: dt.top,
        };
      });
    });

    expect(metrics).toHaveLength(4);
    const spread = (values: number[]) => Math.max(...values) - Math.min(...values);
    expect(spread(metrics.map((m) => m.iconTop))).toBeLessThanOrEqual(1);
    expect(spread(metrics.map((m) => m.ddTop))).toBeLessThanOrEqual(1);
    expect(spread(metrics.map((m) => m.dtTop))).toBeLessThanOrEqual(1);

    const maxIconBottom = Math.max(...metrics.map((m) => m.iconBottom));
    const minDdTop = Math.min(...metrics.map((m) => m.ddTop));
    const maxDdBottom = Math.max(...metrics.map((m) => m.ddBottom));
    const minDtTop = Math.min(...metrics.map((m) => m.dtTop));
    expect(minDdTop).toBeGreaterThanOrEqual(maxIconBottom + 4);
    expect(minDtTop).toBeGreaterThanOrEqual(maxDdBottom);

    await expectFitsPhoneWidth(page);
  });
});
