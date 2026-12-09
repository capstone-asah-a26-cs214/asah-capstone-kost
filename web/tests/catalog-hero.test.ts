import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CatalogHero, type CatalogHeroProps } from "@/components/catalog/catalog-hero";
import { NO_PUBLIC_KOST_FACTS } from "@/lib/server/public-kost-facts";
import type { PublicRoom } from "@/lib/server/rooms";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-refresh revision 1 (R1.1a, R1.3, R1.4, R1.7, R1.9, R1.12): the
// catalogue opening is plain server markup built from data the page has
// already read, so the title and the facts have their final values in the
// first HTML and no space is kept for content that comes later. Made-up rooms
// only; no price of Rp600 ribu.

const room = (fields: Partial<PublicRoom>): PublicRoom => ({
  code: "UJI-H1",
  name: null,
  roomType: "Standar",
  monthlyPrice: 750000,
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

const ALL_FACT_ROOMS = [
  room({ code: "UJI-H1", hasAc: true, houseLocation: "front" }),
  room({ code: "UJI-H2", hasAc: false, houseLocation: "back" }),
];

const render = (props: Partial<CatalogHeroProps>) =>
  renderToStaticMarkup(
    createElement(CatalogHero, {
      rooms: ALL_FACT_ROOMS,
      kostFacts: { gender: "putra", electricityIncluded: true },
      faqLinkShown: true,
      whatsappUrl: "https://wa.me/620000000000?text=uji",
      ...props,
    }),
  );

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe("CatalogHero, final values in one render (R1.1a, R1.12)", () => {
  it("shows the gendered title once and all four facts, with one link to /biaya-dan-aturan", () => {
    const html = render({});
    expect(count(html, "<h1")).toBe(1);
    expect(html).toContain(">Kost putra dekat kampus UPN Surabaya</h1>");
    expect(html).not.toContain(">Kost dekat kampus UPN Surabaya</h1>");
    for (const id of ["hero-chip-available", "hero-fact-electricity", "hero-chip-ac", "hero-chip-houses"]) {
      expect(html).toContain(`data-testid="${id}"`);
    }
    expect(html).toContain("2 kamar tersedia");
    // R1.2a: the electricity fact carries the only link; no FAQ link besides.
    expect(count(html, 'href="/biaya-dan-aturan"')).toBe(1);
    expect(html).not.toContain('data-testid="catalog-faq-link"');
    expect(html).toContain('href="/?tersedia=1#kamar"');
  });

  it("keeps no reserved space for the title or the facts (R1.9)", () => {
    const html = render({});
    expect(html).not.toContain("min-h-[2lh]");
    expect(html).not.toContain("min-h-[166px]");
  });

  it("gives the general title and no electricity fact when the profile was not read (R1.3, R1.4, R1.9)", () => {
    const html = render({ kostFacts: NO_PUBLIC_KOST_FACTS });
    expect(html).toContain(">Kost dekat kampus UPN Surabaya</h1>");
    expect(html).not.toContain("hero-fact-electricity");
    expect(html).not.toMatch(/putra|putri|campur/);
    // Facts from the rooms stay; the FAQ link of kost-faq R3.4 comes back.
    expect(html).toContain('data-testid="hero-chip-available"');
    expect(html).toContain('data-testid="catalog-faq-link"');
  });

  it("shows no room fact and 'Lihat semua kamar' when the rooms could not be read (R1.7, R1.12)", () => {
    const html = render({ rooms: null, kostFacts: NO_PUBLIC_KOST_FACTS, faqLinkShown: false });
    expect(html).toContain(">Lihat semua kamar</a>");
    expect(html).toContain('href="#kamar"');
    expect(html).not.toContain("hero-chip-");
    // Nothing to list: neither the list nor its box is rendered (R1.9).
    expect(html).not.toContain('data-testid="hero-chips"');
    expect(html).not.toContain('data-testid="hero-facts"');
  });

  it("keeps the electricity fact alone when no room is available", () => {
    const html = render({ rooms: [room({ status: "occupied" })], kostFacts: { gender: "putri", electricityIncluded: true } });
    expect(html).toContain(">Kost putri dekat kampus UPN Surabaya</h1>");
    expect(html).toContain(">Lihat semua kamar</a>");
    expect(html).toContain('data-testid="hero-fact-electricity"');
    expect(html).not.toContain('data-testid="hero-chip-available"');
  });

  it("is a navy sign board with pictograms, one accent button, and no drawing (public-redesign R1.4, R1.7, R1.8)", () => {
    const html = render({});
    expect(html).toContain('data-testid="hero-sign"');
    expect(html).toMatch(/data-testid="hero-sign" class="on-sign [^"]*\bbg-sign\b/);
    // No two-house drawing, no Langit field, no scroll motion class.
    expect(html).not.toContain("hero-houses");
    expect(html).not.toContain("hero-backdrop");
    expect(html).not.toContain("bg-backdrop");
    // One pictogram per fact, hidden from screen readers.
    for (const icon of ["check", "bolt", "snowflake", "houses"]) {
      expect(count(html, `data-icon="${icon}"`), icon).toBe(1);
    }
    expect(count(html, 'class="flex h-9 w-9 shrink-0')).toBe(4);
    expect(html).not.toMatch(/<span class="flex h-9 w-9[^"]*"(?![^>]*aria-hidden="true")[^>]*>/);
    // Exactly one accent background, with ink text and an ink edge.
    expect(count(html, "bg-accent ")).toBe(1);
    expect(html).toMatch(/data-testid="hero-available-cta" class="[^"]*border-2 border-ink bg-accent [^"]*text-ink/);
    // The link on the board is white and underlined.
    expect(html).toMatch(/data-testid="hero-electricity-faq-link" class="[^"]*text-surface underline/);
  });

  it("keeps the FAQ link white on the board when the electricity fact is absent", () => {
    const html = render({ kostFacts: NO_PUBLIC_KOST_FACTS });
    expect(html).toMatch(/data-testid="catalog-faq-link" class="[^"]*text-surface underline/);
  });

  it("uses the ask-manager anchor when no WhatsApp number is set (R1.10)", () => {
    const html = render({ whatsappUrl: null });
    expect(html).toContain('data-testid="hero-whatsapp-fallback"');
    expect(html).not.toContain("wa.me");
  });
});

describe("catalogue page source (R1.12)", () => {
  const read = (file: string) => stripComments(readFileSync(path.join(webRoot, file), "utf8"));

  it("allows a blocking route and reads rooms, profile, and FAQ count side by side", () => {
    const page = read("app/(public)/page.tsx");
    expect(page).toMatch(/export const instant = false;/);
    expect(page).toMatch(
      /await Promise\.all\(\[\s*readCatalogRooms\(\),\s*loadPublicKostFacts\(\),\s*readCatalogFaqLinkShown\(\),?\s*\]\)/,
    );
  });

  it("renders the opening without Suspense", () => {
    const hero = read("components/catalog/catalog-hero.tsx");
    expect(hero).not.toMatch(/Suspense|async function|connection\(/);
  });
});
