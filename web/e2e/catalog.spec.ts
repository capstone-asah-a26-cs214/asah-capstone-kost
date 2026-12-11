import { expect, test, type Page } from "@playwright/test";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import qrcode from "qrcode-generator";
import { formatWibDate, formatWibShortDate, UNCONFIRMED_NOTE } from "@/lib/room-format";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { BARE_SITE_SERVER, E2E_SITE, FIRESTORE_DOWN_SERVER, SERVER_ENV, SERVERS, serverUrl } from "./env";
import { clearFirestore, seedPhoto, seedRoom, updateRoomDocument } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// public-catalog task 6: the catalogue / on a 360 px phone screen, against
// the standalone build and the emulators. Every room is made up (codes
// E2E-K-...) or a labelled simulated room; no price is Rp600 ribu (R6.3).
//   E2E-K-A1  available, with a photo and a name
//   E2E-K-A2  available, simulated data and status
//   E2E-K-B1  unconfirmed
//   E2E-K-A0  occupied; first by code, last by group
//   E2E-K-C1  occupied, without AC, six facilities
//   E2E-K-D1  draft (available), never shown
//   E2E-K-X1  inactive (available), never shown

const STATUS_TIME = Timestamp.fromDate(new Date("2026-11-20T03:00:00.000Z"));
// The card writes the short date, "Diperbarui 20 Nov" (R1.11; task 9a); the
// full date is the title of its time element and stays on the room page.
const STATUS_DATE = formatWibShortDate(STATUS_TIME.toDate().toISOString()) as string;
const STATUS_FULL_DATE = formatWibDate(STATUS_TIME.toDate().toISOString()) as string;
const LOADING_TEXT = "Memuat daftar kamar…";
const EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";
const FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
const NOTICE_TEXT =
  "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi.";
const STATUS_LABELS = { available: "Tersedia", unconfirmed: "Belum terkonfirmasi", occupied: "Terisi" } as const;

async function seedCatalog(): Promise<void> {
  const photo = await seedPhoto("E2E-K-A1", "e2e-k-foto-1");
  await seedRoom("E2E-K-A1", {
    name: "Kamar depan",
    monthlyPrice: 900000,
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    photos: [photo],
  });
  await seedRoom("E2E-K-A2", {
    roomType: "Besar",
    monthlyPrice: 800000,
    houseLocation: "back",
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
  });
  await seedRoom("E2E-K-B1", { status: "unconfirmed", statusUpdatedAt: STATUS_TIME });
  await seedRoom("E2E-K-C1", {
    roomType: "Ekonomi",
    monthlyPrice: 700000,
    hasAc: false,
    status: "occupied",
    statusUpdatedAt: STATUS_TIME,
    facilities: ["bed", "wardrobe", "desk", "chair", "fan", "wifi"],
  });
  // Its code comes first, its group last, so the order by code alone fails.
  await seedRoom("E2E-K-A0", { status: "occupied", statusUpdatedAt: STATUS_TIME });
  await seedRoom("E2E-K-D1", { status: "available", verificationStatus: "draft" });
  await seedRoom("E2E-K-X1", { status: "available", isActive: false });
}

// The cards once React has moved them out of the streamed hidden part.
async function cards(page: Page) {
  const all = page.getByTestId("room-card");
  await expect(all.first()).toBeVisible();
  for (const card of await all.all()) await expect(card).toBeVisible();
  return all;
}

async function cardCodes(page: Page): Promise<string[]> {
  return (await cards(page)).evaluateAll((elements) => elements.map((element) => element.getAttribute("data-code") ?? ""));
}

// public-figma-v4 Task 7 (Q4): every public room is a tile of the status
// grid, grouped by house; the unfiltered card list holds the available rooms.
async function tileCodes(page: Page): Promise<string[]> {
  const tiles = page.getByTestId("status-tile");
  await expect(tiles.first()).toBeVisible();
  return tiles.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-code") ?? ""));
}

