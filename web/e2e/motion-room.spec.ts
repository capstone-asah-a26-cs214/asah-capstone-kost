import { expect, test } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";

// Only secondary information below the first viewport enters on scroll.
for (const width of [360, 768, 1024, 1280]) {
  test(`room information enters below the opening at ${width}px`, async ({ page }) => {
    await clearFirestore();
    await seedRoom("UJI-A", { status: "available", facilities: ["bed"] });
    await page.setViewportSize({ width, height: 600 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/kamar/UJI-A");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("animation-name", "none");
    await expect(page.getByTestId("site-location")).toHaveAttribute("data-motion-section", "below");
    for (const section of [page.locator('[aria-labelledby="facilities-title"]'), page.getByTestId("site-location")]) {
      const startedInView = (await section.getAttribute("data-motion-section")) === "seen";
      await section.scrollIntoViewIfNeeded();
      await expect(section).toBeInViewport();
      await expect(section).toHaveCSS("animation-name", startedInView ? "none" : "section-in");
      await expect(section).toHaveCSS("transform", "none");
      await expect(section).toHaveCSS("opacity", "1");
    }
  });
}
