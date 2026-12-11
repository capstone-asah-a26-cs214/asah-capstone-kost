import { mkdirSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { ML_STANDIN_PORT, SERVER_ENV, serverUrl } from "./env";
import { clearFirestore, seedPhotoFromFile, seedRoom } from "./helpers";
import { expectTouchTargets } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec responsive-public revision (R1 to R5; model-service-chatbot R4):
// - Verifies / and /kamar/CONTOH-01 across 5 viewports (360x800, 768x1024,
//   1024x768, 1280x800, 1920x1080): card columns (1/2/2/3/3), 272 px desktop
//   sidebar, sticky right panel on desktop room page, sticky bottom WA bar
//   strictly < 1024 px, zero horizontal scroll, photo sizes & ratio, touch
//   targets >= 44 px, and non-overlapping floating launcher above WA bar on
//   360 and 768.
// - Verifies mobile <details> filter opens and submits without JS.
// - Verifies floating chatbot: absent without ML_BASE_URL and without JS;
//   present with stand-in kost-ml; fullscreen at 360 and floating 380x<=560 at
//   >= 768; Escape closes & returns focus to launcher; focus trapped inside;
//   privacy notice visible; all secondary triggers open the same panel.
// - Takes 13 screenshots (10 pages + 3 open chat panels at 360, 768, 1280)
//   using strictly simulated data. They are written to
//   docs/testing/responsive-public/ only when UPDATE_SCREENSHOTS=1, otherwise
//   to the test's own output folder, so a normal run leaves the repo
//   unchanged (catalog-reach R10.1).

const VIEWPORTS = [
  { name: "360x800", width: 360, height: 800, expectedCols: 1, maxMainCatalog: 480, maxMainDetail: 480, stickyBottomBar: true },
  { name: "768x1024", width: 768, height: 1024, expectedCols: 2, maxMainCatalog: 960, maxMainDetail: 768, stickyBottomBar: true },
  { name: "1024x768", width: 1024, height: 768, expectedCols: 1, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
  { name: "1280x800", width: 1280, height: 800, expectedCols: 1, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
  { name: "1920x1080", width: 1920, height: 1080, expectedCols: 1, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
] as const;

const SCREENSHOT_DIR = path.resolve(process.cwd(), "..", "docs", "testing", "responsive-public");
const UPDATE_SCREENSHOTS = process.env.UPDATE_SCREENSHOTS === "1";

// catalog-reach R10.1: the evidence folder in docs/testing is rewritten only on
// request; any other run keeps its screenshots in the test output folder.
function screenshotPath(name: string): string {
  if (!UPDATE_SCREENSHOTS) return test.info().outputPath(name);
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  return path.join(SCREENSHOT_DIR, name);
}
const SAMPLE_PHOTO_PATH = path.resolve(process.cwd(), "..", "data", "simulated", "foto-contoh.jpg");
const NO_ML_PORT = 3111;
const STATUS_TIME = Timestamp.fromDate(new Date("2026-12-01T03:00:00.000Z"));

let noMlServer: StandaloneProcess | undefined;
let standIn: Server | null = null;

async function seedResponsiveCatalog(): Promise<void> {
  const photo1 = await seedPhotoFromFile("CONTOH-01", "contoh-foto-1", SAMPLE_PHOTO_PATH, "Foto contoh simulasi");
  const photo2 = await seedPhotoFromFile("CONTOH-01", "contoh-foto-2", SAMPLE_PHOTO_PATH, "Foto contoh simulasi 2");
  const photo3 = await seedPhotoFromFile("CONTOH-02", "contoh-foto-3", SAMPLE_PHOTO_PATH, "Foto contoh simulasi");
  const photo4 = await seedPhotoFromFile("CONTOH-03", "contoh-foto-4", SAMPLE_PHOTO_PATH, "Foto contoh simulasi");

  await seedRoom("CONTOH-01", {
    name: "Kamar contoh depan",
    roomType: "Contoh Standar",
    monthlyPrice: 750000,
    houseLocation: "front",
    hasAc: true,
    facilities: ["bed", "wardrobe", "desk", "chair", "private_bathroom", "wifi"],
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
    photos: [photo1, photo2],
  });
  await seedRoom("CONTOH-02", {
    name: "Kamar contoh belakang",
    roomType: "Contoh Hemat",
    monthlyPrice: 700000,
    houseLocation: "back",
    hasAc: false,
    facilities: ["bed", "wardrobe", "fan", "wifi"],
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
    photos: [photo3],
  });
  await seedRoom("CONTOH-03", {
    name: "Kamar contoh atas",
    roomType: "Contoh Besar",
    monthlyPrice: 900000,
    houseLocation: "front",
    hasAc: true,
    facilities: ["bed", "wardrobe", "desk", "chair", "wifi"],
    status: "unconfirmed",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
    photos: [photo4],
  });
  await seedRoom("CONTOH-04", {
    roomType: "Contoh Ekonomis",
    monthlyPrice: 680000,
    houseLocation: "back",
    hasAc: false,
    facilities: ["bed", "wardrobe"],
    status: "occupied",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
    photos: [],
  });
}

// Made-up pills of the stand-in kost-ml (simulated data only).
const CHAT_STANDIN_SUGGESTIONS = ["Kamar mana yang tersedia?", "Berapa harga kamar non-AC?", "Kamar mana yang ada lemari?", "Boleh membawa hewan peliharaan?"];

async function startMlStandIn(): Promise<void> {
  standIn = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
        return;
      }
      // Contract 0.11 (chatbot-conversation R6): the first pills of the widget.
      if (req.url === "/chat/suggestions") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ suggestions: CHAT_STANDIN_SUGGESTIONS }));
        return;
      }
      if (req.url === "/chat") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            reply: "Halo kak, untuk informasi kamar terbaru silakan lihat katalog atau hubungi pengelola.",
            reply_type: "answer",
            fallback_reason: null,
            intent: "location_and_contact",
            confidence: 0.9,
            is_confident: true,
            room_codes: [],
            generated_by: "generative",
            model: "gemini-e2e-standin",
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    standIn!.once("error", reject);
    standIn!.listen(ML_STANDIN_PORT, "127.0.0.1", () => resolve());
  });
}

async function stopMlStandIn(): Promise<void> {
  if (!standIn) return;
  const closing = standIn;
  standIn = null;
  closing.closeAllConnections();
  await new Promise<void>((resolve) => closing.close(() => resolve()));
}

async function countFirstRowColumns(page: Page): Promise<number> {
  const boxes = await page.getByTestId("room-card").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width };
    }),
  );
  // public-figma-v4 Task 7 (Q4): the unfiltered list holds the 2 available
  // rooms of this catalogue (was 4 rooms, at least 3 checked).
  expect(boxes.length).toBeGreaterThanOrEqual(2);
  const firstRowY = boxes[0].y;
  return boxes.filter((b) => Math.abs(b.y - firstRowY) < 8).length;
}

// public-figma-v4 Task 7 (design.md 6.2 [asumsi] (a)) replaced the
// public-redesign R6.3 check "one bar above the house routes, as wide as the
// list, no taller than two rows of controls": the "Cari kamar" card lies on
// the bottom edge of the banner, inset from its sides, above the list.
async function expectFilterBarAboveList(page: Page): Promise<void> {
  const filterBox = await page.getByTestId("room-filter-form").boundingBox();
  const heroBox = await page.getByTestId("hero-sign").boundingBox();
  const listBox = await page.getByTestId("room-list").boundingBox();
  expect(filterBox && heroBox && listBox).toBeTruthy();
  if (!filterBox || !heroBox || !listBox) return;
  expect(filterBox.y + filterBox.height).toBeLessThanOrEqual(listBox.y);
  expect(filterBox.y).toBeLessThan(heroBox.y + heroBox.height);
  expect(filterBox.y + filterBox.height).toBeGreaterThan(heroBox.y + heroBox.height);
  expect(filterBox.x).toBeGreaterThan(heroBox.x);
  expect(filterBox.x + filterBox.width).toBeLessThan(heroBox.x + heroBox.width);
}

