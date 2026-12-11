import { expect, test, type Locator, type Page } from "@playwright/test";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { clearFirestore, db, seedRoom } from "./helpers";

// public-figma-v4 Task 19 (R2.2, R2.3, R16.1, R16.4, R16.5; design.md 5):
// at most one filled button, blue or yellow, is visible on any one screen of
// /, /kamar/{code}, and /biaya-dan-aturan at 5 sizes, and in the open chat
// panel, which counts as one screen. Replaces the "one accent button per
// screen" tests of public-refresh.spec.ts, which only counted yellow.
// Made-up rooms E2E-F-..., synthetic prices, and FAQ entries marked "(uji)".

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
const FILLS = [rgb("#2563EB"), rgb(PUBLIC_THEME_OVERRIDES.accent)];

const SIZES = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

async function seedFaq(topic: string, question: string): Promise<void> {
  await db()
    .collection("faqEntries")
    .doc()
    .set({
      topic,
      question,
      answer: `Jawaban ${question}`,
      status: "verified",
      active: true,
      sourceNote: "Uji E2E",
      updatedAt: new Date(),
    });
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-F-01", { status: "available", monthlyPrice: 234567, hasAc: true, houseLocation: "front" });
  await seedRoom("E2E-F-02", { status: "available", monthlyPrice: 345678, hasAc: false, houseLocation: "back" });
  await seedRoom("E2E-F-03", { status: "occupied", monthlyPrice: 456789, houseLocation: "back" });
  await seedRoom("E2E-F-04", { status: "unconfirmed", houseLocation: "front" });
  await db().doc("siteSettings/kostProfile").set({
    gender: "campur",
    electricityIncluded: "termasuk",
    sharedFacilities: [],
    nearestCampus: null,
    distNearestCampusKm: null,
    officialDataFrom: "2026-12-01",
    updatedAt: new Date(),
  });
  for (const [topic, question] of [
    ["jaminan", "Ada uang jaminan? (uji)"],
    ["jam_malam", "Ada jam malam? (uji)"],
    ["listrik", "Listrik bagaimana? (uji)"],
    ["keamanan", "Bagaimana keamanannya? (uji)"],
    ["survei", "Boleh survei dulu? (uji)"],
    ["lainnya", "Pertanyaan lain (uji)"],
  ]) {
    await seedFaq(topic, question);
  }
});

// Labels of the visible links and buttons with a blue or yellow fill that lie
// inside the window, or inside `root` when given.
async function filledInView(page: Page, root?: Locator): Promise<string[]> {
  const scope = root ?? page.locator("body");
  return scope.evaluate((base, fills) => {
    const found: string[] = [];
    for (const el of Array.from(base.querySelectorAll<HTMLElement>("a, button"))) {
      const style = getComputedStyle(el);
      if (!fills.includes(style.backgroundColor) || style.visibility === "hidden" || style.display === "none") continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.bottom <= 0 || box.top >= window.innerHeight || box.right <= 0 || box.left >= window.innerWidth) continue;
      found.push((el.innerText || el.getAttribute("aria-label") || el.tagName).trim());
    }
    return found;
  }, FILLS);
}

// Scrolls one window height at a time and returns the worst screen.
async function worstScreen(page: Page): Promise<{ at: number; labels: string[] }> {
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const viewportHeight = page.viewportSize()?.height ?? 800;
  let worst = { at: 0, labels: [] as string[] };
  for (let y = 0; ; y += viewportHeight) {
    const top = Math.min(y, Math.max(0, scrollHeight - viewportHeight));
    await page.evaluate((to) => window.scrollTo(0, to), top);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    const labels = await filledInView(page);
    if (labels.length > worst.labels.length) worst = { at: top, labels };
    if (top + viewportHeight >= scrollHeight) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return worst;
}

const PAGES = [
  { path: "/", ready: (page: Page) => page.getByTestId("site-location") },
  { path: "/kamar/E2E-F-01", ready: (page: Page) => page.getByTestId("whatsapp-button").first() },
  { path: "/biaya-dan-aturan", ready: (page: Page) => page.locator("#tanya-pengelola") },
] as const;

test.describe("one filled button per screen (public-figma-v4 Task 19, R2.2)", () => {
  for (const size of SIZES) {
    for (const target of PAGES) {
      test(`${target.path} at ${size.width}x${size.height}`, async ({ page }) => {
        await page.setViewportSize(size);
        const response = await page.goto(target.path);
        expect(response?.status()).toBe(200);
        await expect(target.ready(page)).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const worst = await worstScreen(page);
        expect(worst.labels.length, `filled buttons at y=${worst.at}: ${worst.labels.join(" | ")}`).toBeLessThanOrEqual(1);
      });
    }

    test(`the open chat panel on / at ${size.width}x${size.height} counts as one screen, empty and with text`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      await page.getByTestId("chat-widget-toggle").click();
      const panel = page.getByTestId("chat-widget-panel");
      await expect(panel).toBeVisible();
      expect(await filledInView(page, panel)).toEqual([]);
      await panel.getByTestId("chat-input").fill("Ada kamar kosong? (uji)");
      await expect.poll(() => filledInView(page, panel)).toHaveLength(1);
      // A fallback answer brings the prominent WhatsApp button, outlined.
      await panel.getByTestId("chat-submit").click();
      await expect(panel.getByTestId("chat-message-assistant")).toBeVisible();
      // The send button turns soft again once the input is cleared.
      await expect.poll(() => filledInView(page, panel)).toEqual([]);
    });
  }

  test("with reduced motion nothing keeps moving after scrolling the pages and opening the chat panel", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const size of [SIZES[0], SIZES[3]]) {
      await page.setViewportSize(size);
      for (const target of PAGES) {
        await page.goto(target.path);
        await expect(target.ready(page)).toBeVisible();
        await worstScreen(page);
        const running = await page.evaluate(() =>
          document
            .getAnimations()
            .filter((animation) => animation.playState === "running")
            .map((animation) => (animation as CSSAnimation).animationName ?? animation.constructor.name),
        );
        expect(running, `${target.path} at ${size.width}`).toEqual([]);
      }
      await page.goto("/");
      await page.getByTestId("chat-widget-toggle").click();
      await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.getAnimations().filter((animation) => animation.playState === "running").length))
        .toBe(0);
    }
  });
});