// Firestore pointed at a closed port, for the failure view (R1.8).
let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("the catalogue / at 360 px (public-catalog task 6)", () => {
  // public-figma-v4 Task 7 (Q4) replaced "shows every public room as a card,
  // in catalogue order, with its facts": without a filter the cards are the
  // available rooms; every public room, in the same per-house order as the
  // old routes, is a tile of the status grid; a filtered URL shows the cards
  // of the other statuses with their facts.
  test("shows every public room in the status grid, the available rooms as cards, in catalogue order, with their facts (R1.1 to R1.6, R1.11, CP2)", async ({
    page,
  }) => {
    await seedCatalog();
    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: "Kost dekat kampus UPN Surabaya" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kamar tersedia" })).toBeVisible();

    // Available rooms by code; no draft, no inactive room (R1.1, R1.4).
    expect(await cardCodes(page)).toEqual(["E2E-K-A1", "E2E-K-A2"]);
    // Per house (front, then back), and inside each house available by code,
    // then unconfirmed, then occupied. E2E-K-A2 is the one back-house room.
    expect(await tileCodes(page)).toEqual(["E2E-K-A1", "E2E-K-B1", "E2E-K-A0", "E2E-K-C1", "E2E-K-A2"]);
    await expect(page.getByTestId("status-grid").getByRole("heading", { name: "Status 5 kamar" })).toBeVisible();
    await expect(page.getByTestId("all-rooms-link")).toHaveText("Lihat semua 5 kamar");
    await expect(page.locator('[data-code="E2E-K-D1"]')).toHaveCount(0);
    await expect(page.locator('[data-code="E2E-K-X1"]')).toHaveCount(0);

    const a1 = page.locator('[data-testid="room-card"][data-code="E2E-K-A1"]');
    await expect(a1).toHaveAttribute("href", "/kamar/E2E-K-A1");
    await expect(a1.getByTestId("card-code")).toHaveText("E2E-K-A1");
    await expect(a1.getByTestId("card-type")).toHaveText("Standar, Kamar depan");
    await expect(a1.getByTestId("card-price")).toHaveText("Rp900.000 per bulan");
    await expect(a1.getByTestId("card-facts")).toHaveText(`Rumah depan, Diperbarui ${STATUS_DATE}`);
    await expect(a1.getByTestId("card-ac")).toHaveText("AC");
    expect(STATUS_DATE).toBe("20\u00A0Nov");
    await expect(a1.getByTestId("status-date")).toHaveAttribute("title", STATUS_FULL_DATE);
    await expect(a1.getByTestId("card-facilities")).toHaveText("Kasur, Lemari");
    await expect(a1.locator('[data-status="available"]')).toHaveText("Tersedia");
    const photo = a1.getByRole("img", { name: "Foto kamar E2E-K-A1" });
    // next/image sets the src again after hydration (to replay an early
    // error), which makes the attribute a full URL; the path is what counts.
    await expect(photo).toHaveAttribute("src", /^(http:\/\/127\.0\.0\.1:\d+)?\/foto\/E2E-K-A1\/e2e-k-foto-1\/thumb\.webp$/);
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
    // public-figma-v4 R8.1: the 180 px photo of a v4 card on a phone.
    expect(Math.round((await photo.boundingBox())?.height ?? 0)).toBe(180);
    // A card has no WhatsApp link (R3.7); general links live elsewhere.
    await expect(page.locator('[data-testid="room-card"][href*="wa.me"], [data-testid="room-card"] [href*="wa.me"]')).toHaveCount(0);
    expect(await page.locator('a[href*="wa.me"]').count()).toBeGreaterThanOrEqual(1);

    // Occupied and unconfirmed rooms stay in the catalogue (R1.6): their
    // cards appear with a filter that matches them.
    await page.goto("/?rumah=depan");
    await cards(page);
    const c1 = page.locator('[data-testid="room-card"][data-code="E2E-K-C1"]');
    await expect(c1.getByTestId("card-facts")).toHaveText(`Rumah depan, Diperbarui ${STATUS_DATE}`);
    await expect(c1.getByTestId("card-ac")).toHaveText("Tanpa AC");
    await expect(c1.getByTestId("card-facilities")).toHaveText("Kasur, Lemari, Meja belajar, Kursi, dan 2 lainnya");
    await expect(c1.locator('[data-status="occupied"]')).toHaveText("Terisi");
    // A room without photos gets the stand-in box (R2.7).
    await expect(page.locator('[data-code="E2E-K-B1"]').getByTestId("photo-placeholder")).toHaveText("Foto belum tersedia");

    await page.goto("/");
    await a1.click();
    await expect(page).toHaveURL(/\/kamar\/E2E-K-A1$/);
  });

  test("never shows an unconfirmed room as available, also with forced colours (R1.5, CP1, C4)", async ({ page }) => {
    await seedCatalog();
    // public-figma-v4 Task 7 (Q4): the unconfirmed card shows with a filter
    // that matches it; its grid tile is checked below.
    await page.goto("/?rumah=depan");
    await cards(page);
    const b1 = page.locator('[data-testid="room-card"][data-code="E2E-K-B1"]');
    await expect(b1).toHaveAttribute("data-status", "unconfirmed");
    await expect(b1).not.toContainText("Tersedia");
    await expect(b1).not.toContainText("Diperbarui");
    // The pill is the status text; the facts line does not repeat it (R1.11).
    await expect(b1.getByTestId("card-facts")).toHaveText("Rumah depan");
    // Its grid tile: unconfirmed by name and icon, never available.
    const tile = page.locator('[data-testid="status-tile"][data-code="E2E-K-B1"]');
    await expect(tile).toHaveAttribute("data-status", "unconfirmed");
    await expect(tile).toHaveAccessibleName("Kamar E2E-K-B1, belum terkonfirmasi");
    await expect(tile.locator('[data-icon="check"]')).toHaveCount(0);
    expect(await tile.getAttribute("class")).not.toMatch(/available/);
    await expect(b1).not.toContainText(UNCONFIRMED_NOTE);
    await expect(b1.getByText(STATUS_LABELS.unconfirmed)).toHaveCount(1);
    await expect(b1.locator('[data-icon="check"]')).toHaveCount(0);
    expect(await b1.locator('[data-status="unconfirmed"]').getAttribute("class")).not.toMatch(/available/);

    // Without the page's colours, every status still reads as text.
    await page.emulateMedia({ forcedColors: "active" });
    for (const card of await (await cards(page)).all()) {
      const status = (await card.getAttribute("data-status")) as keyof typeof STATUS_LABELS;
      await expect(card.locator(`[data-status="${status}"]`)).toHaveText(STATUS_LABELS[status]);
      await expect(card.locator(`[data-status="${status}"]`)).toBeVisible();
    }
  });

  test("writes AC once per card, also for an old document with AC in its facilities (room-management R11.9)", async ({
    page,
  }) => {
    await seedCatalog();
    await seedRoom("E2E-K-L1", { hasAc: false, status: "available", statusUpdatedAt: STATUS_TIME });
    await updateRoomDocument("E2E-K-L1", { facilities: ["Kasur", "AC", " ac "], otherFacilities: FieldValue.delete() });
    // public-figma-v4 Task 7 (Q4): a filter that shows every front-house card.
    await page.goto("/?rumah=depan");
    for (const card of await (await cards(page)).all()) {
      const text = await card.innerText();
      expect((text.match(/\bac\b/gi) ?? []).length, await card.getAttribute("data-code") ?? "").toBe(1);
    }
    await expect(page.locator('[data-code="E2E-K-L1"]').getByTestId("card-facilities")).toHaveText("Kasur");
  });

  test("shows one simulation notice only while a simulated room is public (R1.12, R6.1)", async ({ page }) => {
    await seedCatalog();
    await page.goto("/");
    await cards(page);
    await expect(page.getByTestId("simulated-notice")).toHaveText(NOTICE_TEXT);
    await expect(page.getByRole("note")).toHaveCount(1);
    const a2 = page.locator('[data-testid="room-card"][data-code="E2E-K-A2"]');
    // One small label next to the code; the explanation is the notice (R6.1;
    // task 9a).
    await expect(a2.getByTestId("simulated-label")).toHaveText(["Simulasi"]);
    // The label is in the line of the code and the type.
    await expect(a2.getByTestId("simulated-label").locator("xpath=..")).toHaveText("Besar Simulasi");
    await expect(a2).not.toContainText("Data simulasi");
    await expect(a2).not.toContainText("Status hunian simulasi");
    await expect(page.locator('[data-code="E2E-K-A1"]').getByTestId("simulated-label")).toHaveCount(0);

    // Back to a draft, the simulated room and the notice leave the page.
    await updateRoomDocument("E2E-K-A2", { verificationStatus: "draft" });
    await page.reload();
    await cards(page);
    await expect(page.locator('[data-code="E2E-K-A2"]')).toHaveCount(0);
    await expect(page.getByTestId("simulated-notice")).toHaveCount(0);
  });

  test("says that no room can be shown yet when none is public (R1.7)", async ({ page }) => {
    await seedRoom("E2E-K-D1", { verificationStatus: "draft" });
    await page.goto("/");
    await expect(page.getByTestId("catalog-empty")).toHaveText(EMPTY_TEXT);
    await expect(page.getByTestId("room-card")).toHaveCount(0);
    await expect(page.getByTestId("simulated-notice")).toHaveCount(0);
    await expectFitsPhoneWidth(page);
  });

  test("shows a failure with a reload link, not the empty text, when Firestore is out of reach (R1.8)", async ({
    page,
  }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/`);
    expect(response?.status()).toBe(200);
    const failed = page.getByTestId("catalog-failed");
    await expect(failed).toBeVisible({ timeout: 30_000 });
    await expect(failed).toContainText(FAILED_TEXT);
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/");
    await expect(page.getByText(EMPTY_TEXT)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Kost dekat kampus UPN Surabaya" }),
    ).toBeVisible();
    await expectFitsPhoneWidth(page);
  });

  test("has the rooms in the first HTML after the loading view, without fields outside the public shape (R1.9, R6.2, R7.6)", async ({
    request,
  }) => {
    await seedCatalog();
    const response = await request.get("/");
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(LOADING_TEXT);
    for (const code of ["E2E-K-A0", "E2E-K-A1", "E2E-K-A2", "E2E-K-B1", "E2E-K-C1"]) expect(html).toContain(code);
    for (const hidden of ["E2E-K-D1", "E2E-K-X1", "createRequestId", "verificationStatus", "dataSource", "statusSource"]) {
      expect(html).not.toContain(hidden);
    }
  });

  test("counts the same rooms per status as the count boxes of /pengelola/kamar (room-management R1.11, K16)", async ({
    page,
    context,
  }) => {
    await seedCatalog();
    // One more of each kind that both pages leave out or count.
    await seedRoom("E2E-K-B2", { status: "unconfirmed" });
    await seedRoom("E2E-K-D2", { status: "occupied", verificationStatus: "draft" });
    await seedRoom("E2E-K-X2", { status: "unconfirmed", isActive: false });

    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    // panel-figma-v4 Task 8 (R10.6; design 9.2, the panel part of this test
    // only): the numbers of the panel are in its status chips.
    const boxes = page.locator('[data-testid="room-list-chip"]:not([data-status="all"])');
    await expect(boxes).toHaveCount(3);
    const panel: Record<string, number> = {};
    for (const box of await boxes.all()) {
      await expect(box).toBeVisible();
      panel[(await box.getAttribute("data-status")) as string] = Number(await box.getByTestId("room-list-chip-count").innerText());
    }
    // Let the streamed page finish before leaving it.
    await page.waitForLoadState("load");
    await context.clearCookies();

    await page.goto("/");
    // public-figma-v4 Task 7 (Q4): every public room is a tile of the status
    // grid, so the grid is counted (the unfiltered cards are only available).
    await tileCodes(page);
    const catalogue: Record<string, number> = { available: 0, unconfirmed: 0, occupied: 0 };
    for (const tile of await page.getByTestId("status-tile").all()) catalogue[(await tile.getAttribute("data-status")) as string] += 1;

    expect(catalogue).toEqual({ available: 2, unconfirmed: 2, occupied: 2 });
    expect(panel).toEqual(catalogue);
  });

  test("keeps the card's short date day and month on the same line at 360 px", async ({ page }) => {
    const wideDate = Timestamp.fromDate(new Date("2026-08-28T03:00:00.000Z"));
    await seedRoom("E2E-K-W1", {
      houseLocation: "back",
      hasAc: false,
      status: "available",
      statusUpdatedAt: wideDate,
    });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await cards(page);
    await page.evaluate(() => document.fonts.ready);

    const time = page.locator('[data-testid="room-card"][data-code="E2E-K-W1"]').getByTestId("status-date");
    await expect(time).toBeVisible();
    const measured = await time.evaluate((element) => {
      const textNode = element.firstChild;
      const text = textNode?.textContent ?? "";
      const match = /(\d+)(\s+)([A-Za-z]+)$/.exec(text);
      if (!textNode || !match) return { text, ok: false, rects: 0, dayTop: 0, monthTop: 0, separator: "" };
      const start = match.index;
      const dayEnd = start + match[1].length;
      const monthStart = dayEnd + match[2].length;
      const monthEnd = monthStart + match[3].length;

      const pairRange = document.createRange();
      pairRange.setStart(textNode, start);
      pairRange.setEnd(textNode, monthEnd);

      const dayRange = document.createRange();
      dayRange.setStart(textNode, start);
      dayRange.setEnd(textNode, dayEnd);

      const monthRange = document.createRange();
      monthRange.setStart(textNode, monthStart);
      monthRange.setEnd(textNode, monthEnd);

      return {
        text,
        ok: true,
        rects: pairRange.getClientRects().length,
        dayTop: dayRange.getBoundingClientRect().top,
        monthTop: monthRange.getBoundingClientRect().top,
        separator: match[2],
      };
    });

    expect(measured.ok, measured.text).toBe(true);
    expect(measured.rects, `day and month split across lines in "${measured.text}"`).toBe(1);
    expect(Math.abs(measured.dayTop - measured.monthTop), `line top mismatch in "${measured.text}"`).toBeLessThan(1);
    expect(measured.separator, measured.text).toBe("\u00A0");
  });

  test("fits the phone width with every card shown", async ({ page }) => {
    await seedCatalog();
    await page.goto("/");
    await cards(page);
    await page.evaluate(() => document.fonts.ready);
    await expectFitsPhoneWidth(page);
    await page.screenshot({ path: test.info().outputPath("katalog-360.png"), fullPage: true });
  });
});

// public-catalog task 8: "Tanya pengelola", the catalogue's QR Code and link,
// and an empty WhatsApp number (R1.7, R3.6, R3.9, R4.5, R4.9, R5.1).
const KOST_NAME = "Kost Umik Susi";
const NUMBER_MISSING_TEXT = "Kontak WhatsApp pengelola belum tersedia.";
// public-figma-v4 Task 10 (FV12, owner 11 December 2026) replaced the ask
// block #tanya-pengelola of / with the phone bottom bar, which holds the
// same general "Tanya pengelola" link, or the note without a number; these
// tests run at the default 360 px.
const askBlock = (page: Page) => page.getByTestId("home-bottom-bar");

// The SVG of the same library call as lib/server/qr-code.ts (C8), which
// cannot be imported here because it is server-only.
function expectedQrSvg(url: string): string {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}

test.describe("ask the manager and share the catalogue (public-catalog task 8)", () => {
  test("links to WhatsApp with the general message and records no click (R3.9)", async ({ page, context }) => {
    await seedCatalog();
    const clicks: string[] = [];
    context.on("request", (request) => {
      if (request.url().includes("/api/whatsapp-clicks")) clicks.push(request.url());
    });
    // wa.me is never reached; the new tab gets an empty page.
    await context.route(/^https:\/\/wa\.me\//, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    await page.goto("/");

    const link = askBlock(page).getByRole("link", { name: "Tanya pengelola" });
    const expected = whatsappGeneralUrl(E2E_SITE.whatsappNumber, KOST_NAME) as string;
    expect(expected).toBe(
      `https://wa.me/${E2E_SITE.whatsappNumber}?text=${encodeURIComponent(`Halo, saya ingin bertanya tentang kamar di ${KOST_NAME}.`)}`,
    );
    expect(expected).not.toContain("%0A");
    expect(new URL(expected).searchParams.get("text") ?? "").not.toContain("/kamar/");
    expect(new URL(expected).searchParams.get("text") ?? "").not.toContain(SERVERS[0].publicBaseUrl);
    await expect(link).toHaveAttribute("href", expected);
    await expect(link).toHaveAttribute("target", "_blank");
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(48);

    const opened = context.waitForEvent("page");
    await link.click();
    const chat = await opened;
    await chat.waitForLoadState();
    expect(chat.url()).toBe(expected);
    await page.waitForTimeout(500);
    expect(clicks).toEqual([]);
  });

  // public-figma-v4 R4.1, R4.2 (replaces "keeps Chat on phone and Chat
  // pengelola without anchor nav on desktop", responsive-public R1.1).
  test("phone header has the chatbot icon button only; desktop header has the anchor nav and Tanya pengelola (public-figma-v4 R4.1, R4.2)", async ({
    page,
  }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    const chatbotIcon = header.getByTestId("header-chatbot-icon");
    await expect(chatbotIcon).toBeVisible();
    await expect(chatbotIcon).toHaveAttribute("aria-label", "Tanya chatbot");
    const iconBox = await chatbotIcon.boundingBox();
    expect(iconBox?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(iconBox?.width ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    const managerLink = header.getByTestId("header-whatsapp-link");
    await expect(managerLink).toBeHidden();
    await expect(header.getByRole("navigation")).toBeHidden();

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(chatbotIcon).toBeHidden();
    const nav = header.getByRole("navigation", { name: "Navigasi utama" });
    await expect(nav).toBeVisible();
    const links = nav.getByRole("link");
    await expect(links).toHaveText(["Beranda", "Kamar", "Lokasi", "Biaya & aturan"]);
    expect(await links.evaluateAll((all) => all.map((a) => a.getAttribute("href")))).toEqual([
      "/",
      "#kamar",
      "#lokasi",
      "/biaya-dan-aturan",
    ]);
    for (const link of await links.all()) {
      expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
    await expect(managerLink).toBeVisible();
    await expect(managerLink).toHaveText("Tanya pengelola");
    await expect(managerLink).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    expect((await managerLink.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
  });

  test("shows the note instead of the link on a server without a number (R3.6, R3.9)", async ({ page }) => {
    await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/`);
    await expect(askBlock(page).getByTestId("whatsapp-missing")).toHaveText(NUMBER_MISSING_TEXT);
    await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
    // public-figma-v4 R4.4 (replaces the header fallback link to
    // #tanya-pengelola): without a number the header has no "Tanya
    // pengelola" button at any width; the bottom bar keeps the note.
    await expectFitsPhoneWidth(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Tanya pengelola" })).toHaveCount(0);
    await expect(header.getByTestId("header-whatsapp-link")).toHaveCount(0);
    await expect(header.getByTestId("header-whatsapp-fallback")).toHaveCount(0);
  });

  test("keeps the address and Tanya pengelola when the catalogue is empty or fails (R1.7, R5.1)", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("catalog-empty")).toBeVisible();
    await expect(page.getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await expect(askBlock(page).getByRole("link", { name: "Tanya pengelola" })).toBeVisible();

    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/`);
    await expect(page.getByTestId("catalog-failed")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await expect(askBlock(page).getByRole("link", { name: "Tanya pengelola" })).toBeVisible();
    await expect(page.getByTestId("share-catalog")).toBeVisible();
  });

  test("shows a QR Code of PUBLIC_BASE_URL/ on both servers of one build (R4.5, CP3)", async ({ page }) => {
    for (const { port, publicBaseUrl } of SERVERS) {
      await page.goto(`${serverUrl(port)}/`);
      const url = `${publicBaseUrl}/?dari=tautan`;
      const image = page.getByTestId("share-catalog").getByRole("img", { name: `QR Code untuk ${url}` });
      await expect(image).toBeVisible();
      const src = (await image.getAttribute("src")) ?? "";
      expect(src.startsWith("data:image/svg+xml;base64,")).toBe(true);
      expect(Buffer.from(src.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8")).toBe(expectedQrSvg(url));
      await expect(page.getByTestId("share-catalog").getByLabel("Tautan katalog")).toHaveValue(url);
    }
    // One sentence in the card: the caption of the QR Code (C19; task 9a).
    const share = page.getByTestId("share-catalog");
    await expect(share.locator("figcaption")).toHaveText("Pindai untuk membuka halaman ini");
    await expect(share).not.toContainText("Pindai QR Code atau salin tautan");
    await expect(share.locator("p:not([data-testid])")).toHaveCount(0);
  });

  test("copies the catalogue link with ?dari=tautan (never forwarding an incoming ?dari=), and selects it when copying fails (R4.2, R4.9, BI9)", async ({
    page,
    context,
    baseURL,
  }) => {
    const url = `${SERVERS[0].publicBaseUrl}/?dari=tautan`;
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
    await page.goto("/?dari=poster");
    const share = page.getByTestId("share-catalog");
    const button = share.getByRole("button", { name: "Salin tautan" });
    expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await button.click();
    await expect(share.getByTestId("copy-result")).toHaveText("Tautan tersalin.");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);

    // A clipboard that refuses.
    const refusing = await context.newPage();
    await refusing.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("refused for the test")) },
      });
    });
    await refusing.goto("/");
    const refusedShare = refusing.getByTestId("share-catalog");
    await refusedShare.getByRole("button", { name: "Salin tautan" }).click();
    await expect(refusedShare.getByTestId("copy-result")).toHaveText(
      "Tautan belum tersalin. Salin teks di kolom ini secara manual.",
    );
    const field = refusedShare.getByLabel("Tautan katalog");
    await expect(field).toBeFocused();
    expect(await field.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([
      0,
      url.length,
    ]);
    await expectFitsPhoneWidth(refusing);
  });

  test("ends with the footnote and fits the phone width", async ({ page }) => {
    await seedCatalog();
    await page.goto("/");
    await cards(page);
    await expect(page.getByText("Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.")).toBeVisible();
    await expectFitsPhoneWidth(page);
  });
});

