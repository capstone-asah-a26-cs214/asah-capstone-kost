import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CatalogHero, type CatalogHeroProps } from "@/components/catalog/catalog-hero";
import { startingMonthlyPrice } from "@/lib/catalog";
import { NO_PUBLIC_KOST_FACTS } from "@/lib/server/public-kost-facts";
import type { PublicRoom } from "@/lib/server/rooms";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-refresh revision 1 (R1.1a, R1.3, R1.9, R1.12) and public-figma-v4 R5,
// R6 (Task 5): the catalogue opening is plain server markup built from data
// the page has already read, so the title, the count, and the price have their
// final values in the first HTML and no space is kept for content that comes
// later. Made-up rooms and synthetic prices only (123456, 234567); never the
// interview rate.

const room = (fields: Partial<PublicRoom>): PublicRoom => ({
  code: "UJI-H1",
  name: null,
  roomType: "Standar",
  monthlyPrice: 234567,
  facilities: ["Kasur"],
  houseLocation: "front",
  hasAc: false,
  status: "available",
  statusUpdatedAt: "2026-12-01T00:00:00.000Z",
  roomLengthM: null,
  roomWidthM: null,
  availableFrom: null,
  photos: [],
  isDataSimulated: false,
  isStatusSimulated: false,
  ...fields,
});

const MIXED_ROOMS = [
  room({ code: "UJI-H1", hasAc: true, houseLocation: "front", monthlyPrice: 234567 }),
  room({ code: "UJI-H2", hasAc: false, houseLocation: "back", monthlyPrice: 123456 }),
  room({ code: "UJI-H3", status: "unconfirmed", monthlyPrice: 100000 }),
  room({ code: "UJI-H4", status: "occupied", monthlyPrice: 100000 }),
];

const render = (props: Partial<CatalogHeroProps>) => {
  const rooms = props.rooms === undefined ? MIXED_ROOMS : props.rooms;
  return renderToStaticMarkup(
    createElement(CatalogHero, {
      rooms,
      kostFacts: { gender: "putra", electricityIncluded: true },
      startingPrice: startingMonthlyPrice(rooms),
      ...props,
    }),
  );
};

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("CatalogHero, final values in one render (public-figma-v4 R5, R6; public-refresh R1.12)", () => {
  // Replaces "shows the gendered title once and all four facts, with one link
  // to /biaya-dan-aturan" (public-refresh): the AC and house facts and the
  // button are gone; the count, the price, and the electricity fact remain.
  it("shows the gendered title once, the count of available rooms only, the starting price, and one link to /biaya-dan-aturan", () => {
    const html = render({});
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain(">Kost putra dekat kampus UPN Surabaya</h1>");
    expect(html).not.toContain(">Kost dekat kampus UPN Surabaya</h1>");
    // Two available; the unconfirmed and occupied rooms are never counted (R5.2).
    expect(html).toContain('data-testid="hero-chip-available"');
    expect(html).toContain("2 kamar tersedia");
    expect(html).toContain('data-testid="hero-starting-price"');
    expect(html).toContain(">Rp123.456</span>");
    expect(html).toContain(">/bln</span>");
    expect(html).toContain('data-testid="hero-fact-electricity"');
    // R1.2a: the electricity fact carries the only link; no FAQ link besides.
    expect(count(html, 'href="/biaya-dan-aturan"')).toBe(1);
    expect(html).not.toContain('data-testid="catalog-faq-link"');
    expect(html).not.toContain("hero-chip-ac");
    expect(html).not.toContain("hero-chip-houses");
  });

  it("keeps no reserved space for the title or the facts (R1.9)", () => {
    const html = render({});
    expect(html).not.toContain("min-h-[2lh]");
    expect(html).not.toContain("min-h-[166px]");
  });

  // Replaces "gives the general title and no electricity fact when the
  // profile was not read" (same meaning, v4 parts). public-figma-v4 Task 8:
  // the FAQ link of kost-faq R3.4 no longer comes back on the banner; it is
  // the "Lihat semua" link of the home questions (home-faq.test.ts).
  it("gives the general title and no electricity fact when the profile was not read (R5.3, R5.6)", () => {
    const html = render({ kostFacts: NO_PUBLIC_KOST_FACTS });
    expect(html).toContain(">Kost dekat kampus UPN Surabaya</h1>");
    expect(html).not.toContain("hero-fact-electricity");
    expect(html).not.toMatch(/putra|putri|campur/);
    // The count and the price from the rooms stay.
    expect(html).toContain('data-testid="hero-chip-available"');
    expect(html).toContain('data-testid="hero-starting-price"');
    expect(html).not.toContain('data-testid="catalog-faq-link"');
  });

  // public-figma-v4 Task 8 (design.md 6.2 [asumsi] (d)): below 768 px the
  // right side of the banner is hidden; the electricity fact is an item of
  // "Kenapa di sini" there, no longer a white line on the banner.
  it("keeps the price and electricity cards for 768 px and up only", () => {
    const html = render({});
    expect(html).toMatch(/data-testid="hero-facts" class="[^"]*\bhidden md:block\b/);
    expect(html).toMatch(/data-testid="hero-fact-electricity" class="[^"]*\bbg-surface\b/);
  });

  // Replaces "shows no room fact and 'Lihat semua kamar' when the rooms could
  // not be read": the banner has no button now; it keeps no pill and no price.
  it("shows no pill and no price when the rooms could not be read (R5.5, R6.5)", () => {
    const html = render({ rooms: null, kostFacts: NO_PUBLIC_KOST_FACTS });
    expect(html).toContain(">Kost dekat kampus UPN Surabaya</h1>");
    expect(html).not.toContain("hero-chip-");
    expect(html).not.toContain("hero-starting-price");
    // Nothing for the right side: neither its cards nor its box is rendered (R1.9).
    expect(html).not.toContain('data-testid="hero-facts"');
    expect(html).not.toContain("<a ");
  });

  // Replaces "keeps the electricity fact alone when no room is available".
  it("keeps the electricity fact alone, without pill or price, when no room is available (R5.2, R6.5)", () => {
    const html = render({
      rooms: [room({ status: "occupied" }), room({ code: "UJI-H5", status: "unconfirmed" })],
      kostFacts: { gender: "putri", electricityIncluded: true },
    });
    expect(html).toContain(">Kost putri dekat kampus UPN Surabaya</h1>");
    expect(html).toContain('data-testid="hero-fact-electricity"');
    expect(html).not.toContain('data-testid="hero-chip-available"');
    expect(html).not.toContain('data-testid="hero-starting-price"');
  });

  it("leaves the price out when the only available rooms are simulated or unpriced (Q1)", () => {
    const html = render({
      rooms: [room({ isDataSimulated: true }), room({ code: "UJI-H6", isStatusSimulated: true }), room({ code: "UJI-H7", monthlyPrice: null })],
    });
    expect(html).toContain("3 kamar tersedia");
    expect(html).not.toContain("hero-starting-price");
  });

  // Replaces "is a navy sign board with pictograms, one accent button, and no
  // drawing" (public-redesign R1.4, R1.7, R1.8).
  it("is a blue banner with a yellow pill, decorative shapes hidden from screen readers, and no button (R2.4, R5.1)", () => {
    const html = render({});
    // public-figma-v4 Task 21: test id "hero-sign" renamed "hero-banner"; the
    // absence of the old navy class is checked for every public file in
    // design-tokens.test.ts.
    expect(html).toMatch(/data-testid="hero-banner" class="[^"]*\bbg-primary\b/);
    expect(html).not.toContain("hero-available-cta");
    expect(html).not.toContain("hero-whatsapp");
    expect(html).not.toContain("<button");
    // The yellow sits only on the blue pill, with ink text and no edge.
    expect(count(html, "bg-accent")).toBe(1);
    expect(html).toMatch(/data-testid="hero-chip-available" class="[^"]*bg-accent[^"]*text-ink/);
    // Every decorative shape (circles, house icons, the bolt box) is aria-hidden.
    expect(html).not.toMatch(/<span class="pointer-events-none[^"]*"(?![^>]*aria-hidden)/);
    expect(count(html, 'aria-hidden="true" class="pointer-events-none')).toBe(3);
    // The text column on blue takes the white focus ring.
    expect(html).toMatch(/class="on-primary relative space-y-3"/);
  });

  // public-figma-v4 Task 8 replaced "keeps the FAQ link white and underlined
  // on the banner when the electricity fact is absent": the banner has no
  // FAQ link of its own now, with or without the electricity fact; only the
  // electricity card (768 px and up) keeps its link to /biaya-dan-aturan.
  it("has no FAQ link of its own on the banner, with or without the electricity fact", () => {
    expect(render({ kostFacts: NO_PUBLIC_KOST_FACTS })).not.toContain('href="/biaya-dan-aturan"');
    expect(count(render({}), 'href="/biaya-dan-aturan"')).toBe(1);
  });

  // Replaces "uses the ask-manager anchor when no WhatsApp number is set":
  // the banner has no WhatsApp link at all now (it moved to the header and,
  // on a phone, to the ask block and later the bottom bar).
  it("never links to WhatsApp", () => {
    expect(render({})).not.toContain("wa.me");
  });
});

