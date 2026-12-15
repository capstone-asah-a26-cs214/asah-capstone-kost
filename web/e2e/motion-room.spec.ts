import { expect, test } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";

// The room page keeps feedback on controls but has no scroll entrances.
// Verify the final state even when visitors allow motion (R2.3, R6.2).
for (const width of [360, 768, 1024, 1280]) {
  test(`room information stays stationary as it enters the viewport at ${width}px`, async ({ page }) => {
    await clearFirestore();
    await seedRoom("UJI-A", { status: "available", facilities: ["bed"] });
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/kamar/UJI-A");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("[data-motion-section]")).toHaveCount(0);
    for (const section of [page.locator('[aria-labelledby="facilities-title"]'), page.getByTestId("site-location")]) {
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeInViewport();
      await expect(section).toHaveCSS("animation-name", "none");
      await expect(section).toHaveCSS("transform", "none");
      await expect(section).toHaveCSS("opacity", "1");
    }
  });
}