// public-figma-v4 Task 9 (design.md 6.2 Lokasi [asumsi] (d)) replaced the
// band of public-redesign R6.4 ("Lokasi" 3fr left of "Bagikan katalog" 2fr):
// this catalogue has no FAQ entries, so "Lokasi" spans the content width
// under everything above it, and "Bagikan katalog" spans it under "Lokasi".
async function expectBand(page: Page, above: { y: number; height: number } | null): Promise<void> {
  const loc = await page.getByTestId("site-location").boundingBox();
  const share = await page.getByTestId("share-catalog").boundingBox();
  const hero = await page.getByTestId("hero-sign").boundingBox();
  expect(loc && share && above && hero).toBeTruthy();
  if (!loc || !share || !above || !hero) return;
  expect(loc.y).toBeGreaterThanOrEqual(above.y + above.height);
  expect(share.y).toBeGreaterThanOrEqual(loc.y + loc.height);
  for (const box of [loc, share]) {
    expect(Math.abs(box.x - hero.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(box.width - hero.width)).toBeLessThanOrEqual(2);
  }
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedResponsiveCatalog();
});

test.afterEach(async () => {
  await stopMlStandIn();
});

test.afterAll(async () => {
  await noMlServer?.stop();
  noMlServer = undefined;
});

test.describe("responsive public pages across 5 viewports (spec responsive-public revision)", () => {
  for (const vp of VIEWPORTS) {
    test(`catalogue / and /kamar/CONTOH-01 match layout rules and capture screenshots at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Catalogue /
      const catRes = await page.goto("/");
      expect(catRes?.status()).toBe(200);
      // public-figma-v4 Task 7 (Q4): the cards are the 2 available rooms; the
      // status grid holds all 4 (was 4 cards).
      await expect(page.getByTestId("room-card")).toHaveCount(2);
      await expect(page.getByTestId("status-tile")).toHaveCount(4);
      await expect(page.getByTestId("room-card").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      // Real-data count pill reflects seeded rooms (2 available). public-figma-v4
      // Task 5 removed the AC and house facts of the opening (replaced lines:
      // hero-chip-ac "Ada kamar ber-AC", hero-chip-houses "Rumah depan & belakang").
      await expect(page.getByTestId("hero-chip-available")).toHaveText(/^2 kamar tersedia/);
      await expect(page.getByTestId("hero-chip-ac")).toHaveCount(0);
      await expect(page.getByTestId("hero-chip-houses")).toHaveCount(0);

      // Zero horizontal overflow and container max width.
      const catScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(catScrollWidth, `catalog scrollWidth at ${vp.name}`).toBeLessThanOrEqual(vp.width);
      const catMainBox = await page.locator("main").boundingBox();
      expect(catMainBox?.width ?? 0).toBeLessThanOrEqual(vp.maxMainCatalog + 1);

      // public-figma-v4 Task 7 (R8.1, design.md 6.2 [asumsi] (d)): one column
      // on a phone, two from 768 px, one column of horizontal cards from 1024
      // px (was one column of house routes at every width).
      expect(await countFirstRowColumns(page), `card columns at ${vp.name}`).toBe(vp.expectedCols);

      // Card photo has the v4 sizes, the plain photo ground while loading
      // (R8.7; was the placeholder pattern), a fixed box, and never upscales
      // beyond thumb naturalWidth.
      const cardImg = page.locator('[data-testid="room-card"][data-code="CONTOH-01"] img');
      await expect(cardImg).toHaveAttribute("sizes", "(min-width: 1024px) 340px, (min-width: 768px) 45vw, 100vw");
      const cardImgBg = await cardImg.evaluate((img) => [getComputedStyle(img).backgroundImage, getComputedStyle(img).backgroundColor]);
      expect(cardImgBg).toEqual(["none", "rgb(214, 226, 245)"]);
      await expect.poll(() => cardImg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      const cardPhotoMetrics = await cardImg.evaluate((img: HTMLImageElement) => {
        const rect = img.getBoundingClientRect();
        return { renderedWidth: rect.width, renderedHeight: rect.height, naturalWidth: img.naturalWidth };
      });
      expect(cardPhotoMetrics.renderedWidth).toBeLessThanOrEqual(cardPhotoMetrics.naturalWidth + 1);
      // 180 px high below 1024 px, 340 x 260 from 1024 px (was 96 px, then 4:3).
      if (vp.width < 1024) {
        expect(Math.round(cardPhotoMetrics.renderedHeight)).toBe(180);
      } else {
        expect([Math.round(cardPhotoMetrics.renderedWidth), Math.round(cardPhotoMetrics.renderedHeight)]).toEqual([340, 260]);
      }

      // Breakpoint-specific catalog structure.
      if (vp.width < 768) {
        // Mobile: sticky header; the "Cari kamar" toggle is open by default
        // while no filter is active (public-figma-v4 R7.8, FV4; replaces
        // "collapsed by default").
        const headerPos = await page.locator("header").evaluate((el) => getComputedStyle(el).position);
        expect(headerPos).toBe("sticky");
        await expect(page.getByTestId("mobile-filter-toggle")).toBeVisible();
        await expect(page.getByTestId("room-filter-form")).toBeVisible();
        // public-redesign R6.5: list, most asked, ask, Lokasi, share, footer,
        // one under the other; public-figma-v4 Task 7 adds the status grid
        // after the list, and Task 10 removes the ask block (FV12) and adds
        // the bottom bar, fixed at the foot of the window.
        await expect(page.locator("#tanya-pengelola")).toHaveCount(0);
        const bar = await page.getByTestId("home-bottom-bar").boundingBox();
        expect(Math.round((bar?.y ?? 0) + (bar?.height ?? 0))).toBe(vp.height);
        const order = await Promise.all(
          [
            page.getByTestId("room-list"),
            page.getByTestId("status-grid"),
            page.getByTestId("most-asked"),
            page.getByTestId("site-location"),
            page.getByTestId("share-catalog"),
            page.getByTestId("catalog-footer"),
          ].map((part) => part.boundingBox()),
        );
        for (let at = 1; at < order.length; at++) {
          expect(order[at]?.y ?? 0, `part ${at} under part ${at - 1}`).toBeGreaterThanOrEqual(
            (order[at - 1]?.y ?? 0) + (order[at - 1]?.height ?? 0),
          );
        }
      } else if (vp.width < 1024) {
        // Tablet (design.md 6.3): filter bar above the routes; public-figma-v4
        // Task 10 replaced "most asked and ask side by side under the list":
        // the ask block is gone (FV12), most asked spans the content width,
        // and there is no bottom bar from 768 px; then Lokasi and share.
        await expect(page.getByTestId("room-filter-form")).toBeVisible();
        await expectFilterBarAboveList(page);
        await expect(page.locator("#tanya-pengelola")).toHaveCount(0);
        await expect(page.getByTestId("home-bottom-bar")).toBeHidden();
        const listBox = await page.getByTestId("room-list").boundingBox();
        const mostBox = await page.getByTestId("most-asked").boundingBox();
        const heroBox = await page.getByTestId("hero-sign").boundingBox();
        expect(mostBox && listBox && heroBox).toBeTruthy();
        if (mostBox && listBox && heroBox) {
          expect(mostBox.y).toBeGreaterThanOrEqual(listBox.y + listBox.height);
          expect(Math.abs(mostBox.width - heroBox.width)).toBeLessThanOrEqual(2);
        }
        await expectBand(page, mostBox);
      } else {
        // Desktop (design.md 6.4): the header carries the anchor navigation
        // of public-figma-v4 R4.2 (replaces "header has no anchor nav"); the filter is a
        // horizontal bar above the routes (R6.3); the opening spans the whole
        // width with its facts on the right (7:5); the list (8/12) and the
        // sticky side column (4/12); then the Lokasi / share band.
        await expect(page.locator("header nav").getByRole("link")).toHaveText(["Beranda", "Kamar", "Lokasi", "Biaya & aturan"]);
        await expectFilterBarAboveList(page);

        // public-figma-v4 Task 5 (Q1): both available rooms of this catalogue
        // are simulated and no kost profile is set, so the banner has no
        // "Mulai dari" card and no electricity card, and its right side is not
        // rendered (replaces the check that the facts sit right of the title;
        // that placement is tested with real rooms in public-refresh.spec.ts).
        await expect(page.getByTestId("hero-starting-price")).toHaveCount(0);
        await expect(page.getByTestId("hero-facts")).toHaveCount(0);
        // public-figma-v4 Task 7 (design.md 6.2 [asumsi] (b)) replaced the
        // sticky side column: with 2 available rooms the card list spans
        // the width; the status grid takes the left 8/12; "Paling banyak
        // ditanyakan" (8/12) and "Ada pertanyaan?" (4/12) sat side by side
        // under it; public-figma-v4 Task 10 removed the ask block (FV12), so
        // most asked spans the content width. Nothing is sticky.
        const heroBox = await page.getByTestId("hero-sign").boundingBox();
        const mainBox = await page.locator("main").boundingBox();
        const listBox = await page.getByTestId("room-list").boundingBox();
        const gridBox = await page.getByTestId("status-grid").boundingBox();
        const mostBox = await page.getByTestId("catalog-most-asked").boundingBox();
        expect(heroBox && mainBox && listBox && gridBox && mostBox).toBeTruthy();
        if (heroBox && mainBox && listBox && gridBox && mostBox) {
          // The banner fills the content width of main (max 1200 px less 2 x 32 px).
          expect(Math.abs(heroBox.width - (mainBox.width - 64))).toBeLessThanOrEqual(2);
          expect(Math.abs(listBox.width - heroBox.width)).toBeLessThanOrEqual(2);
          expect(gridBox.y).toBeGreaterThanOrEqual(listBox.y + listBox.height);
          expect(mostBox.y).toBeGreaterThanOrEqual(gridBox.y + gridBox.height);
          expect(Math.abs(mostBox.width - heroBox.width)).toBeLessThanOrEqual(2);
        }
        await expect(page.getByTestId("catalog-aside")).toHaveCount(0);
        await expect(page.getByTestId("catalog-ask")).toHaveCount(0);
        await expect(page.locator("#tanya-pengelola")).toHaveCount(0);
        await expect(page.getByTestId("home-bottom-bar")).toBeHidden();
        const sticky = await page.evaluate(
          () => Array.from(document.querySelectorAll("main *")).filter((el) => getComputedStyle(el).position === "sticky").length,
        );
        expect(sticky).toBe(0);
        await expect(page.getByTestId("catalog-most-asked").getByTestId("most-asked")).toBeVisible();

        await expectBand(page, mostBox);
        const mapBox = await page.getByTestId("map-placeholder").boundingBox();
        // 16:7, but never under the 240 px minimum of the map box (RP6).
        const mapHeight = Math.max(240, (mapBox?.width ?? 0) * (7 / 16));
        expect(Math.abs((mapBox?.height ?? 0) - mapHeight)).toBeLessThanOrEqual(2);
        const mapsLinkBox = await page
          .getByTestId("site-location")
          .getByRole("link", { name: "Buka di Google Maps" })
          .boundingBox();
        expect((mapsLinkBox?.y ?? 0) - ((mapBox?.y ?? 0) + (mapBox?.height ?? 0))).toBeLessThanOrEqual(16);
      }
      // The footer spans the whole window at every size (R6.7).
      const footerBox = await page.getByTestId("catalog-footer").boundingBox();
      expect(Math.round(footerBox?.x ?? -1)).toBe(0);
      expect(Math.abs((footerBox?.width ?? 0) - vp.width)).toBeLessThanOrEqual(16);

      // Floating launcher visible (ML_BASE_URL set on SERVERS[0]) & touch targets >= 44 px.
      const launcher = page.getByRole("button", { name: "Buka chatbot" });
      await expect(launcher).toBeVisible();
      if (vp.width >= 1024) {
        await expect(launcher).toContainText("Tanya chatbot");
      }
      await expectTouchTargets(page);

      // The evidence screenshot shows every eagerly loaded card photo, not
      // only the first one checked above (found in public-refresh task 12).
      await expect
        .poll(() =>
          page.evaluate(() =>
            Array.from(document.querySelectorAll<HTMLImageElement>('[data-testid="room-card"] img[loading="eager"]')).every(
              (img) => img.complete && img.naturalWidth > 0,
            ),
          ),
        )
        .toBe(true);

      await page.screenshot({
        path: screenshotPath(`katalog-${vp.name}.png`),
        fullPage: true,
      });

      // 2. Room detail /kamar/CONTOH-01
      const detailRes = await page.goto("/kamar/CONTOH-01");
      expect(detailRes?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const detailScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(detailScrollWidth, `detail scrollWidth at ${vp.name}`).toBeLessThanOrEqual(vp.width);
      const detailMainBox = await page.locator("main").boundingBox();
      expect(detailMainBox?.width ?? 0).toBeLessThanOrEqual(vp.maxMainDetail + 1);

      // Strictly 1 room wa.me link inside <main> and 3 info tiles (incl. Kamar mandi = Dalam).
      await expect(page.locator('main a[href*="wa.me"]')).toHaveCount(1);
      await expect(page.locator("dl dd")).toHaveText(["Rumah depan", "AC", "Dalam"]);

      // Gallery photo has sizes, placeholder pattern background while loading,
      // expected aspect/height, and never upscales past naturalWidth.
      const galleryImg = page.getByTestId("gallery-photo").first().locator("img");
      await expect(galleryImg).toHaveAttribute("sizes", /\(min-width: 1024px\)/);
      const galleryImgBg = await galleryImg.evaluate((img) => getComputedStyle(img).backgroundImage);
      expect(galleryImgBg).toContain("repeating-linear-gradient");
      await expect.poll(() => galleryImg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      const galleryMetrics = await galleryImg.evaluate((img: HTMLImageElement) => {
        const rect = img.getBoundingClientRect();
        return { renderedWidth: rect.width, renderedHeight: rect.height, naturalWidth: img.naturalWidth };
      });
      expect(galleryMetrics.renderedWidth).toBeLessThanOrEqual(galleryMetrics.naturalWidth + 1);
      if (vp.width < 768) {
        // public-figma-v4 Task 11 (design.md 6.5 [asumsi Task 11] (f)): 320 px.
        expect(Math.round(galleryMetrics.renderedHeight)).toBe(320);
        // Dots sit on the photo, bottom centre (3 December 2026).
        await expect(page.getByTestId("gallery-dots")).toBeVisible();
        const dotsBox = await page.getByTestId("gallery-dots").boundingBox();
        const photoBox = await galleryImg.boundingBox();
        expect(dotsBox!.y).toBeGreaterThan(photoBox!.y);
        expect(dotsBox!.y + dotsBox!.height).toBeLessThanOrEqual(photoBox!.y + photoBox!.height);
        await expect(page.getByTestId("photo-counter").first()).toBeVisible();
      } else if (vp.width < 1024) {
        expect(galleryMetrics.renderedWidth / galleryMetrics.renderedHeight).toBeCloseTo(16 / 10, 1);
        await expect(page.getByTestId("gallery-thumbs")).toBeVisible();
      } else {
        expect(galleryMetrics.renderedWidth / galleryMetrics.renderedHeight).toBeCloseTo(4 / 3, 1);
        await expect(page.getByTestId("room-breadcrumb")).toContainText("Semua kamar");
        await expect(page.getByTestId("room-breadcrumb")).toContainText("CONTOH-01");
        await expect(page.getByTestId("gallery-prev")).toBeVisible();
        await expect(page.getByTestId("gallery-next")).toBeVisible();
        // Dots are phone-only; the counter stays on Desktop (3 December 2026).
        await expect(page.getByTestId("gallery-dots")).toBeHidden();
        await expect(page.getByTestId("photo-counter").first()).toBeVisible();
      }

      // Sticky bottom WhatsApp bar ONLY < 1024 px; sticky right panel ONLY >= 1024 px.
      const barPos = await page.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).position);
      const railPos = await page.getByTestId("room-sticky-rail").evaluate((el) => ({
        display: getComputedStyle(el).display,
        position: getComputedStyle(el).position,
      }));
      const detailLauncher = page.getByRole("button", { name: "Buka chatbot" });

      if (vp.stickyBottomBar) {
        expect(barPos).toBe("sticky");
        expect(railPos.display).toBe("contents");
        // public-figma-v4 Task 11 (R14.1, R14.4, R14.6) replaced "the navy
        // board comes before the gallery, the bar is navy, and the launcher
        // does not overlap the bar": the gallery comes first, the bar is
        // white, and the launcher is not rendered; the chatbot button sits in
        // the bar, beside the WhatsApp button, without overlapping it.
        const sheetTop = (await page.getByTestId("room-sheet").boundingBox())?.y ?? 0;
        const galleryTop = (await page.getByTestId("gallery").boundingBox())?.y ?? 0;
        expect(galleryTop).toBeLessThan(sheetTop);
        expect(await page.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
          "rgb(255, 255, 255)",
        );
        await expect(detailLauncher).toHaveCount(0);
        const chatbotBox = await page.getByTestId("room-chatbot-button-compact").boundingBox();
        const bBox = await page.getByTestId("whatsapp-bar").boundingBox();
        const waBtnBox = await page.getByTestId("whatsapp-button").boundingBox();
        expect(chatbotBox && waBtnBox && !boxesOverlap(chatbotBox, waBtnBox), `chatbot overlaps WA button at ${vp.name}`).toBe(
          true,
        );
        expect(chatbotBox?.y ?? 0).toBeGreaterThanOrEqual((bBox?.y ?? 0) - 1);
      } else {
        await expect(detailLauncher).toBeVisible();
        expect(barPos).toBe("static");
        expect(railPos.position).toBe("sticky");
        const galleryBox = await page.getByTestId("gallery").boundingBox();
        const panelBox = await page.getByTestId("room-summary-panel").boundingBox();
        expect(panelBox?.x ?? 0).toBeGreaterThanOrEqual((galleryBox?.x ?? 0) + (galleryBox?.width ?? 0) - 1);
        // public-figma-v4 Task 11 (R17.3) replaced "the sticky board on the
        // right is navy" (public-redesign R7.4): it is a white card.
        expect(await page.getByTestId("room-summary-panel").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
          "rgb(255, 255, 255)",
        );

        // ShareRoom link input spans full card width underneath QR on desktop (D2).
        const shareCardBox = await page.getByTestId("share-room").boundingBox();
        const shareInputBox = await page.getByTestId("share-room").locator("input").boundingBox();
        expect(shareInputBox?.width ?? 0).toBeGreaterThanOrEqual((shareCardBox?.width ?? 0) - 40);

        // Room Lokasi Google Maps link stays tight under address at the top (D3).
        const addrBox = await page.getByTestId("site-address").boundingBox();
        const roomMapsBox = await page
          .getByTestId("site-location")
          .getByRole("link", { name: "Buka di Google Maps" })
          .boundingBox();
        expect((roomMapsBox?.y ?? 0) - ((addrBox?.y ?? 0) + (addrBox?.height ?? 0))).toBeLessThanOrEqual(24);

        // Scrolling down keeps the sticky right rail pinned near top of viewport.
        await page.evaluate(() => window.scrollTo(0, 220));
        await page.waitForTimeout(100);
        const scrolledTop = await page.getByTestId("room-sticky-rail").evaluate((el) => el.getBoundingClientRect().top);
        expect(scrolledTop).toBeGreaterThanOrEqual(0);
        expect(scrolledTop).toBeLessThanOrEqual(48);
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      await expectTouchTargets(page);

      await page.screenshot({
        path: screenshotPath(`contoh-01-${vp.name}.png`),
        fullPage: true,
      });
    });
  }

  // public-redesign R7.7 (owner, 10 December 2026, after Task 11): the chat
  // launcher never covers a gallery control. The gallery is lowest on screen
  // at scroll 0 and only moves up as the page scrolls, so the check runs at
  // scroll 0 and then every 40 px until the gallery has left the screen. The
  // thumbnail row is checked as its whole box, so a room with 8 photos is
  // covered too, not only the 2 photos of CONTOH-01.
  for (const vp of VIEWPORTS.filter((item) => item.width <= 1024)) {
    test(`the chat launcher covers no gallery control on /kamar/CONTOH-01 at ${vp.name} (R7.7)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const res = await page.goto("/kamar/CONTOH-01");
      expect(res?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      const launcher = page.getByTestId("chat-widget-toggle");
      if (vp.stickyBottomBar) {
        // public-figma-v4 Task 11 (R14.6) replaced "the launcher rises above
        // the bar": below 1024 px the room page has no launcher (the chatbot
        // button sits in the bar), so it can cover no gallery control.
        await expect(page.getByTestId("chat-widget")).toBeAttached();
        await expect(launcher).toHaveCount(0);
        await expect(page.getByTestId("room-chatbot-button-compact")).toBeVisible();
        return;
      }
      await expect(launcher).toBeVisible();

      const result = await page.evaluate(async () => {
        const CONTROLS = [
          "gallery-prev",
          "gallery-next",
          "gallery-dots",
          "gallery-dot",
          "photo-counter",
          "gallery-thumbs",
          "gallery-thumb",
        ];
        const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const toggle = document.querySelector<HTMLElement>('[data-testid="chat-widget-toggle"]');
        const gallery = document.querySelector<HTMLElement>('[data-testid="gallery"]');
        if (!toggle || !gallery) return { checked: 0, controls: [] as string[], overlaps: ["launcher or gallery missing"] };
        const galleryEnd = window.scrollY + gallery.parentElement!.parentElement!.getBoundingClientRect().bottom;
        const overlaps: string[] = [];
        const seen = new Set<string>();
        let checked = 0;
        for (let y = 0; y <= galleryEnd; y += 40) {
          window.scrollTo(0, y);
          await nextFrame();
          const l = toggle.getBoundingClientRect();
          for (const id of CONTROLS) {
            document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`).forEach((el, index) => {
              const r = el.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) return;
              seen.add(id);
              if (r.bottom <= 0 || r.top >= window.innerHeight) return;
              const hit = !(r.right <= l.left || l.right <= r.left || r.bottom <= l.top || l.bottom <= r.top);
              if (hit) overlaps.push(`${id}[${index}] at scroll ${window.scrollY}`);
            });
          }
          checked += 1;
        }
        window.scrollTo(0, 0);
        return { checked, controls: [...seen].sort(), overlaps };
      });

      expect(result.checked, `scroll positions checked at ${vp.name}`).toBeGreaterThan(0);
      // The controls of each size are on screen, so the check is not empty.
      const expected =
        vp.width < 768
          ? ["gallery-dot", "gallery-dots", "photo-counter"]
          : ["gallery-next", "gallery-prev", "gallery-thumb", "gallery-thumbs", "photo-counter"];
      expect(result.controls, `controls found at ${vp.name}`).toEqual(expected);
      expect(result.overlaps, `gallery controls under the launcher at ${vp.name}`).toEqual([]);
    });
  }

  // public-redesign R13.8 (owner, 10 December 2026, after Task 12): on Desktop
  // the right column holds only the board, so the launcher covers no fact tile
  // and no control of the two-column area at any scroll position.
  for (const vp of VIEWPORTS.filter((item) => item.width === 1024 || item.width === 1280)) {
    test(`the chat launcher covers no fact tile or control of the room grid at ${vp.name} at any scroll position (R13.8)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const res = await page.goto("/kamar/CONTOH-01");
      expect(res?.status()).toBe(200);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByTestId("chat-widget-toggle")).toBeVisible();

      const result = await page.evaluate(async () => {
        const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const toggle = document.querySelector<HTMLElement>('[data-testid="chat-widget-toggle"]');
        const article = document.querySelector<HTMLElement>("main article");
        if (!toggle || !article) return { checked: 0, items: 0, overlaps: ["launcher or article missing"] };
        const items = [
          ...article.querySelectorAll<HTMLElement>('[data-testid="room-facts"] > div'),
          ...article.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, iframe, [tabindex]:not([tabindex='-1'])"),
        ];
        const describe = (el: HTMLElement) =>
          el.dataset.testid ?? el.closest("[data-testid]")?.getAttribute("data-testid") ?? el.tagName.toLowerCase();
        const overlaps = new Set<string>();
        let checked = 0;
        const end = document.documentElement.scrollHeight - window.innerHeight;
        for (let y = 0; y <= end + 40; y += 40) {
          window.scrollTo(0, Math.min(y, end));
          await nextFrame();
          const l = toggle.getBoundingClientRect();
          for (const el of items) {
            const r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) continue;
            if (r.bottom <= 0 || r.top >= window.innerHeight) continue;
            const hit = !(r.right <= l.left || l.right <= r.left || r.bottom <= l.top || l.bottom <= r.top);
            if (hit) overlaps.add(`${describe(el)} "${(el.textContent ?? "").trim().slice(0, 24)}" at scroll ${window.scrollY}`);
          }
          checked += 1;
        }
        window.scrollTo(0, 0);
        return { checked, items: items.length, overlaps: [...overlaps] };
      });

      expect(result.checked, `scroll positions checked at ${vp.name}`).toBeGreaterThan(5);
      expect(result.items, `tiles and controls found at ${vp.name}`).toBeGreaterThan(8);
      expect(result.overlaps, `room grid items under the launcher at ${vp.name}`).toEqual([]);
    });
  }

  // public-redesign R13.1 (owner, 10 December 2026; Task 12 found that a click
  // sent before the chat widget listens is lost, logs 1801-1803). The widget
  // sits in the last Suspense boundary of the page, whose server segment is
  // empty (the widget renders nothing on the server); the browser shows and
  // hydrates it when the inline `$RC("B:n","S:n")` call runs. The test holds
  // that one call, so the widget is not mounted while each of the three
  // "Tanya chatbot" buttons is clicked three times right after load (the
  // instrumented listener proves it), then releases it: the panel opens once
  // with one warm-up. No timeout is raised and no retry is added.
  // React also shows a still-pending boundary at DOMContentLoaded, so a
  // parser-blocking script at the end of <body> keeps the document loading
  // until the test lets it go (the Next.js chunks are async and still run).
  async function holdChatBoundary(page: Page, pagePath: string): Promise<{ release: () => Promise<void> }> {
    let releaseParser: () => void = () => undefined;
    const parserHeld = new Promise<void>((resolve) => {
      releaseParser = resolve;
    });
    await page.route("**/__e2e-hold-parser.js", async (route) => {
      await parserHeld;
      await route.fulfill({ contentType: "text/javascript", body: "" });
    });
    await page.route(
      (url) => url.pathname === pagePath,
      async (route) => {
        if (route.request().resourceType() !== "document") return route.continue();
        const response = await route.fetch();
        const original = await response.text();
        // The chat widget's boundary follows the page footer (/) or <main>
        // (room page) and renders nothing on the server, so its segment is
        // empty. (The room page has one more empty boundary after the public
        // wrapper: the streamed metadata of Next.js.)
        const chat = original.match(/<\/(?:footer|main)><!--\$\?--><template id="(B:\d+)"><\/template>/)?.[1];
        const call = chat ? original.match(new RegExp(`\\$RC\\("${chat}","(S:\\d+)"\\)`)) : null;
        if (!chat || !call || !original.includes(`<div hidden id="${call[1]}"></div>`)) {
          throw new Error(`no empty last boundary for the chat widget on ${pagePath}`);
        }
        const body = original
          .replace(call[0], `window.__releaseChat=function(){$RC("${chat}","${call[1]}")}`)
          .replace("</body>", '<script src="/__e2e-hold-parser.js"></script></body>');
        await route.fulfill({ response, body });
      },
    );
    return {
      release: async () => {
        await page.evaluate(() => (window as unknown as { __releaseChat: () => void }).__releaseChat());
        releaseParser();
      },
    };
  }

  for (const trigger of [
    { name: "header button on / at 1280x800", path: "/", testId: "header-chatbot-button", width: 1280, height: 800 },
    // public-figma-v4 Task 10 (FV12): the ask block and its chatbot button
    // are gone; the phone entry point is the header icon (public-figma-v4 R4.1).
    { name: "header icon on / at 360x800", path: "/", testId: "header-chatbot-icon", width: 360, height: 800 },
  ] as const) {
    test(`a chatbot click before the widget is ready opens the panel once: ${trigger.name} (R13.1)`, async ({ page }) => {
      await startMlStandIn();
      await page.setViewportSize({ width: trigger.width, height: trigger.height });
      let warmups = 0;
      page.on("request", (request) => {
        if (request.url().endsWith("/api/chat/warmup")) warmups += 1;
      });
      await page.addInitScript(() => {
        const state = { listening: false };
        (window as unknown as { __chatListener: typeof state }).__chatListener = state;
        const add = EventTarget.prototype.addEventListener;
        EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, ...rest: unknown[]) {
          if (this === window && type === "kost:open-chatbot") state.listening = true;
          return (add as (...args: unknown[]) => void).call(this, type, ...rest);
        } as typeof EventTarget.prototype.addEventListener;
        const remove = EventTarget.prototype.removeEventListener;
        EventTarget.prototype.removeEventListener = function (this: EventTarget, type: string, ...rest: unknown[]) {
          if (this === window && type === "kost:open-chatbot") state.listening = false;
          return (remove as (...args: unknown[]) => void).call(this, type, ...rest);
        } as typeof EventTarget.prototype.removeEventListener;
      });
      const hold = await holdChatBoundary(page, trigger.path);
      const listening = () =>
        page.evaluate(() => (window as unknown as { __chatListener: { listening: boolean } }).__chatListener.listening);

      const res = await page.goto(trigger.path, { waitUntil: "commit" });
      expect(res?.status()).toBe(200);
      const button = page.getByTestId(trigger.testId);
      await expect(button).toBeVisible();
      const panel = page.getByTestId("chat-widget-panel");
      // The widget is not mounted yet: no launcher, no listener.
      await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
      expect(await listening()).toBe(false);
      for (let i = 0; i < 3; i += 1) await button.click();
      expect(await listening()).toBe(false);
      await expect(panel).toHaveCount(0);
      expect(warmups).toBe(0);

      // The widget arrives: the queued request opens the panel once.
      await hold.release();
      await expect(panel).toBeVisible();
      expect(await listening()).toBe(true);
      await expect(page.getByTestId("chat-suggestion")).toHaveText(CHAT_STANDIN_SUGGESTIONS);
      expect(warmups, "one warm-up for one open").toBe(1);
      await expect(page.getByTestId("chat-widget-toggle")).toHaveAttribute("aria-expanded", "true");

      // Closed, it stays closed: no second queued open.
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
      await expect(panel).toHaveCount(0);
      expect(warmups).toBe(1);

      // After the widget is ready a click opens the panel straight away.
      await page.getByTestId(trigger.testId).click();
      await expect(panel).toBeVisible();
    });
  }

  // R13.1 on the room page: the widget is rendered inside the same boundary
  // as "Tanya chatbot soal kamar ini", so both mount in one commit and there
  // is no window to hold. The button is clicked three times the moment React
  // puts it in the page; the panel opens once with one warm-up.
  test("the room page chatbot button clicked three times the moment it appears opens the panel once (R13.1)", async ({ page }) => {
    await startMlStandIn();
    await page.setViewportSize({ width: 1280, height: 800 });
    let warmups = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/api/chat/warmup")) warmups += 1;
    });
    await page.addInitScript(() => {
      const state = { clicks: 0 };
      (window as unknown as { __roomClicks: typeof state }).__roomClicks = state;
      new MutationObserver((_records, observer) => {
        const button = document.querySelector<HTMLButtonElement>('[data-testid="room-chatbot-button"]');
        if (!button) return;
        observer.disconnect();
        for (let i = 0; i < 3; i += 1) {
          button.click();
          state.clicks += 1;
        }
      }).observe(document, { childList: true, subtree: true });
    });
    const res = await page.goto("/kamar/CONTOH-01");
    expect(res?.status()).toBe(200);
    const panel = page.getByTestId("chat-widget-panel");
    await expect(panel).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __roomClicks: { clicks: number } }).__roomClicks.clicks)).toBe(3);
    await expect(page.getByTestId("chat-suggestion")).toHaveText(CHAT_STANDIN_SUGGESTIONS);
    expect(warmups, "one warm-up for one open").toBe(1);
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
    await expect(panel).toHaveCount(0);
    expect(warmups).toBe(1);
  });

  // public-redesign R13.2: gallery buttons jump without smooth scroll under
  // prefers-reduced-motion, and scroll smoothly otherwise.
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    test(`gallery "next" scrolls with behavior ${reducedMotion === "reduce" ? "auto" : "smooth"} when reduced motion is ${reducedMotion} (R13.2)`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      await page.setViewportSize({ width: 768, height: 1024 });
      await page.addInitScript(() => {
        const calls: string[] = [];
        (window as unknown as { __scrollCalls: string[] }).__scrollCalls = calls;
        const original = Element.prototype.scrollTo;
        Element.prototype.scrollTo = function (this: Element, ...args: unknown[]) {
          const options = args[0];
          if (options && typeof options === "object") calls.push(String((options as ScrollToOptions).behavior));
          return (original as (...a: unknown[]) => void).apply(this, args);
        } as typeof Element.prototype.scrollTo;
      });
      await page.goto("/kamar/CONTOH-01");
      await page.getByTestId("gallery-next").click();
      const calls = () => page.evaluate(() => (window as unknown as { __scrollCalls: string[] }).__scrollCalls);
      await expect.poll(calls).toEqual([reducedMotion === "reduce" ? "auto" : "smooth"]);
      // The second photo is reached either way.
      await expect
        .poll(() => page.getByTestId("gallery").evaluate((el) => Math.round(el.scrollLeft / el.clientWidth)))
        .toBe(1);
    });
  }

  // public-redesign R13.6: the skip link is the first Tab stop, shows when
  // focused, and moves focus to <main id="isi-utama">.
  test("every public page starts with a visible-on-focus skip link to the main content (R13.6)", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    for (const pagePath of ["/", "/kamar/CONTOH-01", "/biaya-dan-aturan"]) {
      await page.goto(pagePath);
      const skip = page.getByTestId("skip-link");
      await expect(skip).toHaveText("Lewati ke isi utama");
      expect((await skip.boundingBox())?.width ?? 0, `hidden before focus on ${pagePath}`).toBeLessThanOrEqual(1);
      await page.keyboard.press("Tab");
      await expect(skip).toBeFocused();
      const box = await skip.boundingBox();
      expect(box?.height ?? 0, `skip link height on ${pagePath}`).toBeGreaterThanOrEqual(44);
      expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
      expect(await skip.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("underline");
      // It sits above the sticky header.
      const topAtCentre = await skip.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return hit === el || el.contains(hit);
      });
      expect(topAtCentre, `skip link on top on ${pagePath}`).toBe(true);
      await page.keyboard.press("Enter");
      await expect(page.locator("main#isi-utama")).toBeFocused();
    }
  });

  // public-redesign R13.4: Tab through each public page at 360x800 and
  // 768x1024; no focused element is under the sticky header (< 768 px) or the
  // sticky WhatsApp bar (< 1024 px), and none is hidden by the launcher (the
  // centre of the element, or of its label for a visually hidden input, is
  // the element itself).
  for (const size of [
    { width: 360, height: 800 },
    { width: 768, height: 1024 },
  ] as const) {
    test(`keyboard focus is never hidden by the sticky header, the WhatsApp bar, or the launcher at ${size.width}x${size.height} (R13.4)`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.route(/^https?:\/\/([a-z0-9-]+\.)*openstreetmap\.org\//, (route) => route.abort());
      for (const pagePath of ["/", "/kamar/CONTOH-01", "/biaya-dan-aturan"]) {
        await page.goto(pagePath);
        await page.evaluate(() => document.fonts.ready);
        // Tab only once the streamed content and the launcher are in place.
        const ready = {
          "/": page.getByTestId("room-card").first(),
          "/kamar/CONTOH-01": page.getByTestId("share-room"),
          "/biaya-dan-aturan": page.locator('[data-testid="faq-sign-board"], [data-testid="public-faq-empty"]').first(),
        }[pagePath];
        await expect(ready!).toBeVisible();
        // public-figma-v4 Task 11 (R14.6): below 1024 px the room page has no
        // launcher; the chatbot button sits in the bar.
        if (pagePath.startsWith("/kamar")) {
          await expect(page.getByTestId("chat-widget")).toBeAttached();
          await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
        } else {
          await expect(page.getByTestId("chat-widget-toggle")).toBeVisible();
        }
        // public-figma-v4 Task 10 (R15.13, R16.2): the home page has its own
        // sticky bar below 768 px; both bars carry data-sticky-bar.
        if (pagePath === "/" && size.width < 768) {
          const launcher = page.getByTestId("chat-widget-toggle");
          await expect(launcher).toBeVisible();
          await expect
            .poll(async () => {
              const l = await launcher.boundingBox();
              const b = await page.locator("[data-sticky-bar]").boundingBox();
              return l && b ? l.y + l.height <= b.y + 1 : false;
            })
            .toBe(true);
        }
        const problems: string[] = [];
        let stops = 0;
        const seen = new Set<string>();
        for (let press = 0; press < 200; press += 1) {
          await page.keyboard.press("Tab");
          const report = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return { done: true, key: "", problem: null as string | null };
            // Each element gets its own number, so two links with the same
            // text are two stops; the loop ends when focus comes back round.
            const tagged = el as HTMLElement & { __tabStop?: number };
            const order = (window as unknown as { __tabStops?: number }).__tabStops ?? 0;
            if (tagged.__tabStop === undefined) {
              tagged.__tabStop = order;
              (window as unknown as { __tabStops?: number }).__tabStops = order + 1;
            }
            const key = `${tagged.__tabStop}|${el.tagName}|${el.getAttribute("data-testid") ?? ""}|${(el.textContent ?? "").trim().slice(0, 30)}`;
            const header = document.querySelector("header");
            const bar = document.querySelector<HTMLElement>("[data-sticky-bar]");
            const widget = document.querySelector<HTMLElement>('[data-testid="chat-widget"]');
            const skip = document.querySelector<HTMLElement>('[data-testid="skip-link"]');
            const owners = [header, bar, widget, skip].filter(Boolean) as HTMLElement[];
            if (owners.some((owner) => owner === el || owner.contains(el))) return { done: false, key, problem: null };
            let box = el.getBoundingClientRect();
            let target: HTMLElement = el;
            if (box.width <= 2 || box.height <= 2) {
              const label = (el.closest("label") ??
                (el.id ? document.querySelector(`label[for="${el.id}"]`) : null)) as HTMLElement | null;
              if (label) {
                box = label.getBoundingClientRect();
                target = label;
              }
            }
            const name = `${key} at scroll ${Math.round(window.scrollY)}`;
            const covers = (cover: HTMLElement | null) => {
              if (!cover) return false;
              const position = getComputedStyle(cover).position;
              if (position !== "sticky" && position !== "fixed") return false;
              const c = cover.getBoundingClientRect();
              if (c.height === 0) return false;
              return !(box.right <= c.left || c.right <= box.left || box.bottom <= c.top || c.bottom <= box.top);
            };
            if (covers(header)) return { done: false, key, problem: `under the header: ${name}` };
            if (covers(bar)) return { done: false, key, problem: `under the sticky bar: ${name}` };
            const x = Math.min(Math.max(box.left + box.width / 2, 0), window.innerWidth - 1);
            const y = Math.min(Math.max(box.top + box.height / 2, 0), window.innerHeight - 1);
            const hit = document.elementFromPoint(x, y);
            const visible = hit !== null && (hit === target || target.contains(hit) || hit.contains(target) || el.contains(hit));
            if (!visible) {
              const by = hit?.closest("[data-testid]")?.getAttribute("data-testid") ?? hit?.tagName ?? "nothing";
              return { done: false, key, problem: `centre hidden by ${by}: ${name}` };
            }
            return { done: false, key, problem: null };
          });
          if (report.done) break;
          if (seen.has(report.key)) break;
          seen.add(report.key);
          stops += 1;
          if (report.problem) problems.push(report.problem);
        }
        test.info().annotations.push({ type: "tab stops", description: `${pagePath} at ${size.width}x${size.height}: ${stops}` });
        expect(stops, `Tab stops on ${pagePath}: ${[...seen].join(" ; ")}`).toBeGreaterThan(5);
        expect(problems, `hidden focus on ${pagePath} at ${size.width}x${size.height}`).toEqual([]);
      }
    });
  }

  // public-redesign R13.3, R13.5, R13.7: a reply is announced, the message
  // list keeps its scrolling, the composer has a name and no autocomplete,
  // and the small public details are set.
  test("the chat announces replies, contains its scrolling, and the small public details are set (R13.3, R13.5, R13.7)", async ({
    page,
    browser,
    baseURL,
  }) => {
    await startMlStandIn();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#FFFFFF");

    // Hover state of the brand link. The project emulates a touch phone, whose
    // (hover: none) turns hover styles off, so this uses a mouse context.
    const mouse = await browser.newContext({ baseURL, hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });
    try {
      const mousePage = await mouse.newPage();
      await mousePage.goto("/");
      const brandName = mousePage.getByTestId("header-brand-name");
      expect(await brandName.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
      await brandName.hover();
      await expect.poll(() => brandName.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("underline");
    } finally {
      await mouse.close();
    }

    // Touch action and tap highlight on public controls.
    const launcher = page.getByTestId("chat-widget-toggle");
    await expect(launcher).toBeVisible();
    expect(
      await launcher.evaluate((el) => {
        const style = getComputedStyle(el) as CSSStyleDeclaration & { webkitTapHighlightColor?: string };
        return [style.touchAction, style.webkitTapHighlightColor];
      }),
    ).toEqual(["manipulation", "rgba(18, 48, 87, 0.15)"]);

    await launcher.click();
    const region = page.getByTestId("chat-live-region");
    await expect(region).toHaveAttribute("aria-live", "polite");
    await expect(region).toHaveAttribute("aria-atomic", "true");
    await expect(region).toHaveText("");
    const input = page.getByTestId("chat-input");
    await expect(input).toHaveAttribute("name", "message");
    await expect(input).toHaveAttribute("autocomplete", "off");
    const scroller = page.getByTestId("chat-greeting").locator("xpath=..");
    expect(await scroller.evaluate((el) => getComputedStyle(el).overscrollBehaviorY)).toBe("contain");

    await page.getByTestId("chat-suggestion").filter({ hasText: "Kamar mana yang ada lemari?" }).click();
    await expect(page.getByTestId("chat-message-assistant")).toContainText("katalog");
    await expect(region).toHaveText(
      "Halo kak, untuk informasi kamar terbaru silakan lihat katalog atau hubungi pengelola.",
    );

    // The manager panel sets no theme colour (R11.4).
    await page.goto("/pengelola/masuk");
    await expect(page.locator('meta[name="theme-color"]')).toHaveCount(0);
  });

  test("mobile <details> filter opens and submits without JS, and no dead chatbot button renders without JS (R2.3, R4.1)", async ({
    browser,
    baseURL,
  }) => {
    const noJs = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 360, height: 800 },
    });
    try {
      const page = await noJs.newPage();
      const res = await page.goto(`${baseURL}/`);
      expect(res?.status()).toBe(200);
      // No dead chatbot launcher or secondary trigger buttons when JS is off.
      await expect(page.getByTestId("chat-widget")).toHaveCount(0);
      await expect(page.getByTestId("header-chatbot-button")).toHaveCount(0);
      await expect(page.getByTestId("header-chatbot-icon")).toHaveCount(0);

      // HTML contains the native <details> filter with its selects & submit
      // (public-figma-v4 Task 6: a native select replaces the radio inputs).
      await expect(page.getByTestId("mobile-filter-toggle")).toHaveCount(1);
      await expect(page.locator('details.filter-details form[method="get"]')).toHaveCount(1);
      await expect(page.locator('select[name="ac"] option[value="ya"]')).toHaveCount(1);

      // On /kamar/CONTOH-01 without JS: zero chatbot buttons too.
      await page.goto(`${baseURL}/kamar/CONTOH-01`);
      await expect(page.getByTestId("chat-widget")).toHaveCount(0);
      await expect(page.getByTestId("room-chatbot-button")).toHaveCount(0);
    } finally {
      await noJs.close();
    }
  });

  test("floating chatbot works across 360/768/1280 (fullscreen vs floating, Escape, focus trap, triggers, no-ML hidden) and saves 3 open-panel screenshots (R4)", async ({
    page,
  }) => {
    await startMlStandIn();
    await page.route(/^https?:\/\/([a-z0-9-]+\.)*openstreetmap\.org\//, (route) => route.abort());

    // 1. Capture open chat panel at 360x800 (fullscreen + body scroll lock), 768x1024 (floating), 1280x800 (floating).
    for (const chatVp of [
      { name: "360x800", width: 360, height: 800, fullscreen: true },
      { name: "768x1024", width: 768, height: 1024, fullscreen: false },
      { name: "1280x800", width: 1280, height: 800, fullscreen: false },
    ] as const) {
      await page.setViewportSize({ width: chatVp.width, height: chatVp.height });
      // Each viewport is a fresh open: drop the 30-second chat_warmup cookie.
      await page.context().clearCookies();
      await page.goto("/");
      await expect(page.getByTestId("room-card").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const launcher = page.getByTestId("chat-widget-toggle");
      await expect(launcher).toBeVisible();
      await expect(launcher).toHaveAttribute("aria-label", "Buka chatbot");
      await launcher.click();

      const panel = page.getByTestId("chat-widget-panel");
      await expect(panel).toBeVisible();
      await expect(launcher).toHaveAttribute("aria-label", "Tutup chatbot");
      await expect(page.getByTestId("chat-greeting")).toBeVisible();
      await expect(page.getByTestId("chat-suggestion")).toHaveText(CHAT_STANDIN_SUGGESTIONS);
      await expect(page.getByTestId("chat-privacy-notice")).toBeVisible();

      const panelBox = await panel.boundingBox();
      if (chatVp.fullscreen) {
        expect(Math.round(panelBox?.width ?? 0)).toBe(chatVp.width);
        expect(Math.round(panelBox?.height ?? 0)).toBe(chatVp.height);
        const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
        expect(bodyOverflow).toBe("hidden");
      } else {
        expect(Math.round(panelBox?.width ?? 0)).toBe(380);
        expect(Math.round(panelBox?.height ?? 0)).toBeLessThanOrEqual(Math.min(560, chatVp.height - 120) + 1);
      }

      // Capture freshly opened compact panel (greeting + 4 pills from the warm-up + 1-line privacy + × launcher).
      await page.screenshot({
        path: screenshotPath(`chat-open-${chatVp.name}.png`),
      });

      // Tapping a pill sends its text; the stand-in answer carries no pills,
      // so none remain afterwards (chatbot-conversation R4.6).
      // public-redesign R9.3: question pills are outlined buttons with 6 px
      // corners and at least 44 px tall.
      for (const pill of await page.getByTestId("chat-suggestion").all()) {
        const pillStyle = await pill.evaluate((el) => ({
          radius: getComputedStyle(el).borderTopLeftRadius,
          border: getComputedStyle(el).borderTopWidth,
          height: el.getBoundingClientRect().height,
        }));
        expect(pillStyle.radius).toBe("6px");
        expect(pillStyle.border).toBe("1px");
        expect(pillStyle.height).toBeGreaterThanOrEqual(44);
      }
      await page.getByTestId("chat-suggestion").filter({ hasText: "Kamar mana yang ada lemari?" }).click();
      await expect(page.getByTestId("chat-message-user")).toHaveText("Kamar mana yang ada lemari?");
      // public-figma-v4 Task 12 (R15.1) replaced "the visitor's bubble is
      // navy" (public-redesign R9.3): it is blue with white text; the
      // chatbot's stays white with a card line.
      const userBubble = page.getByTestId("chat-message-user").locator("div").first();
      expect(
        await userBubble.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]),
      ).toEqual(["rgb(37, 99, 235)", "rgb(255, 255, 255)"]);
      const botBubble = page.getByTestId("chat-message-assistant").locator("div").first();
      expect(await botBubble.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
      await expect(page.getByTestId("chat-message-assistant")).toContainText("katalog");
      await expect(page.getByTestId("chat-suggestion")).toHaveCount(0);

      // Focus trap keeps Tab inside panel while open.
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press("Tab");
        const inside = await page.evaluate(() => {
          const dlg = document.querySelector('[data-testid="chat-widget-panel"]');
          return Boolean(dlg && document.activeElement && dlg.contains(document.activeElement));
        });
        expect(inside, `focus escaped panel on Tab #${i + 1} at ${chatVp.name}`).toBe(true);
      }

      // Escape closes panel, restores focus to launcher, and reverts launcher label.
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(launcher).toHaveAttribute("aria-label", "Buka chatbot");
      await expect(launcher).toBeFocused();
    }

    // 2. Secondary triggers open the SAME panel:
    // Desktop header "Tanya chatbot"
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByTestId("header-chatbot-button").click();
    await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);

    // Mobile header icon "Tanya chatbot" (public-figma-v4 Task 10 removed the
    // "Ada pertanyaan?" card and its button, FV12)
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByTestId("header-chatbot-icon").click();
    await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
    await page.keyboard.press("Escape");

    // Room page "Tanya chatbot soal kamar ini" (Desktop)
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/kamar/CONTOH-01");
    await page.getByTestId("room-chatbot-button").click();
    await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
    await page.keyboard.press("Escape");

    // 3. Keyboard focus-visible indicator + desktop sidebar filter + opt-in map.
    await page.goto("/");
    await expect(page.getByTestId("room-card")).toHaveCount(2); // public-figma-v4 Task 7 (Q4): available cards only, was 4
    await page.keyboard.press("Tab");
    const focusStyle = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth };
    });
    expect(focusStyle?.tag).toBe("A");
    expect(focusStyle?.outlineStyle).toBe("solid");
    // public-redesign R2.4: the public focus line is 3 px (2 px in the panel).
    expect(focusStyle?.outlineWidth).toBe("3px");

    // public-figma-v4 Task 6: native selects and the "Cari kamar" button.
    const form = page.getByTestId("room-filter-form");
    await form.locator('select[name="ac"]').selectOption("ya");
    await form.locator('input[name="tersedia"]').check();
    await form.getByRole("button", { name: "Cari kamar" }).click();
    await expect(page).toHaveURL(/ac=ya/);
    await expect(page).toHaveURL(/tersedia=1/);
    await expect(page.getByTestId("room-card")).toHaveCount(1);
    await expect(page.locator('[data-testid="room-card"][data-code="CONTOH-01"]')).toBeVisible();

    // The Lokasi card streams in its own boundary; since public-refresh
    // revision 1 the room list can arrive before it, so wait for the card.
    await expect(page.getByTestId("map-placeholder")).toBeVisible();
    const beforeHeight = Math.round((await page.getByTestId("map-placeholder").boundingBox())?.height ?? 0);
    expect(beforeHeight).toBeGreaterThanOrEqual(240);
    await page.getByRole("button", { name: "Tampilkan peta" }).click();
    const iframe = page.getByTestId("site-location").locator("iframe");
    await expect(iframe).toBeVisible();
    const afterHeight = Math.round((await iframe.boundingBox())?.height ?? 0);
    expect(Math.abs(afterHeight - beforeHeight)).toBeLessThanOrEqual(2);

    // 4. Without ML_BASE_URL, launcher AND all secondary triggers stay absent (R4.1).
    noMlServer ??= await startStandalone({
      port: NO_ML_PORT,
      publicBaseUrl: "https://kost-tanpa-ml-resp.example.test",
      env: { ...SERVER_ENV, ML_BASE_URL: "" },
    });
    await page.goto(`${serverUrl(NO_ML_PORT)}/`);
    await expect(page.getByTestId("chat-widget")).toHaveCount(0);
    await expect(page.getByTestId("header-chatbot-button")).toHaveCount(0);
    await expect(page.getByTestId("header-chatbot-icon")).toHaveCount(0);
    await page.goto(`${serverUrl(NO_ML_PORT)}/kamar/CONTOH-01`);
    await expect(page.getByTestId("chat-widget")).toHaveCount(0);
    await expect(page.getByTestId("room-chatbot-button")).toHaveCount(0);
    // public-figma-v4 Task 11 (R14.5): the bar has no chatbot button either,
    // and keeps the one WhatsApp link, at 360 px too.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`${serverUrl(NO_ML_PORT)}/kamar/CONTOH-01`);
    await expect(page.getByTestId("room-chatbot-button-compact")).toHaveCount(0);
    await expect(page.getByTestId("whatsapp-bar").getByTestId("whatsapp-button")).toBeVisible();
    await expect(page.locator('main a[href*="wa.me"]')).toHaveCount(1);
  });
});
