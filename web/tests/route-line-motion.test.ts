import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// public-redesign Task 7 (R10.1-R10.5, K7, design.md 7): the house route line
// is the only motion in app/globals.css. It runs only when the visitor has
// not asked for reduced motion and the browser supports scroll timelines;
// outside that block the line has no transform, so it rests drawn in full.
// Chromium in the e2e suite supports scroll timelines, so R10.3 (no support)
// is checked here, on the stylesheet itself.

const css = readFileSync(path.join(webRoot, "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// The text of the block that opens at the first "{" after `start`, with the
// braces balanced, and where it ends.
function blockAt(source: string, start: number): { body: string; end: number } {
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") depth--;
    if (depth === 0) return { body: source.slice(open + 1, i), end: i + 1 };
  }
  throw new Error("unbalanced block");
}

const MOTION_MEDIA = "@media (prefers-reduced-motion: no-preference)";
const SUPPORTS = "@supports (animation-timeline: view())";

describe("the route line motion in globals.css (public-redesign R10)", () => {
  it("has one keyframes rule, route-line-draw, that moves only transform (R10.1, R10.5)", () => {
    const names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(([, name]) => name);
    expect(names).toEqual(["route-line-draw"]);
    const { body } = blockAt(css, css.indexOf("@keyframes route-line-draw"));
    const properties = [...body.matchAll(/([\w-]+)\s*:/g)].map(([, name]) => name);
    expect(properties.length).toBeGreaterThan(0);
    expect(new Set(properties)).toEqual(new Set(["transform"]));
    expect(body).toMatch(/from\s*\{\s*transform:\s*scaleY\(0\.08\);\s*\}/);
    expect(body).toMatch(/to\s*\{\s*transform:\s*scaleY\(1\);\s*\}/);
  });

  it("animates .route-line only inside no-preference and scroll-timeline support (R10.1-R10.3)", () => {
    const mediaStart = css.indexOf(MOTION_MEDIA);
    expect(mediaStart).toBeGreaterThanOrEqual(0);
    const media = blockAt(css, mediaStart);
    const supportsStart = media.body.indexOf(SUPPORTS);
    expect(supportsStart).toBeGreaterThanOrEqual(0);
    const supports = blockAt(media.body, supportsStart);
    const ruleStart = supports.body.indexOf(".route-line");
    expect(ruleStart).toBeGreaterThanOrEqual(0);
    const rule = blockAt(supports.body, ruleStart).body;
    expect(rule).toMatch(/animation:\s*route-line-draw linear both;/);
    expect(rule).toMatch(/animation-timeline:\s*view\(\);/);
    expect(rule).toMatch(/animation-range:\s*entry 0% entry 100%;/);
    expect(rule).toMatch(/transform-origin:\s*top;/);
    // The shorthand resets the timeline, so it must come first.
    expect(rule.indexOf("animation:")).toBeLessThan(rule.indexOf("animation-timeline:"));
  });

  it("gives no other element an animation, and the line no resting transform (R10.2-R10.4)", () => {
    const media = blockAt(css, css.indexOf(MOTION_MEDIA));
    const keyframes = blockAt(css, css.indexOf("@keyframes route-line-draw"));
    const keyframesStart = css.indexOf("@keyframes route-line-draw");
    const mediaStart = css.indexOf(MOTION_MEDIA);
    // Everything except the motion block and the keyframes.
    const rest = [
      [mediaStart, media.end],
      [keyframesStart, keyframes.end],
    ]
      .sort(([a], [b]) => b - a)
      .reduce((text, [from, to]) => text.slice(0, from) + text.slice(to), css);
    expect(rest).not.toMatch(/\banimation(-[\w-]+)?\s*:/);
    expect(rest).not.toContain("route-line");
    // The motion block holds the route line and nothing else.
    expect([...media.body.matchAll(/([.#][\w-]+)\s*\{/g)].map(([, selector]) => selector)).toEqual([".route-line"]);
  });
});
