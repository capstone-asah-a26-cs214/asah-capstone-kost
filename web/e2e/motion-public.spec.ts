import { expect, test } from "@playwright/test";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { expectNoMotion } from "./motion-helpers";

type EntryWindow = typeof window & { entrances: number; shifts: number[] };

test.beforeEach(async () => {
  await clearFirestore();
  const photos = await Promise.all(["pertama", "kedua"].map((id) => seedPhoto("UJI-A", id)));
  await seedRoom("UJI-A", { status: "available", photos, facilities: ["bed", "private_bathroom"] });
  for (const code of ["UJI-B", "UJI-C", "UJI-D"]) await seedRoom(code, { status: "available" });
  for (const topic of ["listrik", "jam_malam"]) {
    await db().collection("faqEntries").add({
      topic, question: `Pertanyaan simulasi ${topic}?`, answer: "Jawaban simulasi.",
      active: true, status: "verified", sourceNote: "Uji E2E", updatedAt: new Date(),
    });
  }
});

test.describe("fine pointer", () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });

  test("hover lifts the card and zooms its cover in place, press and release respond", async ({ page }) => {
    await page.goto("/");
    const card = page.locator('.room-card[data-code="UJI-A"]');
    const label = card.getByTestId("card-go");
    await label.hover();
    await expect(label).toHaveCSS("transform", "matrix(1, 0, 0, 1, 5, 0)");
    await expect(card).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, -5)");
    await expect(card.locator("img")).toHaveCSS("transform", "matrix(1.055, 0, 0, 1.055, 0, 0)");
    await expect(card.locator("img").locator("..")).toHaveCSS("overflow", "hidden");
    await page.mouse.down();
    try {
      await expect(label).toHaveCSS("transform", "matrix(0.96, 0, 0, 0.96, 0, 0)");
      await expect(card).toHaveCSS("transform", "matrix(0.98, 0, 0, 0.98, 0, 0)");
    } finally {
      await page.mouse.move(1, 1);
      await page.mouse.up();
    }
    await expect(label).toHaveCSS("transform", "none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await label.hover();
    await expect(card).toHaveCSS("transform", "none");
    await expect(card.locator("img")).toHaveCSS("transform", "none");
    await expect(label).toHaveCSS("transform", "none");
    await expectNoMotion(page);
  });
});

