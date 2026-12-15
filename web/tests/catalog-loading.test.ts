import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CATALOG_LOADING_CLASS, CATALOG_LOADING_TEXT, CatalogLoading } from "@/components/catalog/catalog-rooms";
import { MOST_ASKED_LOADING_CLASS } from "@/components/catalog/most-asked-rooms";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// Owner's decision of 8 December 2026 on the Lighthouse audit: the catalogue
// sections that stream in later keep room while they load, so nothing visible
// shifts when the room list arrives (CLS 0.352 before; docs/testing/lighthouse.md).

describe("CatalogLoading (Lighthouse CLS, 8 December 2026)", () => {
  // public-figma-v4 Task 17 (Figma 67:238; design.md 9.3 (e)) replaced "the
  // same bare status paragraph": the room is kept, and inside it sit the
  // still loading line and a still skeleton hidden from screen readers.
  it("keeps at least one screen for the list, with the still loading line and a hidden still skeleton", () => {
    const html = renderToStaticMarkup(createElement(CatalogLoading));
    expect(html.startsWith(`<div data-testid="catalog-loading" class="${CATALOG_LOADING_CLASS}">`)).toBe(true);
    expect(CATALOG_LOADING_CLASS.split(" ")).toContain("min-h-[100svh]");
    expect(html).toMatch(new RegExp(`<p role="status" class="[^"]*">.*${CATALOG_LOADING_TEXT}</p>`));
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain('data-icon="loading"');
    expect(html).toMatch(/<div aria-hidden="true" data-testid="catalog-loading-skeleton"/);
    // Two room card skeletons with a 180 px photo, three 44 px search bars.
    expect(html.match(/h-\[180px\] rounded-2xl bg-photo/g)).toHaveLength(2);
    expect(html.match(/h-11 rounded-xl bg-card-line/g)).toHaveLength(3);
    // Nothing moves: no animation class in the view or in the shared line.
    expect(html).not.toMatch(/animate-|transition/);
    const source = readFileSync(path.join(webRoot, "components", "catalog", "page-state-card.tsx"), "utf8");
    expect(source).not.toMatch(/animate-/);
  });

  // public-figma-v4 Task 7 replaced "takes the desktop grid cell of the list,
  // left of the side column": the rooms part now spans the page width while
  // it loads (its parts place themselves once they arrive), and the
  // most-asked loading view sits in the left cell that places it.
  // public-figma-v4 Task 16: the 12 columns of the desktop grid need the
  // loading view to span lg:col-span-12 (was "no lg:col class at all").
  it("spans the page while the rooms load, and the most-asked loading view sits in its own placed cell", () => {
    const classes = CATALOG_LOADING_CLASS.split(" ");
    expect(classes).toContain("md:col-span-2");
    expect(classes).toContain("lg:col-span-12");
    expect(CATALOG_LOADING_CLASS).not.toMatch(/lg:(row|col-start)-/);
    expect(MOST_ASKED_LOADING_CLASS).not.toMatch(/lg:(row|col)-/);
    const page = readFileSync(path.join(webRoot, "app", "(public)", "page.tsx"), "utf8");
    // public-figma-v4 Task 10: the cell spans the row from 768 px (no ask block).
    expect(page).toMatch(/data-testid="catalog-most-asked" className="md:col-span-2 lg:col-span-12">\s*<Suspense fallback=\{<MostAskedLoading \/>\}>/);
  });

  it("leaves both sections in their own Suspense boundary (popular-rooms R4.1)", () => {
    const page = stripComments(readFileSync(path.join(webRoot, "app/(public)/page.tsx"), "utf8"));
    expect(page).toMatch(/<Suspense fallback=\{<CatalogLoading \/>\}>\s*<CatalogRooms searchParams=\{searchParams\} facts=\{homeFacts\} \/>\s*<\/Suspense>/);
    expect(page).toMatch(/<Suspense fallback=\{<MostAskedLoading \/>\}>\s*<MostAskedRooms \/>\s*<\/Suspense>/);
  });

  it("is written down in docs/tampilan.md", () => {
    const design = readFileSync(path.join(webRoot, "..", "docs", "tampilan.md"), "utf8");
    expect(design).toContain("Status memuat");
    expect(design).toContain("100svh");
  });
});
