import { expect, type Page } from "@playwright/test";

// Check declared durations, not just getAnimations() after effects may have
// finished. Include hidden states, icons, native disclosures and backdrops.
export async function expectNoMotion(page: Page) {
  const violations = await page.evaluate(() => {
    const found: string[] = [];
    const positive = (value: string) => value.split(",").some((time) => parseFloat(time) > 0);
    for (const el of document.querySelectorAll("*")) {
      const pseudo = [null, "::before", "::after"];
      if (el.matches("details")) pseudo.push("::details-content");
      if (el.matches("dialog")) pseudo.push("::backdrop");
      for (const part of pseudo) {
        const style = getComputedStyle(el, part);
        if (positive(style.animationDuration) || positive(style.transitionDuration) || style.scrollBehavior === "smooth") {
          found.push([el.getAttribute("data-testid") ?? el.localName, part, style.animationDuration, style.transitionDuration].join(" "));
        }
      }
    }
    return found;
  });
  expect(violations).toEqual([]);
  expect(await page.evaluate(() => document.getAnimations().filter((item) => item.playState === "running").length)).toBe(0);
}
