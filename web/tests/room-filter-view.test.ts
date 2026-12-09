import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  APPLY_FILTER_LABEL,
  CLEAR_FILTER_LABEL,
  FILTER_FORM_TITLE,
  RoomFilterForm,
} from "@/components/catalog/room-filter-form";
import { EMPTY_ROOM_FILTER, parseRoomFilter, type RoomFilter } from "@/lib/room-filter";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-filter task 2 & responsive-public revision: static markup and
// server-component guards for the catalogue GET filter form (R2.1–R2.3, R3.3,
// R4.1–R4.4, R5.2–R5.4; F6, RP9).

const readSource = (...segments: string[]) =>
  stripComments(readFileSync(path.join(webRoot, ...segments), "utf8"));

const renderForm = (filter: RoomFilter) => renderToStaticMarkup(createElement(RoomFilterForm, { filter }));

describe("RoomFilterForm (R2.1–R2.3, R3.3, F6, RP9)", () => {
  it("renders a plain HTML GET form with segmented radios, <details>, and no Reset link when inactive", () => {
    const html = renderForm(EMPTY_ROOM_FILTER);
    expect(html).toContain("<details");
    expect(html).toContain('data-testid="mobile-filter-toggle"');
    expect(html).toContain(">Saring<");
    expect(html).toMatch(/<form\b[^>]*\baction="\/"/);
    expect(html).toMatch(/<form\b[^>]*\bmethod="get"/);
    expect(html).toContain(`aria-label="${FILTER_FORM_TITLE}"`);
    expect(html).toMatch(/<input type="radio"[^>]*name="ac"[^>]*checked=""[^>]*value=""/);
    expect(html).toMatch(/<input type="radio"[^>]*name="ac"[^>]*value="ya"/);
    expect(html).toMatch(/<input type="radio"[^>]*name="ac"[^>]*value="tidak"/);
    expect(html).toMatch(/<input type="radio"[^>]*name="rumah"[^>]*checked=""[^>]*value=""/);
    expect(html).toMatch(/<input type="radio"[^>]*name="rumah"[^>]*value="depan"/);
    expect(html).toMatch(/<input type="radio"[^>]*name="rumah"[^>]*value="belakang"/);
    expect(html).toContain('name="kmd" value="1"');
    expect(html).toContain('name="tersedia" value="1"');
    expect(html).toContain(`>${APPLY_FILTER_LABEL}</button>`);
    expect(html).not.toContain(`>${CLEAR_FILTER_LABEL}</a>`);
    expect(html).not.toContain('data-testid="active-filter-chips"');
    expect(html).not.toContain('role="note"');
  });

  it("pre-selects active filter values, shows count on summary, Reset link, and removable GET chips when active", () => {
    const html = renderForm(parseRoomFilter({ ac: "ya", kmd: "1", rumah: "belakang", tersedia: "1" }));
    expect(html).toContain("Saring · 4");
    expect(html).toMatch(/<input type="radio"[^>]*name="ac"[^>]*checked=""[^>]*value="ya"/);
    expect(html).toMatch(/<input type="radio"[^>]*name="rumah"[^>]*checked=""[^>]*value="belakang"/);
    expect(html).toMatch(/name="kmd"[^>]*checked=""/);
    expect(html).toMatch(/name="tersedia"[^>]*checked=""/);
    expect(html).toContain(`href="/"`);
    expect(html).toContain(`>${CLEAR_FILTER_LABEL}</a>`);
    expect(html).toContain('data-testid="active-filter-chips"');
    expect(html).toContain('data-testid="filter-chip-ac"');
    expect(html).toContain('data-testid="filter-chip-house"');
    expect(html).toContain('data-testid="filter-chip-privateBathroom"');
    expect(html).toContain('data-testid="filter-chip-availableOnly"');
  });

  it("is a pure Server Component with no client JS handlers, no fetch, and no wa.me link", () => {
    const source = readSource("components", "catalog", "room-filter-form.tsx");
    expect(source).not.toMatch(/"use client"|'use client'/);
    expect(source).not.toMatch(/onClick|onChange|onSubmit|useRouter|useState|fetch\(|wa\.me/);
  });
});

describe("catalogue page filter isolation (R4.1–R4.4)", () => {
  // public-redesign Task 6 split CatalogContact into CatalogAsk, CatalogBand,
  // and CatalogFooter; none of them receives searchParams.
  it("passes searchParams only to CatalogRooms, never to MostAskedRooms or the contact parts", () => {
    const page = readSource("app", "(public)", "page.tsx");
    expect(page).toContain("<CatalogRooms searchParams={searchParams} />");
    expect(page).toContain("<MostAskedRooms />");
    expect(page).toContain("<CatalogAsk />");
    expect(page).toContain("<CatalogBand />");
    expect(page).toContain("<CatalogFooter site={site} />");
    expect(page.match(/searchParams=\{searchParams\}/g)).toHaveLength(1);
  });
});