// public-catalog task 12: the three public screens (the catalogue, a room
// page, and the not-found page) at 360 px and 1280 px, their touch targets,
// and what they load (R6.4, R7.1, R7.2, R7.9; project-foundation 18.10).
const PUBLIC_SCREENS = [
  { name: "catalogue", path: "/", ready: (page: Page) => cards(page) },
  {
    name: "room page",
    path: "/kamar/E2E-K-A1",
    ready: (page: Page) => expect(page.getByTestId("whatsapp-bar")).toBeVisible(),
  },
  {
    name: "not-found page",
    path: "/kamar/ZZ-404",
    ready: (page: Page) => expect(page.getByRole("heading", { name: "Kamar atau halaman tidak ditemukan." })).toBeVisible(),
  },
] as const;

async function pageWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

test.describe("the public screens at 360 px and 1280 px (public-catalog task 12)", () => {
  test.beforeEach(async () => {
    await seedCatalog();
  });

  for (const screen of PUBLIC_SCREENS) {
    test(`${screen.name}: no sideways scrolling at 360 px and 1280 px (R7.1, R7.2)`, async ({ page }) => {
      await page.goto(screen.path);
      await screen.ready(page);
      expect(await pageWidth(page)).toBeLessThanOrEqual(360);
      await page.setViewportSize({ width: 1280, height: 800 });
      await screen.ready(page);
      expect(await pageWidth(page)).toBeLessThanOrEqual(1280);
      // Responsive public layout allows up to 1200 px on desktop (/ and
      // /kamar/{code}), while not-found stays <= 480 px (spec responsive-public).
      const maxWidth = screen.name === "not-found page" ? 480 : 1200;
      expect((await page.locator("main").boundingBox())?.width ?? 0).toBeLessThanOrEqual(maxWidth);
    });

    test(`${screen.name}: every link and button is at least 44 px high (R7.9)`, async ({ page }) => {
      await page.goto(screen.path);
      await screen.ready(page);
      await expectTouchTargets(page);
    });

    test(`${screen.name}: loads nothing from another host (R6.4)`, async ({ page, baseURL }) => {
      const origin = new URL(baseURL as string).origin;
      const foreign: string[] = [];
      page.on("request", (request) => {
        const url = request.url();
        if (!url.startsWith("data:") && new URL(url).origin !== origin) foreign.push(url);
      });
      await page.goto(screen.path);
      await screen.ready(page);
      await page.waitForLoadState("networkidle");
      // Every script and frame of the page is our own; no third-party
      // content before the map is tapped.
      const outside = await page.evaluate((own) => {
        const sources = [
          ...Array.from(document.querySelectorAll("script[src]"), (element) => element.getAttribute("src") ?? ""),
          ...Array.from(document.querySelectorAll("iframe"), (element) => element.getAttribute("src") ?? ""),
          ...Array.from(document.querySelectorAll("img[src]"), (element) => element.getAttribute("src") ?? ""),
          ...Array.from(document.querySelectorAll('link[rel="stylesheet"]'), (element) => element.getAttribute("href") ?? ""),
        ];
        return sources.filter((source) => !source.startsWith("data:") && new URL(source, own).origin !== own);
      }, origin);
      expect(outside).toEqual([]);
      expect(foreign).toEqual([]);
    });
  }

  test("main buttons are 48 to 52 px high (R7.9)", async ({ page, context }) => {
    await context.route(/^https:\/\/wa\.me\//, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
    await page.goto("/");
    await cards(page);
    const ask = askBlock(page).getByRole("link", { name: "Tanya pengelola" });
    await page.goto("/kamar/E2E-K-A1");
    const whatsapp = page.getByTestId("whatsapp-button");
    for (const [name, control, url] of [
      ["Tanya pengelola", ask, "/"],
      ["Tanya lewat WhatsApp", whatsapp, "/kamar/E2E-K-A1"],
    ] as const) {
      await page.goto(url);
      await expect(control, name).toBeVisible();
      const height = (await control.boundingBox())?.height ?? 0;
      expect(height, name).toBeGreaterThanOrEqual(48);
      expect(height, name).toBeLessThanOrEqual(52);
    }
  });
});
