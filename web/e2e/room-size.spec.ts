import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";

// public-catalog task 17 (R2.12-R2.14, C25): the room size on the public room
// page and the area on the catalogue card, at 360 px and 1280 px. Made-up
// rooms:
//   E2E-UKUR   length 3 m and width 4 m
//   E2E-DESI   length 2.5 m and width 3 m
//   E2E-TANPA  no size recorded

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-UKUR", { roomLengthM: 3, roomWidthM: 4, status: "available" });
  await seedRoom("E2E-DESI", { roomLengthM: 2.5, roomWidthM: 3, status: "available" });
  await seedRoom("E2E-TANPA", { status: "available" });
});

async function pageWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

for (const width of [360, 1280]) {
  test.describe(`at ${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: width === 360 ? 780 : 800 });
    });

    test("the room page shows the size and the area when both are recorded (R2.12)", async ({ page }) => {
      await page.goto("/kamar/E2E-UKUR");
      const tile = page.getByTestId("room-size");
      await expect(tile).toBeVisible();
      await expect(tile.locator("dt")).toHaveText("Ukuran");
      await expect(page.getByTestId("room-size-dimensions")).toHaveText("3 x 4 m");
      await expect(page.getByTestId("room-size-area")).toHaveText("12 m²");
      // The three earlier tiles keep their order; the size tile comes last.
      await expect(page.locator("dl").first().locator("dt")).toHaveText(["Letak", "Pendingin", "Kamar mandi", "Ukuran"]);
      expect(await pageWidth(page)).toBeLessThanOrEqual(width);
    });

    test("the size uses a decimal comma (R2.12)", async ({ page }) => {
      await page.goto("/kamar/E2E-DESI");
      await expect(page.getByTestId("room-size-dimensions")).toHaveText("2,5 x 3 m");
      await expect(page.getByTestId("room-size-area")).toHaveText("7,5 m²");
    });

    test("a room without a size shows no size and no placeholder (R2.13)", async ({ page }) => {
      await page.goto("/kamar/E2E-TANPA");
      // public-figma-v4 Task 11 (asumsi (e)): the price shows once, in the
      // bar below 1024 px and in the room card from 1024 px.
      await expect(page.locator('[data-testid="room-price"]:visible, [data-testid="whatsapp-bar-price"]:visible')).toHaveCount(1);
      await expect(page.getByTestId("room-size")).toHaveCount(0);
      await expect(page.locator("dl").first().locator("dt")).toHaveText(["Letak", "Pendingin", "Kamar mandi"]);
      const body = await page.locator("main").innerText();
      expect(body).not.toMatch(/Ukuran|m²|belum diisi/i);
      expect(await pageWidth(page)).toBeLessThanOrEqual(width);
    });

    test("the catalogue card shows the area only when the size is recorded (R2.14)", async ({ page }) => {
      await page.goto("/");
      const sized = page.locator('[data-testid="room-card"][data-code="E2E-UKUR"]');
      await expect(sized.getByTestId("card-area")).toHaveText("12 m²");
      const unsized = page.locator('[data-testid="room-card"][data-code="E2E-TANPA"]');
      await expect(unsized).toBeVisible();
      await expect(unsized.getByTestId("card-area")).toHaveCount(0);
      // The facts line stays on the card and the page does not scroll sideways.
      const card = await sized.boundingBox();
      const facts = await sized.getByTestId("card-facts").boundingBox();
      expect(card && facts && facts.x + facts.width <= card.x + card.width + 0.5).toBe(true);
      expect(await pageWidth(page)).toBeLessThanOrEqual(width);
    });
  });
}
