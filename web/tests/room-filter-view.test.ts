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

// The <select> named `name` and its markup up to </select>.
const selectOf = (html: string, name: string) => html.match(new RegExp(`<select[^>]*name="${name}"[\\s\\S]*?</select>`))?.[0] ?? "";
const selectedValue = (html: string, name: string) => selectOf(html, name).match(/<option value="([^"]*)" selected="">/)?.[1];

describe("RoomFilterForm (R2.1–R2.3, R3.3, F6, RP9; public-figma-v4 R7)", () => {
  // public-figma-v4 Task 6 replaced "renders a plain HTML GET form with
  // segmented radios, <details>, and no Reset link when inactive": native
  // selects with visible labels instead of radio segments, the "Cari kamar"
  // names, and <details> open by default without an active filter (FV4).
  it("renders a plain HTML GET form with labelled native selects, an open <details>, and no Reset link when inactive", () => {
    const html = renderForm(EMPTY_ROOM_FILTER);
    expect(html).toMatch(/<details[^>]*\bopen=""/);
    expect(html).toContain('data-testid="mobile-filter-toggle"');
    expect(html).toContain(">Cari kamar<");
    expect(html).toMatch(/<form\b[^>]*\baction="\/"/);
    expect(html).toMatch(/<form\b[^>]*\bmethod="get"/);
    expect(html).toContain(`aria-label="${FILTER_FORM_TITLE}"`);
    // public-figma-v4 Task 21 (owner, 11 December 2026): the hidden title is an
    // h2, so no heading level is skipped after the banner H1 (Lighthouse
    // heading-order).
    expect(html).toContain(`<h2 class="sr-only">${FILTER_FORM_TITLE}</h2>`);
    expect(html).not.toMatch(/<h3\b/);
    expect(html).not.toContain('type="radio"');
    for (const [name, id, label, values] of [
      ["ac", "filter-ac", "Pendingin", ["", "ya", "tidak"]],
      ["rumah", "filter-rumah", "Rumah", ["", "depan", "belakang"]],
      ["kmd", "filter-kmd", "Kamar mandi", ["", "1", "luar"]],
    ] as const) {
      expect(html, name).toContain(`<label for="${id}"`);
      expect(html, name).toContain(`>${label}</label>`);
      expect(selectOf(html, name), name).toContain(`id="${id}"`);
      expect([...selectOf(html, name).matchAll(/<option value="([^"]*)"/g)].map((m) => m[1]), name).toEqual([...values]);
      expect(selectedValue(html, name), name).toBe("");
    }
    expect(html).toContain('name="tersedia" value="1"');
    expect(html).toContain(`>${APPLY_FILTER_LABEL}</button>`);
    expect(html).not.toContain(`>${CLEAR_FILTER_LABEL}</a>`);
    expect(html).not.toContain('data-testid="active-filter-chips"');
    expect(html).not.toContain('role="note"');
  });

  it("has no room-type select and no Semua/Tersedia/AC/Non-AC chip row (public-figma-v4 R7.1, R7.6)", () => {
    const html = renderForm(EMPTY_ROOM_FILTER);
    expect(html.match(/<select/g)).toHaveLength(3);
    expect(html).not.toMatch(/name="(tipe|type|roomType)"/);
    expect(html).not.toMatch(/Tipe kamar/i);
  });

  // Same meaning as before with selects: values pre-selected, count on the
  // summary, Reset link, removable GET chips; <details> starts closed.
  it("pre-selects active filter values, shows count on summary, Reset link, and removable GET chips when active", () => {
    const html = renderForm(parseRoomFilter({ ac: "ya", kmd: "1", rumah: "belakang", tersedia: "1" }));
    expect(html).toContain("Cari kamar · 4");
    expect(html).not.toMatch(/<details[^>]*\bopen=""/);
    expect(selectedValue(html, "ac")).toBe("ya");
    expect(selectedValue(html, "rumah")).toBe("belakang");
    expect(selectedValue(html, "kmd")).toBe("1");
    expect(html).toMatch(/name="tersedia"[^>]*checked=""/);
    expect(html).toContain(`href="/"`);
    expect(html).toContain(`>${CLEAR_FILTER_LABEL}</a>`);
    expect(html).toContain('data-testid="active-filter-chips"');
    expect(html).toContain('data-testid="filter-chip-ac"');
    expect(html).toContain('data-testid="filter-chip-house"');
    expect(html).toContain('data-testid="filter-chip-privateBathroom"');
    expect(html).toContain('data-testid="filter-chip-availableOnly"');
  });

  it("disables the rotation transition of the phone filter chevron under reduced motion", () => {
    const html = renderForm(EMPTY_ROOM_FILTER);
    const summary = html.match(/<summary[^>]*data-testid="mobile-filter-toggle"[\s\S]*?<\/summary>/)?.[0] ?? "";
    const chevron = summary.match(/<svg[^>]*data-icon="chevron-down"[^>]*>/)?.[0] ?? "";
    expect(chevron).toContain("group-open:rotate-180");
    expect(chevron).toContain("motion-reduce:transition-none");
  });

  it("is a pure Server Component with no client JS handlers, no fetch, and no wa.me link", () => {
    const source = readSource("components", "catalog", "room-filter-form.tsx");
    expect(source).not.toMatch(/"use client"|'use client'/);
    expect(source).not.toMatch(/onClick|onChange|onSubmit|useRouter|useState|fetch\(|wa\.me/);
  });
});

describe("catalogue page filter isolation (R4.1–R4.4)", () => {
  // public-redesign Task 6 split CatalogContact into CatalogAsk, CatalogBand,
  // and CatalogFooter; public-figma-v4 Task 9 split CatalogBand into
  // SiteLocation and CatalogShare and added SurveyInvite; Task 10 removed
  // CatalogAsk and added HomeBottomBar. None of them
  // receives searchParams.
  it("passes searchParams only to CatalogRooms, never to MostAskedRooms or the contact parts", () => {
    const page = readSource("app", "(public)", "page.tsx");
    expect(page).toContain("<CatalogRooms searchParams={searchParams} />");
    expect(page).toContain("<MostAskedRooms />");
    expect(page).not.toContain("<CatalogAsk");
    expect(page).toMatch(/<HomeBottomBar\s+startingPrice=\{startingPrice\}/);
    // public-figma-v4 Task 16: the share card spans the 12 desktop columns.
    expect(page).toContain('<CatalogShare className="md:col-span-2 lg:col-span-12" />');
    expect(page).toMatch(/<SiteLocation\s+site=\{site\}\s+wideMap\s+className=/);
    expect(page).toMatch(/<SurveyInvite\s+entry=\{pickSurveyEntry\(faqEntries\)\}/);
    expect(page).toContain("<CatalogFooter site={site} chatbotEnabled={getConfig().mlBaseUrl !== null} />");
    expect(page.match(/searchParams=\{searchParams\}/g)).toHaveLength(1);
  });
});
