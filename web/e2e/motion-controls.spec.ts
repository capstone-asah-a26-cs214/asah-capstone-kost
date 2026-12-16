import { expect, test } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { expectNoMotion } from "./motion-helpers";

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("UJI-GERAK", { status: "available" });
});

test("press and release give feedback, the opening stays still and keyboard focus is immediate", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const card = page.getByTestId("room-card");
  await expect(card).toBeVisible();
  const toggle = page.getByTestId("mobile-filter-toggle");
  await toggle.scrollIntoViewIfNeeded();
  const box = await toggle.boundingBox();
  if (!box) throw Error("Missing filter");
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await expect(toggle).not.toHaveCSS("transform", "none");
  await page.mouse.up();
  await expect(toggle).toHaveCSS("transform", "none");
  await expect(toggle.locator("..")).toHaveAttribute("open");
  await toggle.press("Enter");
  await expect(toggle.locator("..")).not.toHaveAttribute("open");
  await toggle.press("Enter");
  await expect(toggle.locator("..")).toHaveAttribute("open");
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveCSS("outline-width", "3px");
  const arrow = toggle.locator('[data-icon="chevron-down"]');
  await expect(arrow).toHaveCSS("rotate", "180deg");
  await expect(arrow).toHaveCSS("transform", "none");
  for (const item of [page.locator("h1"), page.getByTestId("hero-banner"), card]) {
    await expect(item).toHaveCSS("transform", "none");
    await expect(item).toHaveCSS("animation-name", "none");
  }
});

test("reducing motion and printing stop all durations, including an open disclosure", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const toggle = page.getByTestId("mobile-filter-toggle");
  await expect(page.getByTestId("room-filter-form")).toBeHidden();
  await toggle.tap();
  await expect(page.getByTestId("room-filter-form")).toBeVisible();
  await expectNoMotion(page);
  await toggle.tap();
  await expect(page.getByTestId("room-filter-form")).toBeHidden();
  await expectNoMotion(page);
  await page.emulateMedia({ media: "print", reducedMotion: "no-preference" });
  await expectNoMotion(page);
});
