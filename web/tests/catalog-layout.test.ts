import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CATALOG_FOOTNOTE, CatalogFooter } from "@/components/catalog/catalog-contact";
import { PANEL_PICTOGRAM_CLASS, PanelTitle } from "@/components/catalog/panel-title";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-redesign Task 6 (R6.4 to R6.7; design.md 6.1, 6.3, 6.4): the side
// column, the band, the panel titles, and the navy footer of the catalogue.

const read = (...parts: string[]) => stripComments(readFileSync(path.join(webRoot, ...parts), "utf8"));
const SITE = { name: "Kost Contoh", address: "Jalan Contoh 1" };

describe("catalogue footer on the sign board (R6.7, Q3)", () => {
  const html = renderToStaticMarkup(createElement(CatalogFooter, { site: SITE }));

  it("is navy with white and light-blue text, and keeps the same words", () => {
    expect(html).toMatch(/^<footer data-testid="catalog-footer" class="on-sign bg-sign">/);
    expect(html).toMatch(/<p class="[^"]*text-surface[^"]*">.*Kost Contoh, Jalan Contoh 1/);
    expect(html).toContain(`<p class="max-w-[70ch] text-[13px] text-sign-ink-2">${CATALOG_FOOTNOTE}</p>`);
    // No muted ink on navy: only surface and sign-ink-2 are tested pairs on sign.
    expect(html).not.toMatch(/text-ink(-[23])?\b/);
  });

  it("keeps every link it may get white and underlined", () => {
    const links = html.match(/<a [^>]*>/g) ?? [];
    for (const link of links) expect(link).toMatch(/text-surface[^"]*underline|underline[^"]*text-surface/);
    const source = read("components", "catalog", "catalog-contact.tsx");
    expect(source).toMatch(/export function CatalogFooter[\s\S]*?pb-28/);
  });

  it("sits after <main>, across the whole width", () => {
    const page = read("app", "(public)", "page.tsx");
    expect(page).toMatch(/<\/main>\s*<CatalogFooter site=\{site\} \/>/);
  });
});

describe("panel titles with one pictogram (R6.6)", () => {
  it("reads as its text only, with a decorative navy pictogram", () => {
    // A plain function without hooks, so it can be called to get its element.
    const html = renderToStaticMarkup(PanelTitle({ id: "contoh", icon: createElement("svg"), children: "Lokasi" }));
    expect(html).toBe(
      `<h2 id="contoh" class="flex items-center gap-2.5 text-lg leading-tight font-bold text-ink"><span aria-hidden="true" data-testid="panel-pictogram" class="${PANEL_PICTOGRAM_CLASS}"><svg></svg></span>Lokasi</h2>`,
    );
    expect(PANEL_PICTOGRAM_CLASS).toContain("bg-sign");
    expect(PANEL_PICTOGRAM_CLASS).toContain("text-surface");
  });

  it.each([
    ["most-asked-rooms.tsx", "most-asked-title", "StarIcon"],
    ["catalog-contact.tsx", "ask-manager-title", "MessageIcon"],
    ["catalog-contact.tsx", "share-catalog-title", "ShareIcon"],
    ["site-location.tsx", "site-location-title", "MapPinIcon"],
    // The room page cards, like the catalogue panels (R7.8, Task 11a).
    ["room-detail-view.tsx", "facilities-title", "BedIcon"],
    ["share-room.tsx", "share-room-title", "ShareIcon"],
  ])("%s titles %s with PanelTitle and %s", (file, id, icon) => {
    const source = read("components", "catalog", file);
    expect(source).toMatch(new RegExp(`<PanelTitle id="${id}" icon=\\{<${icon} `));
  });
});

describe("side column and band (R6.4, R6.5)", () => {
  const page = read("app", "(public)", "page.tsx");

  // public-figma-v4 Task 7 replaced "puts the side column after the list…"
  // and "is 8/12 and 4/12 from 1024 px, with a sticky side column": the
  // sticky side column is gone (design.md 6.2 [asumsi] (b)); the order of the
  // parts and the 8/4 grid stay.
  it("keeps the phone order: rooms, then most asked, then the ask card, then the band", () => {
    const list = page.indexOf("<CatalogRooms");
    const mostAsked = page.indexOf("<MostAskedRooms />");
    const ask = page.indexOf("<CatalogAsk />");
    const band = page.indexOf("<CatalogBand />");
    expect(list).toBeGreaterThan(0);
    expect([list < mostAsked, mostAsked < ask, ask < band]).toEqual([true, true, true]);
    expect(page).not.toContain("<aside");
  });

  it("is 8/12 and 4/12 from 1024 px, with most asked on the left and the ask card on the right, nothing sticky", () => {
    expect(page).toContain("lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]");
    expect(page).toMatch(/data-testid="catalog-most-asked" className="lg:col-start-1"/);
    expect(page).toMatch(/data-testid="catalog-ask" className="lg:col-start-2"/);
    expect(page).not.toContain("lg:sticky");
  });

  it("gives Lokasi 3fr and Bagikan katalog 2fr in the band", () => {
    const source = read("components", "catalog", "catalog-contact.tsx");
    expect(source).toContain("md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]");
    expect(source).toMatch(/<SiteLocation site=\{site\} wideMap \/>[\s\S]*data-testid="share-catalog"/);
  });
});
