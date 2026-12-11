import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// Lighthouse audit, 8 December 2026: without a site icon every page asked for
// /favicon.ico and logged a 404 in the console. The icon is the existing mark
// of the catalogue header (docs/tampilan.md): the house icon in white on a
// coloured square. No new colour and no new drawing.
// panel-figma-v4 R14.3 (K12), 11 December 2026: the square is the v4 blue
// `primary` (white on it 5.17:1); it was the teal accent, and the accent is
// the v4 yellow since panel-figma-v4 Task 1.

const read = (relative: string) => readFileSync(path.join(webRoot, relative), "utf8");

describe("app/icon.svg", () => {
  const icon = read("app/icon.svg");

  it("uses the primary and surface colours of globals.css", () => {
    const css = read("app/globals.css");
    const primary = css.match(/--color-primary:\s*(#[0-9A-Fa-f]{6})/)?.[1];
    const surface = css.match(/--color-surface:\s*(#[0-9A-Fa-f]{6})/)?.[1];
    expect(primary).toBe("#2563EB");
    expect(surface).toBeDefined();
    expect(icon).toContain(`fill="${primary}"`);
    expect(icon).toContain(`stroke="${surface}"`);
  });

  it("draws the same paths as HomeIcon of the catalogue header", () => {
    const icons = read("components/ui/icons.tsx");
    const homeIcon = icons.slice(icons.indexOf("export function HomeIcon"), icons.indexOf("export function CheckIcon"));
    const paths = [...homeIcon.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
    expect(paths).toHaveLength(3);
    for (const d of paths) expect(icon).toContain(`d="${d}"`);
    expect(read("components/catalog/catalog-header.tsx")).toContain("<HomeIcon");
  });

  it("carries no script, link, or text", () => {
    expect(icon).not.toMatch(/<script|href=|<text|<image/i);
  });
});
