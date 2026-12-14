import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 18 (K20, T13-4; [turunan PF30]): an outlined button
// turns light blue under the pointer, and its text turns strong blue there
// (5.81:1 instead of 4.48:1), in the panel and on the public pages. The edge
// stays. Every outlined button is found by its colours, not by its class, so
// a new one is checked too. The projects emulate a touch phone, whose
// (hover: none) turns hover styles off, so these tests use a mouse context.
// Made-up rooms E2E-OH-..., synthetic prices.

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
const PRIMARY = rgb("#2563EB");
const STRONG = rgb("#1D4ED8");
const SOFT = rgb("#E8EFFE");
const WHITE = rgb("#FFFFFF");
const MARK = "data-e2e-outline";

type Look = { text: string; ground: string; edge: string };

const lookOf = (page: Page, selector: string): Promise<Look> =>
  page.locator(selector).evaluate((el) => {
    const style = getComputedStyle(el);
    return { text: style.color, ground: style.backgroundColor, edge: style.borderTopColor };
  });

// Marks every visible outlined button and gives their labels, in order.
async function markOutlined(page: Page): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(
    ({ primary, white, mark }) =>
      Array.from(document.querySelectorAll<HTMLElement>("a, button, summary, label"))
        .filter((el) => {
          const box = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          if (box.width === 0 || box.height === 0 || style.visibility === "hidden") return false;
          return style.color === primary && style.backgroundColor === white && style.borderTopColor === primary && parseFloat(style.borderTopWidth) >= 1;
        })
        .map((el, index) => {
          el.setAttribute(mark, String(index));
          return (el.innerText || el.getAttribute("aria-label") || el.tagName).trim().split("\n")[0];
        }),
    { primary: PRIMARY, white: WHITE, mark: MARK },
  );
}

// Every outlined button of the page, under the pointer.
async function checkOutlined(page: Page): Promise<string[]> {
  const labels = await markOutlined(page);
  for (const [index, label] of labels.entries()) {
    const selector = `[${MARK}="${index}"]`;
    await page.locator(selector).hover();
    // transition-colors moves the colours, so they are read once settled.
    await expect.poll(() => lookOf(page, selector), label).toEqual({ text: STRONG, ground: SOFT, edge: PRIMARY });
  }
  return labels;
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-OH-01", { status: "available", monthlyPrice: 234567, photos: [await seedPhoto("E2E-OH-01", "oh-foto-1")] });
  await seedRoom("E2E-OH-02", { status: "occupied", monthlyPrice: 345678, isActive: false });
  await db().collection("faqEntries").add({
    topic: "lainnya",
    question: "Pertanyaan satu (uji)?",
    answer: "Jawaban uji.",
    status: "verified",
    active: true,
    sourceNote: "Uji E2E",
    updatedAt: new Date(),
  });
});

test("every outlined button of the panel has strong blue text under the pointer (K20, T13-4)", async ({ browser, baseURL }) => {
  const mouse = await browser.newContext({ baseURL, hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });
  try {
    await signInAsManager(mouse);
    const page = await mouse.newPage();
    for (const [path, expected] of [
      ["/pengelola/kamar", "Tampilkan kamar nonaktif (1)"],
      ["/pengelola/kamar/E2E-OH-01", "Pilih foto"],
      ["/pengelola/faq", "Ubah"],
      ["/pengelola/indikator?ac=ya", "Reset filter"],
      ["/pengelola/ringkasan", "Keluar"],
      ["/pengelola/bagikan", "Keluar"],
    ] as const) {
      await page.goto(path);
      await expect(page.locator("main").getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(expected, { exact: true }).first(), path).toBeVisible();
      expect(await checkOutlined(page), path).toContain(expected);
    }
  } finally {
    await mouse.close();
  }
});

test("the photo picker stays grey under the pointer while it is disabled (K20, T13-4)", async ({ browser, baseURL }) => {
  const mouse = await browser.newContext({ baseURL, hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });
  try {
    await signInAsManager(mouse);
    const page = await mouse.newPage();
    await page.goto("/pengelola/kamar/E2E-OH-01");
    const picker = page.getByTestId("photo-picker");
    await expect(picker).toBeVisible();
    const text = () => picker.evaluate((el) => getComputedStyle(el).color);
    await picker.evaluate((el) => el.closest("fieldset")?.setAttribute("disabled", ""));
    const grey = await text();
    expect([PRIMARY, STRONG]).not.toContain(grey);
    await picker.hover();
    expect(await picker.evaluate((el) => el.matches(":hover"))).toBe(true);
    expect(await text()).toBe(grey);
  } finally {
    await mouse.close();
  }
});

test("every outlined button of the public pages has strong blue text under the pointer, and the blue 'Cari' keeps white text (K20, T13-4)", async ({
  browser,
  baseURL,
}) => {
  const mouse = await browser.newContext({ baseURL, hasTouch: false, isMobile: false, viewport: { width: 1280, height: 800 } });
  try {
    const page = await mouse.newPage();
    for (const width of [768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/", "/kamar/E2E-OH-01", "/biaya-dan-aturan"]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        // The list and the chat button are streamed behind Suspense, and show
        // after the load event. The room page has no floating chat button.
        if (path === "/") await expect(page.getByTestId("room-filter-form")).toBeVisible();
        if (path !== "/kamar/E2E-OH-01") await expect(page.getByTestId("chat-widget-toggle")).toBeVisible();
        const labels = await checkOutlined(page);
        expect(labels.length, `${path} at ${width} px`).toBeGreaterThan(0);
        if (path !== "/") continue;
        expect(labels).toContain("Cari kamar");
        if (width === 768) {
          expect(labels).toContain("Cari");
          continue;
        }
        const submit = page.getByRole("button", { name: "Cari", exact: true });
        const colours = () => submit.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
        expect(await colours()).toEqual([WHITE, PRIMARY]);
        await submit.hover();
        await expect.poll(colours).toEqual([WHITE, STRONG]);
      }
    }
  } finally {
    await mouse.close();
  }
});