for (const width of [360, 768, 1024, 1280]) {
  test(`only enter once and do not shift the layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    const grid = page.getByTestId("status-grid");
    await expect(grid).toHaveAttribute("data-motion-section", "below");
    await expect(grid).toHaveCSS("opacity", "1");
    await page.evaluate(async () => {
      await document.fonts.ready;
      const state = window as EntryWindow;
      state.entrances = 0;
      state.shifts = [];
      document.addEventListener("animationstart", (event) => {
        if (event.animationName === "section-in" && event.target === document.querySelector('[data-testid="status-grid"]')) {
          state.entrances++;
        }
      });
      if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift")) throw Error("Layout shift API unavailable");
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) state.shifts.push((entry as PerformanceEntry & { value: number }).value);
      }).observe({ type: "layout-shift" });
    });
    const location = page.getByTestId("site-location");
    const layout = () => location.evaluate((node) => {
      if (!(node instanceof HTMLElement)) throw Error("Location section is missing");
      return [node.offsetTop, node.offsetHeight, document.documentElement.scrollWidth];
    });
    const before = await layout();
    for (let pass = 0; pass < 2; pass++) {
      await grid.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
      await expect(grid).toBeInViewport();
      await expect.poll(() => page.evaluate(() => (window as EntryWindow).entrances)).toBe(1);
      await grid.evaluate(async (node) => {
        await Promise.all(node.getAnimations().map((effect) => effect.finished));
      });
      expect(await layout()).toEqual(before);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect(grid).not.toBeInViewport();
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(grid).toHaveAttribute("data-motion-section", "seen");
    await expectNoMotion(page);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await grid.scrollIntoViewIfNeeded();
    await expect(grid).toHaveCSS("animation-name", "none");
    expect(await page.evaluate(() => (window as EntryWindow).entrances)).toBe(1);
    expect(await page.evaluate(() => (window as EntryWindow).shifts)).toEqual([]);
  });
}

for (const preference of ["no-preference", "reduce"] as const) {
  test(`search progress, error recovery and result heading with ${preference}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: preference });
    let release!: () => void;
    const response = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/api/parse-room-query", async (route) => {
      await response;
      await route.fulfill({ status: 503, json: {} });
    });
    await page.goto("/");
    const search = page.locator('form[aria-labelledby="catalog-query-title"]');
    const field = search.getByLabel("Kebutuhan kamar");
    await search.getByRole("button", { name: "AC, kamar mandi dalam" }).click();
    await expect(field).toBeFocused();
    try {
      await field.press("Enter");
      await expect(search).toHaveAttribute("aria-busy", "true");
      await expect(search.getByRole("status")).toHaveText("Memahami pencarian…");
      if (preference === "reduce") await expectNoMotion(page);
      else {
        const progress = search.getByRole("status");
        await expect(progress).toHaveCSS("animation-name", "feedback-in");
        expect(await progress.evaluate((el) => getComputedStyle(el, "::after").animationName)).toBe("progress-sweep");
      }
    } finally {
      release();
    }
    await expect(search.getByRole("alert")).toContainText("Gunakan saringan biasa.");
    await expect(search).toHaveAttribute("aria-busy", "false");
    expect(await search.locator('[role="status"]').evaluate((el) => getComputedStyle(el, "::after").animationName)).toBe("none");
    await expect(field).toBeEnabled();
    if (preference === "reduce") await expectNoMotion(page);
    else await expect(search.getByRole("alert")).toHaveCSS("animation-name", "feedback-in");

    const form = page.getByTestId("room-filter-form");
    if (await page.getByTestId("mobile-filter-toggle").isVisible()) {
      await page.getByTestId("mobile-filter-toggle").click();
    }
    await form.locator('select[name="ac"]').selectOption("ya");
    await form.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.searchParams.get("ac") === "ya");
    await expect(page.getByTestId("filter-result-count")).toBeVisible();
    const heading = page.locator("#all-rooms-title");
    await expect(heading).toHaveText("Hasil saringan");
    if (preference === "reduce") await expectNoMotion(page);
    else await expect(heading.locator("..")).toHaveCSS("animation-name", "feedback-in");
  });

  test(`card, photo controls and FAQ preserve focus and state with ${preference}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: preference });
    await page.goto("/");
    const details = page.getByTestId("home-faq").locator("details").first();
    const summary = details.locator("summary");
    await summary.press("Enter");
    await expect(summary).toBeFocused();
    await expect(details.locator("p")).toBeVisible();
    if (preference === "reduce") await expectNoMotion(page);
    else await expect(details.locator("p")).toHaveCSS("animation-name", "feedback-in");
    await summary.press("Space");
    await expect(details).not.toHaveAttribute("open");

    const card = page.locator('.room-card[data-code="UJI-A"]');
    await card.press("Enter");
    await expect(page).toHaveURL(/\/kamar\/UJI-A/);
    const photo = page.getByTestId("gallery-photo").first().locator("img");
    await expect(photo).toHaveCSS("animation-name", "none");
    const second = page.getByTestId("gallery-dot").nth(1);
    await second.press("Enter");
    await expect(second).toBeFocused();
    await expect(second).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("gallery-photo").nth(1)).toBeInViewport({ ratio: 0.8 });
    await expect(photo).toHaveCSS("transform", "none");
    if (preference === "reduce") await expectNoMotion(page);
    else await expect(second.locator("span")).not.toHaveCSS("transform", "none");
    await page.setViewportSize({ width: 1280, height: 800 });
    const firstThumb = page.getByTestId("gallery-thumb").first();
    await firstThumb.click();
    await expect(firstThumb).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("gallery-photo").first()).toBeInViewport({ ratio: 0.8 });
    await page.getByTestId("room-faq-link").click();
    const topic = page.getByTestId("faq-topic-link").last();
    await topic.click();
    await expect(page.locator("section:target h2")).toBeInViewport();
    if (preference === "reduce") await expectNoMotion(page);
    else await expect(page.locator("section:target h2")).toHaveCSS("animation-name", "feedback-in");
    await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
    await expectNoMotion(page);
  });
}
