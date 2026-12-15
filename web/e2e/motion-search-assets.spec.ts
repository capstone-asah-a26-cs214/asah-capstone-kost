import { expect, test, type Locator } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";

async function expectIcon(icon: Locator, size: number) {
  await expect(icon).toHaveAttribute("aria-hidden", "true");
  await expect(icon).toHaveCSS("width", size + "px");
  await expect(icon).toHaveCSS("height", size + "px");
  const image = await icon.evaluate(async (node) => {
    const url = getComputedStyle(node).backgroundImage.match(/^url\("([^"]+)"\)$/)?.[1];
    if (!url || new URL(url).origin !== location.origin) return false;
    const asset = new Image();
    asset.src = url;
    await asset.decode();
    return new URL(url).pathname.endsWith(".svg") && asset.naturalWidth > 0;
  });
  expect(image).toBe(true);
}

test.use({ javaScriptEnabled: false });

for (const width of [360, 1280]) {
  test(`the empty result and search decoration retain their size without scripts at ${width}px`, async ({ page }) => {
    await clearFirestore();
    await seedRoom("CONTOH-01", { hasAc: true });
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/?ac=tidak");
    const input = page.getByRole("searchbox", { name: "Kebutuhan kamar" });
    await expect(input).toBeVisible();
    const icon = page.locator('[aria-labelledby="catalog-query-title"] span[style*="background-image"]');
    if (width >= 768) await expectIcon(icon, 20);
    else await expect(icon).toBeHidden();
    const empty = page.getByTestId("filter-empty");
    await expect(empty).toBeVisible();
    await expectIcon(empty.locator("span[style*='background-image']"), 18);
    await expect(empty.getByRole("link")).toHaveAttribute("href", "/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
