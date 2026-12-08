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

  it("takes the desktop grid row of the list, above the most-asked panel", () => {
    const classes = CATALOG_LOADING_CLASS.split(" ");
    expect(classes).toContain("lg:row-start-3");
    expect(classes).toContain("lg:col-start-1");
    expect(classes).toContain("lg:col-span-4");
    expect(MOST_ASKED_LOADING_CLASS.split(" ")).toContain("lg:row-start-4");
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
