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
// Made-up values only: an example number, not the kost's.
const SITE = { name: "Kost Contoh", address: "Jalan Contoh 1", whatsappNumber: "6281200000000" };

// public-figma-v4 Task 9 (R13.5; design.md 6.2 Kaki [asumsi]) replaced the
// tests of the sign-board footer of public-redesign R6.7 (Q3).
describe("catalogue footer on navy (public-figma-v4 R13.5)", () => {
  const html = renderToStaticMarkup(createElement(CatalogFooter, { site: SITE }));

  it("is navy with white text and the same locked note in light blue", () => {
    expect(html).toMatch(/^<footer data-testid="catalog-footer" class="on-navy bg-navy">/);
    // public-figma-v4 Task 21: the kost name is marked translate="no".
    expect(html).toMatch(/<p class="[^"]*text-surface[^"]*">.*<span data-testid="footer-name" translate="no">Kost Contoh<\/span><\/p>/);
    expect(html).toMatch(/data-testid="footer-address" class="[^"]*text-surface[^"]*">.*Jalan Contoh 1/);
    expect(html).toContain(`<p class="max-w-[70ch] text-[12px] leading-4 text-primary-soft">${CATALOG_FOOTNOTE}</p>`);
    expect(CATALOG_FOOTNOTE).toBe("Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.");
    // Only surface and primary-soft are tested pairs on navy. (The old board
    // text class is checked for every public file in design-tokens.test.ts,
    // public-figma-v4 Task 21.)
    expect(html).not.toMatch(/text-ink(-[23])?\b/);
  });

  it("has the two link columns from 1024 px only, light blue, underlined, 44 px high", () => {
    expect(html).toMatch(/<nav aria-labelledby="footer-explore-title" data-testid="footer-explore" class="hidden lg:block">/);
    expect(html).toMatch(/<nav aria-labelledby="footer-help-title" data-testid="footer-help" class="hidden lg:block">/);
    const hrefs = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs.slice(0, 4)).toEqual(["#kamar", "#status-kamar", "#lokasi", "/biaya-dan-aturan"]);
    expect(hrefs[4]).toMatch(/^https:\/\/wa\.me\/6281200000000\?text=/);
    const links = html.match(/<a [^>]*>/g) ?? [];
    expect(links).toHaveLength(5);
    for (const link of links) {
      expect(link).toContain("text-primary-soft");
      expect(link).toContain("underline");
      expect(link).toContain("min-h-11");
    }
    const source = read("components", "catalog", "catalog-contact.tsx");
    expect(source).toMatch(/export function CatalogFooter[\s\S]*?pb-28/);
  });

  // public-figma-v4 Task 14 (design.md 9.1 (h)): outside / the "Jelajahi"
  // anchors lead to the parts of /, and a page without the floating launcher
  // or a fixed bar keeps no extra bottom room.
  it("leads the Jelajahi anchors to / with anchorBase '/', and drops the bottom room without floatingSpace", () => {
    const other = renderToStaticMarkup(createElement(CatalogFooter, { site: SITE, anchorBase: "/", floatingSpace: false }));
    const hrefs = [...other.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs.slice(0, 4)).toEqual(["/#kamar", "/#status-kamar", "/#lokasi", "/biaya-dan-aturan"]);
    expect(other).toMatch(/class="[^"]*\bpb-10\b[^"]*"/);
    expect(other).not.toMatch(/\bpb-40\b|\bmd:pb-28\b/);
    expect(html).toMatch(/class="[^"]*\bpb-40 md:pb-28\b[^"]*"/);
  });

  it("is on the room page in a Suspense of its own, with anchors to / and no floating room (Task 14)", () => {
    const page = read("app", "(public)", "kamar", "[code]", "page.tsx");
    expect(page).toMatch(/<Suspense fallback=\{null\}>\s*<RoomFooter \/>\s*<\/Suspense>/);
    expect(page).toMatch(/async function RoomFooter\(\) \{\s*await connection\(\);[\s\S]*?anchorBase="\/"[\s\S]*?floatingSpace=\{false\}/);
  });

  it("shows the missing-number note in Bantuan without a number, and no chatbot button without JS", () => {
    const missing = renderToStaticMarkup(
      createElement(CatalogFooter, { site: { ...SITE, whatsappNumber: null }, chatbotEnabled: true }),
    );
    expect(missing).not.toContain("wa.me");
    expect(missing).toContain('data-testid="whatsapp-missing"');
    expect(missing).toContain("Kontak WhatsApp pengelola belum tersedia.");
    // OpenChatButton renders nothing before JavaScript runs.
    expect(missing).not.toContain("footer-chatbot-button");
    const source = read("components", "catalog", "catalog-contact.tsx");
    expect(source).toMatch(/\{chatbotEnabled && \(\s*<li>\s*<OpenChatButton label=\{CHAT_WIDGET_TITLE\}/);
  });

  it("shows the missing-number note from 768 to 1023 px too, only without a number (owner, 11 December 2026)", () => {
    const missing = renderToStaticMarkup(createElement(CatalogFooter, { site: { ...SITE, whatsappNumber: null } }));
    const tablet = missing.match(/<div data-testid="footer-help-tablet" class="([^"]+)">([\s\S]*?)<\/div>/);
    expect(tablet?.[1].split(" ")).toEqual(expect.arrayContaining(["hidden", "md:block", "lg:hidden"]));
    expect(tablet?.[2]).toContain("Bantuan");
    expect(tablet?.[2]).toContain('data-testid="whatsapp-missing"');
    expect(tablet?.[2]).toContain("Kontak WhatsApp pengelola belum tersedia.");
    expect(html).not.toContain("footer-help-tablet");
  });

  it("sits after <main> and the phone bottom bar, across the whole width", () => {
    const page = read("app", "(public)", "page.tsx");
    expect(page).toMatch(/<\/main>\s*<HomeBottomBar[^>]*\/>\s*<CatalogFooter site=\{site\} chatbotEnabled=\{getConfig\(\)\.mlBaseUrl !== null\} \/>/);
  });
});

describe("panel titles with one pictogram (R6.6)", () => {
  // public-figma-v4 Task 21 (owner, 11 December 2026; Figma 72:73) replaced
  // "reads as its text only, with a decorative navy pictogram": the square is
  // primary-soft with a primary-strong icon, 36 px, corners of 10 px.
  it("reads as its text only, with a decorative light-blue pictogram", () => {
    // A plain function without hooks, so it can be called to get its element.
    const html = renderToStaticMarkup(PanelTitle({ id: "contoh", icon: createElement("svg"), children: "Lokasi" }));
    expect(html).toBe(
      `<h2 id="contoh" class="flex items-center gap-2.5 text-lg leading-tight font-bold text-ink"><span aria-hidden="true" data-testid="panel-pictogram" class="${PANEL_PICTOGRAM_CLASS}"><svg></svg></span>Lokasi</h2>`,
    );
    for (const name of ["h-9", "w-9", "rounded-[10px]", "bg-primary-soft", "text-primary-strong"]) {
      expect(PANEL_PICTOGRAM_CLASS.split(" "), name).toContain(name);
    }
    expect(PANEL_PICTOGRAM_CLASS).not.toContain("text-surface");
  });

  it.each([
    ["most-asked-rooms.tsx", "most-asked-title", "StarIcon"],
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
  // public-figma-v4 Task 9 replaced "…then the band": the band is split
  // (design.md 6.2 Lokasi [asumsi] (d)).
  // public-figma-v4 Task 10 removed the ask card from the order (FV12).
  it("keeps the phone order: rooms, most asked, location, questions, survey, share", () => {
    const at = [
      "<CatalogRooms",
      "<MostAskedRooms />",
      "<SiteLocation",
      "<HomeFaq",
      "<SurveyInvite",
      "<CatalogShare",
    ].map((part) => page.indexOf(part));
    expect(at[0]).toBeGreaterThan(0);
    for (let i = 1; i < at.length; i++) expect(at[i], `part ${i}`).toBeGreaterThan(at[i - 1]);
    expect(page).not.toContain("<CatalogBand");
    expect(page).not.toContain("<aside");
  });

  // public-figma-v4 Task 10 replaced "is 8/12 and 4/12 from 1024 px, with most
  // asked on the left and the ask card on the right, nothing sticky": the ask
  // block is gone (FV12), so most asked spans the row from 768 px. Task 16
  // (design.md 9.5 (b)) replaced the two columns 8fr/4fr, 32 px apart, with
  // 12 columns 24 px apart and 64 px between the rows.
  it("is 12 columns from 1024 px, with most asked across the row, no ask block, nothing sticky", () => {
    expect(page).toContain("lg:grid-cols-12 lg:items-start lg:gap-x-6 lg:gap-y-16");
    expect(page).toMatch(/data-testid="catalog-most-asked" className="md:col-span-2 lg:col-span-12"/);
    expect(page).not.toMatch(/catalog-ask|CatalogAsk|tanya-pengelola|ASK_MANAGER_ANCHOR/);
    expect(page).not.toContain("lg:sticky");
  });

  // The bar sits between </main> and the footer, so the chat widget's
  // boundary stays right after the footer (responsive-public R13.1 test).
  it("puts the phone bottom bar after main and before the footer, and raises the chat launcher above it (Task 10)", () => {
    expect(page).toMatch(
      /<\/main>\s*<HomeBottomBar\s+startingPrice=\{startingPrice\}\s+whatsappNumber=\{site\.whatsappNumber\}\s+kostName=\{site\.name\}\s*\/>\s*<CatalogFooter /,
    );
    expect(page).toContain("<CatalogChat hasStickyBar />");
    expect(page).toContain("startingPrice={startingPrice}");
    expect(page).toContain("const startingPrice = startingMonthlyPrice(rooms);");
  });

  // public-figma-v4 Task 9 replaced "gives Lokasi 3fr and Bagikan katalog 2fr
  // in the band"; Task 16 (Figma 72:73, 72:533) gives Lokasi and the
  // questions half the row each (was 8/12 and 4/12).
  it("puts Lokasi left of the questions from 1024 px, half and half, or across the row without them", () => {
    expect(page).toContain("const homeFaqShown = faqEntries !== null && faqEntries.length > 0;");
    expect(page).toMatch(
      /<SiteLocation\s+site=\{site\}\s+wideMap\s+className=\{homeFaqShown \? "md:col-span-2 lg:col-span-6 lg:col-start-1" : "md:col-span-2 lg:col-span-12"\}/,
    );
    expect(page).toContain('<HomeFaq entries={faqEntries} className="md:col-span-2 lg:col-span-6 lg:col-start-7" />');
    expect(page).toContain('<CatalogShare className="md:col-span-2 lg:col-span-12" />');
  });

  it("keeps the desktop room card and FAQ topic nav non-sticky (owner decision, 15 December 2026)", () => {
    const roomDetail = read("components", "catalog", "room-detail-view.tsx");
    expect(roomDetail).toContain('data-testid="room-card-rail"');
    expect(roomDetail).not.toContain("room-sticky-rail");
    expect(roomDetail).not.toContain("lg:sticky");
    expect(roomDetail).toContain("lg:col-span-5 lg:col-start-8 lg:row-start-2 lg:flex lg:flex-col lg:self-start");

    const faqView = read("components", "catalog", "public-faq-view.tsx");
    expect(faqView).toContain('data-testid="faq-topic-nav"');
    expect(faqView).not.toContain("lg:sticky");
  });

  it("keeps the sticky public header above main content (z-30) and clears WhatsappBar z-index on desktop (15 December 2026)", () => {
    const header = read("components", "catalog", "catalog-header.tsx");
    expect(header).toContain("sticky top-0 z-30 border-b border-card-line bg-surface");
    expect(header).not.toContain("md:static");

    const bar = read("components", "catalog", "whatsapp-bar.tsx");
    expect(bar).toContain("lg:static lg:z-auto");
  });
});
