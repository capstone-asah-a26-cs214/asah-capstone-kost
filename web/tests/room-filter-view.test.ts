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

// room-filter task 2: static markup and server-component guards for the
// catalogue GET filter form (R2.1–R2.3, R3.3, R4.1–R4.4, R5.2–R5.4; F6).

const readSource = (...segments: string[]) =>
  stripComments(readFileSync(path.join(webRoot, ...segments), "utf8"));

const renderForm = (filter: RoomFilter) => renderToStaticMarkup(createElement(RoomFilterForm, { filter }));

describe("RoomFilterForm (R2.1–R2.3, R3.3, F6)", () => {
  it("renders a plain HTML GET form to / with Indonesian controls and no reset link when inactive", () => {
    const html = renderForm(EMPTY_ROOM_FILTER);
    expect(html).toMatch(/<form\b[^>]*\baction="\/"/);
    expect(html).toMatch(/<form\b[^>]*\bmethod="get"/);
    expect(html).toContain(`aria-label="${FILTER_FORM_TITLE}"`);
    expect(html).toContain('name="ac"');
    expect(html).toContain('name="rumah"');
    expect(html).toContain('name="kmd" value="1"');
    expect(html).toContain('name="tersedia" value="1"');
    expect(html).toContain(`>${APPLY_FILTER_LABEL}</button>`);
    expect(html).not.toContain(CLEAR_FILTER_LABEL);
    expect(html).not.toContain('role="note"');
  });

  it("pre-selects active filter values and shows the reset link to / when active", () => {
    const html = renderForm(parseRoomFilter({ ac: "ya", kmd: "1", rumah: "belakang", tersedia: "1" }));
    expect(html).toMatch(/<option value="ya" selected=""/);
    expect(html).toMatch(/<option value="belakang" selected=""/);
    expect(html).toMatch(/name="kmd"[^>]*checked=""/);
    expect(html).toMatch(/name="tersedia"[^>]*checked=""/);
    expect(html).toContain(`href="/"`);
    expect(html).toContain(`>${CLEAR_FILTER_LABEL}</a>`);
  });

  it("is a pure Server Component with no client JS handlers, no fetch, and no wa.me link", () => {
    const source = readSource("components", "catalog", "room-filter-form.tsx");
    expect(source).not.toMatch(/"use client"|'use client'/);
    expect(source).not.toMatch(/onClick|onChange|onSubmit|useRouter|useState|fetch\(|wa\.me/);
  });
});

describe("catalogue page filter isolation (R4.1–R4.4)", () => {
  it("passes searchParams only to CatalogRooms, never to MostAskedRooms or CatalogContact", () => {
    const page = readSource("app", "(public)", "page.tsx");
    expect(page).toContain("<CatalogRooms searchParams={searchParams} />");
    expect(page).toContain("<MostAskedRooms />");
    expect(page).toContain("<CatalogContact />");
  });
});
