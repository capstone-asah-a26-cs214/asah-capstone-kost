import { mkdirSync } from "node:fs";
import { createServer, type Server } from "node:http";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { ML_STANDIN_PORT, SERVER_ENV, serverUrl } from "./env";
import { clearFirestore, seedPhotoFromFile, seedRoom } from "./helpers";
import { expectTouchTargets } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec responsive-public Task 4 (R1 to R5): verifies public pages / and
// /kamar/CONTOH-01 across 5 viewports (360x800, 768x1024, 1024x768, 1280x800,
// 1920x1080) and saves 10 review screenshots to docs/testing/responsive-public/
// using strictly simulated data (CONTOH-01 + data/simulated/foto-contoh.jpg).

const VIEWPORTS = [
  { name: "360x800", width: 360, height: 800, expectedCols: 1, maxMainCatalog: 480, maxMainDetail: 480, stickyBottomBar: true },
  { name: "768x1024", width: 768, height: 1024, expectedCols: 2, maxMainCatalog: 960, maxMainDetail: 768, stickyBottomBar: true },
  { name: "1024x768", width: 1024, height: 768, expectedCols: 3, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
  { name: "1280x800", width: 1280, height: 800, expectedCols: 3, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
  { name: "1920x1080", width: 1920, height: 1080, expectedCols: 3, maxMainCatalog: 1200, maxMainDetail: 1200, stickyBottomBar: false },
] as const;

const SCREENSHOT_DIR = path.resolve(process.cwd(), "..", "docs", "testing", "responsive-public");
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
  expect(boxes.length).toBeGreaterThanOrEqual(3);
  const firstRowY = boxes[0].y;
  return boxes.filter((b) => Math.abs(b.y - firstRowY) < 8).length;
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

test.describe("responsive public pages across 5 viewports (spec responsive-public)", () => {
  for (const vp of VIEWPORTS) {
    test(`catalogue / and /kamar/CONTOH-01 match layout rules and capture screenshots at ${vp.name}`, async ({
      page,
    }) => {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 1. Catalogue /
      const catRes = await page.goto("/");
      expect(catRes?.status()).toBe(200);
      await expect(page.getByTestId("room-card")).toHaveCount(4);
      await expect(page.getByTestId("room-card").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      // No horizontal overflow and container stays within max width.
      const catScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(catScrollWidth, `catalog scrollWidth at ${vp.name}`).toBeLessThanOrEqual(vp.width);
      const catMainBox = await page.locator("main").boundingBox();
      expect(catMainBox?.width ?? 0).toBeLessThanOrEqual(vp.maxMainCatalog + 1);

      // Card column count matches breakpoint (1 / 2 / 3).
      expect(await countFirstRowColumns(page), `card columns at ${vp.name}`).toBe(vp.expectedCols);

      // Card photo has sizes, fixed ratio, and is never upscaled beyond uploaded thumb naturalWidth.
      const cardImg = page.locator('[data-testid="room-card"][data-code="CONTOH-01"] img');
      await expect(cardImg).toHaveAttribute("sizes", /\(min-width: 1024px\)/);
      await expect.poll(() => cardImg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      const cardPhotoMetrics = await cardImg.evaluate((img: HTMLImageElement) => {
        const rect = img.getBoundingClientRect();
        return { renderedWidth: rect.width, renderedHeight: rect.height, naturalWidth: img.naturalWidth };
      });
      expect(cardPhotoMetrics.renderedWidth).toBeLessThanOrEqual(cardPhotoMetrics.naturalWidth + 1);
      if (vp.width < 768) {
        expect(Math.round(cardPhotoMetrics.renderedHeight)).toBe(190);
      } else {
        expect(cardPhotoMetrics.renderedWidth / cardPhotoMetrics.renderedHeight).toBeCloseTo(4 / 3, 1);
      }

      // Filter form sits on one horizontal row at >= 768 px.
      if (vp.width >= 768) {
        const filterBoxes = await page.getByTestId("room-filter-form").evaluate((form) => {
          const ac = form.querySelector("#filter-ac")!.getBoundingClientRect();
          const rumah = form.querySelector("#filter-rumah")!.getBoundingClientRect();
          const apply = form.querySelector('button[type="submit"]')!.getBoundingClientRect();
          return { acBottom: ac.bottom, rumahBottom: rumah.bottom, applyBottom: apply.bottom };
        });
        expect(Math.abs(filterBoxes.acBottom - filterBoxes.rumahBottom)).toBeLessThan(8);
        expect(Math.abs(filterBoxes.acBottom - filterBoxes.applyBottom)).toBeLessThan(8);

        // Location/map sits side-by-side with AskManager/ShareCatalog.
        const locBox = await page.getByTestId("site-location").boundingBox();
        const askBox = await page.locator("#tanya-pengelola").boundingBox();
        expect((locBox?.x ?? 0) + (locBox?.width ?? 0)).toBeLessThanOrEqual((askBox?.x ?? 0) + 2);
      }

      // Map placeholder has proportional height >= 240 px.
      const mapBox = await page.getByTestId("map-placeholder").boundingBox();
      expect(Math.round(mapBox?.height ?? 0)).toBeGreaterThanOrEqual(240);

      // Touch targets >= 44 px and widget visible (ML_BASE_URL configured on SERVERS[0]).
      await expectTouchTargets(page);
      await expect(page.getByTestId("chat-widget")).toBeVisible();

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `katalog-${vp.name}.png`),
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

      // Exactly 1 wa.me link in DOM across all viewports (R3.4).
      await expect(page.locator('a[href*="wa.me"]')).toHaveCount(1);

      // Gallery photo has sizes and is never upscaled beyond naturalWidth.
      const galleryImg = page.getByTestId("gallery-photo").first().locator("img");
      await expect(galleryImg).toHaveAttribute("sizes", /\(min-width: 1024px\)/);
      await expect.poll(() => galleryImg.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
      const galleryMetrics = await galleryImg.evaluate((img: HTMLImageElement) => {
        const rect = img.getBoundingClientRect();
        return { renderedWidth: rect.width, renderedHeight: rect.height, naturalWidth: img.naturalWidth };
      });
      expect(galleryMetrics.renderedWidth).toBeLessThanOrEqual(galleryMetrics.naturalWidth + 1);
      if (vp.width < 768) {
        expect(Math.round(galleryMetrics.renderedHeight)).toBe(290);
      } else {
        expect(galleryMetrics.renderedWidth / galleryMetrics.renderedHeight).toBeCloseTo(4 / 3, 1);
      }

      // Sticky bottom WhatsApp bar ONLY < 1024 px; sticky right panel ONLY >= 1024 px.
      const barPos = await page.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).position);
      const panelPos = await page.getByTestId("room-summary-panel").evaluate((el) => ({
        display: getComputedStyle(el).display,
        position: getComputedStyle(el).position,
      }));
      if (vp.stickyBottomBar) {
        expect(barPos).toBe("sticky");
        expect(panelPos.display).toBe("contents");
      } else {
        expect(barPos).toBe("static");
        expect(panelPos.position).toBe("sticky");
        const galleryBox = await page.getByTestId("gallery").boundingBox();
        const panelBox = await page.getByTestId("room-summary-panel").boundingBox();
        expect(panelBox?.x ?? 0).toBeGreaterThanOrEqual((galleryBox?.x ?? 0) + (galleryBox?.width ?? 0) - 1);

        // Scrolling down keeps the right panel pinned near the top of the viewport.
        await page.evaluate(() => window.scrollTo(0, 400));
        await page.waitForTimeout(100);
        const scrolledPanelTop = await page.getByTestId("room-summary-panel").evaluate((el) => el.getBoundingClientRect().top);
        expect(scrolledPanelTop).toBeGreaterThanOrEqual(0);
        expect(scrolledPanelTop).toBeLessThanOrEqual(48);
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      await expectTouchTargets(page);
      await expect(page.getByTestId("chat-widget")).toBeVisible();

      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `contoh-01-${vp.name}.png`),
        fullPage: true,
      });
    });
  }

  test("filter, opt-in map, chat widget, keyboard focus, and hidden widget without ML_BASE_URL work at desktop 1280x800 (R2, R4, R5)", async ({
    page,
  }) => {
    await startMlStandIn();
    await page.setViewportSize({ width: 1280, height: 800 });

    // Abort OpenStreetMap so test is strictly offline.
    await page.route(/^https?:\/\/([a-z0-9-]+\.)*openstreetmap\.org\//, (route) => route.abort());

    await page.goto("/");
    await expect(page.getByTestId("room-card")).toHaveCount(4);
    await expect(page.getByTestId("room-card").first()).toBeVisible();

    // Keyboard focus-visible indicator renders 2 px accent outline on desktop.
    await page.keyboard.press("Tab");
    const focusStyle = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { tag: el.tagName, outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth };
    });
    expect(focusStyle?.tag).toBe("A");
    expect(focusStyle?.outlineStyle).toBe("solid");
    expect(focusStyle?.outlineWidth).toBe("2px");

    // Filter GET works on desktop.
    await page.locator("#filter-ac").selectOption("ya");
    await page.locator('input[name="tersedia"]').check();
    await page.getByRole("button", { name: "Terapkan" }).click();
    await expect(page).toHaveURL(/ac=ya/);
    await expect(page).toHaveURL(/tersedia=1/);
    await expect(page.getByTestId("room-card")).toHaveCount(1);
    await expect(page.locator('[data-testid="room-card"][data-code="CONTOH-01"]')).toBeVisible();

    // Map opens with matching proportional height (no shift).
    const beforeHeight = Math.round((await page.getByTestId("map-placeholder").boundingBox())?.height ?? 0);
    expect(beforeHeight).toBeGreaterThanOrEqual(240);
    await page.getByRole("button", { name: "Tampilkan peta" }).click();
    const iframe = page.getByTestId("site-location").locator("iframe");
    await expect(iframe).toBeVisible();
    const afterHeight = Math.round((await iframe.boundingBox())?.height ?? 0);
    expect(Math.abs(afterHeight - beforeHeight)).toBeLessThanOrEqual(2);

    // Chat widget opens and answers on desktop.
    await page.getByTestId("chat-widget-toggle").click();
    await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
    await page.getByTestId("chat-input").fill("Lokasi kost di mana?");
    await page.getByTestId("chat-submit").click();
    await expect(page.getByTestId("chat-message-assistant")).toContainText("katalog");

    // Without ML_BASE_URL, widget stays completely hidden on desktop too (R4.4).
    noMlServer ??= await startStandalone({
      port: NO_ML_PORT,
      publicBaseUrl: "https://kost-tanpa-ml-resp.example.test",
      env: { ...SERVER_ENV, ML_BASE_URL: "" },
    });
    await page.goto(`${serverUrl(NO_ML_PORT)}/`);
    await expect(page.getByTestId("chat-widget")).toHaveCount(0);
    await page.goto(`${serverUrl(NO_ML_PORT)}/kamar/CONTOH-01`);
    await expect(page.getByTestId("chat-widget")).toHaveCount(0);
  });
});
