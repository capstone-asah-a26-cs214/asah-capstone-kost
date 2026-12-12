import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 20 (R4.6, R17.1, K20, T13-9; [turunan PF32]): no
// double-tap zoom delay and the same tap highlight (`primary` at 15%) on every
// control of the manager panel, as on the public pages (public-redesign
// R13.7). Read from the computed style of every control on the page. Made-up
// rooms E2E-TC-..., synthetic prices.

async function touchStyles(page: Page): Promise<{ count: number; styles: string[] }> {
  return page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll<HTMLElement>("a, button, summary, label, input, select, textarea, [role=radio], [role=switch]"));
    const styles = controls.map((el) => {
      const style = getComputedStyle(el) as CSSStyleDeclaration & { webkitTapHighlightColor?: string };
      return `${style.touchAction} ${style.webkitTapHighlightColor}`;
    });
    return { count: controls.length, styles: Array.from(new Set(styles)) };
  });
}

async function expectTouchStyles(page: Page, path: string): Promise<void> {
  const { count, styles } = await touchStyles(page);
  expect(count, path).toBeGreaterThan(0);
  expect(styles, path).toEqual(["manipulation rgba(37, 99, 235, 0.15)"]);
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-TC-01", { status: "available", monthlyPrice: 234567 });
  await seedRoom("E2E-TC-02", { status: "occupied", monthlyPrice: 345678 });
});

test("every control of the panel and the sign-in page has touch-action: manipulation and the tap highlight (K20, T13-9)", async ({ page, context }) => {
  await page.goto("/pengelola/masuk");
  await expect(page.getByRole("button", { name: "Masuk", exact: true })).toBeVisible();
  await expectTouchStyles(page, "/pengelola/masuk");

  await signInAsManager(context);
  for (const path of [
    "/pengelola",
    "/pengelola/kamar",
    "/pengelola/kamar/baru",
    "/pengelola/kamar/E2E-TC-02",
    "/pengelola/lainnya",
    "/pengelola/indikator",
    "/pengelola/faq",
    "/pengelola/perawatan",
    "/pengelola/bagikan",
    "/pengelola/profil-kost",
  ]) {
    await page.goto(path);
    await expect(page.locator("main").getByRole("heading", { level: 1 }), path).toBeVisible();
    await expectTouchStyles(page, path);
  }
});

test("every control of the public pages keeps the same two values (R17.1)", async ({ page }) => {
  for (const path of ["/", "/kamar/E2E-TC-01", "/biaya-dan-aturan"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
    await expectTouchStyles(page, path);
  }
});
