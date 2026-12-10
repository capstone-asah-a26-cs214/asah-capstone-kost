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
  it("is the same status message, keeping at least one screen for the list", () => {
    expect(renderToStaticMarkup(createElement(CatalogLoading))).toBe(
      `<p role="status" class="${CATALOG_LOADING_CLASS}">${CATALOG_LOADING_TEXT}</p>`,
    );
    expect(CATALOG_LOADING_CLASS.split(" ")).toContain("min-h-[100svh]");
  });

  // public-figma-v4 Task 7 replaced "takes the desktop grid cell of the list,
  // left of the side column": the rooms part now spans the page width while
  // it loads (its parts place themselves once they arrive), and the
  // most-asked loading view sits in the left cell that places it.
  it("spans the page while the rooms load, and the most-asked loading view sits in its own placed cell", () => {
    const classes = CATALOG_LOADING_CLASS.split(" ");
    expect(classes).toContain("md:col-span-2");
    expect(CATALOG_LOADING_CLASS).not.toMatch(/lg:(row|col)-/);
    expect(MOST_ASKED_LOADING_CLASS).not.toMatch(/lg:(row|col)-/);
    const page = readFileSync(path.join(webRoot, "app", "(public)", "page.tsx"), "utf8");
    // public-figma-v4 Task 10: the cell spans the row from 768 px (no ask block).
    expect(page).toMatch(/data-testid="catalog-most-asked" className="md:col-span-2">\s*<Suspense fallback=\{<MostAskedLoading \/>\}>/);
  });

  it("leaves both sections in their own Suspense boundary (popular-rooms R4.1)", () => {
    const page = stripComments(readFileSync(path.join(webRoot, "app/(public)/page.tsx"), "utf8"));
    expect(page).toMatch(/<Suspense fallback=\{<CatalogLoading \/>\}>\s*<CatalogRooms searchParams=\{searchParams\} \/>\s*<\/Suspense>/);
    expect(page).toMatch(/<Suspense fallback=\{<MostAskedLoading \/>\}>\s*<MostAskedRooms \/>\s*<\/Suspense>/);
  });

  it("is written down in docs/tampilan.md", () => {
    const design = readFileSync(path.join(webRoot, "..", "docs", "tampilan.md"), "utf8");
    expect(design).toContain("Status memuat");
    expect(design).toContain("100svh");
  });
});
