import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// public-figma-v4 Task 7 (R2.6, Q11): the house route line and its scroll
// motion (public-redesign R10) are gone with the house routes. Replaces the
// three tests of that motion ("has one keyframes rule, route-line-draw…",
// "animates .route-line only inside no-preference and scroll-timeline
// support", "gives no other element an animation…"): the stylesheet now has
// no scroll-driven animation and no route line at all, and any animation it
// still holds sits inside prefers-reduced-motion: no-preference.

const css = ["app/globals.css", "components/panel/motion.css"]
  .map((file) => readFileSync(path.join(webRoot, file), "utf8"))
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");

describe("no scroll motion on the public pages (public-figma-v4 R2.6)", () => {
  it("has no route line, no route-line-draw keyframes, and no scroll timeline", () => {
    expect(css).not.toContain("route-line");
    expect(css).not.toMatch(/animation-timeline/);
    expect(css).not.toMatch(/view\(\)/);
  });

  it("puts every animation inside prefers-reduced-motion: no-preference", () => {
    const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\)\s*\{[\s\S]*?\n\}/g, "");
    expect(outside).not.toMatch(/\banimation(-name)?\s*:/);
  });
});