describe("catalogue page source (R1.12)", () => {
  const read = (file: string) => stripComments(readFileSync(path.join(webRoot, file), "utf8"));

  // public-figma-v4 Task 8 (design.md 7.2): the FAQ entries themselves
  // replace the FAQ count, in the same Promise.all (was "… and FAQ count side
  // by side").
  it("allows a blocking route and reads rooms, profile, and FAQ entries side by side", () => {
    const page = read("app/(public)/page.tsx");
    expect(page).toMatch(/export const instant = false;/);
    expect(page).toMatch(
      /await Promise\.all\(\[\s*readCatalogRooms\(\),\s*loadPublicKostFacts\(\),\s*readCatalogFaqEntries\(\),?\s*\]\)/,
    );
    expect(page).not.toContain("readCatalogFaqLinkShown");
    expect(page).toMatch(/faqEntries === null \? \[\] : pickKostFacts\(HOME_FACT_TOPICS, faqEntries, kostFacts\.electricityIncluded\)/);
    expect(page).toContain("<HomeFaq entries={faqEntries}");
  });

  it("computes the starting price from the rooms already read, with no other read (public-figma-v4 R6.1)", () => {
    const page = read("app/(public)/page.tsx");
    // public-figma-v4 Task 10: one value for the banner and the bottom bar.
    expect(page).toContain("const startingPrice = startingMonthlyPrice(rooms);");
    expect(page.match(/startingMonthlyPrice\(/g)).toHaveLength(1);
    expect(page.match(/startingPrice=\{startingPrice\}/g)).toHaveLength(2);
  });

  it("renders the opening without Suspense", () => {
    const hero = read("components/catalog/catalog-hero.tsx");
    expect(hero).not.toMatch(/Suspense|async function|connection\(/);
  });
});
