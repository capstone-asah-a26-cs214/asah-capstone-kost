import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoomCard } from "@/components/catalog/room-card";
import { RoomStatus } from "@/components/catalog/room-status";
import {
  SIMULATED_DATA_LABEL,
  SIMULATED_SHORT_LABEL,
  SIMULATED_STATUS_LABEL,
  UNCONFIRMED_NOTE,
} from "@/lib/room-format";
import type { PublicRoom } from "@/lib/server/rooms";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-catalog task 5: the catalogue card and the status of a public room
// (R1.2, R1.3, R1.5, R1.11, R2.5, R2.7, R3.7, R6.1, R7.4, R7.11; C2, C3, C4,
// C17; CP1), with the owner's changes of 24 November 2026 (task 9a): the
// short date, one "Simulasi" label, and no status note on an unconfirmed
// card. Made-up rooms; no price of Rp600 ribu (R6.3).

const room = (fields: Partial<PublicRoom> = {}): PublicRoom => ({
  code: "UJI-K1",
  name: null,
  roomType: "Standar",
  monthlyPrice: 750000,
  facilities: ["Kasur", "Lemari"],
  houseLocation: "front",
  hasAc: true,
  status: "available",
  statusUpdatedAt: "2026-11-22T03:00:00.000Z",
  roomLengthM: null,
  roomWidthM: null,
  availableFrom: null,
  photos: [{ id: "foto-1", altText: null, width: 1600, height: 1200 }],
  isDataSimulated: false,
  isStatusSimulated: false,
  ...fields,
});

const render = (value: PublicRoom, eager = true) => renderToStaticMarkup(createElement(RoomCard, { room: value, eager }));
// The visible text of the markup, tags removed.
const textOf = (html: string) => html.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");

describe("RoomCard (R1.2, R1.3)", () => {
  it("is one link to the room page with the code, type, price, house, AC, date, and facilities", () => {
    const html = render(room({ name: "Kamar sudut" }));
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a [^>]*href="\/kamar\/UJI-K1"/);
    const text = textOf(html);
    expect(html).toMatch(/<span data-testid="card-code"[^>]*>UJI-K1<\/span>/);
    expect(text).toContain("Standar, Kamar sudut");
    expect(text).toContain("Rp750.000 per bulan");
    // public-figma-v4 Task 7: AC moved from the facts line to a chip.
    expect(text).toContain("Rumah depan, Diperbarui 22\u00A0Nov");
    expect(html).toMatch(/<li data-testid="card-ac"[^>]*>AC<\/li>/);
    expect(text).not.toContain("November");
    // The facts line and the type line are separated by commas only (owner,
    // 10 December 2026; the type line since public-redesign R6.1, Task 12a).
    const facts = html.match(/<p data-testid="card-facts"[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
    expect(facts).not.toBe("");
    expect(textOf(facts)).not.toContain("·");
    expect(text).toContain("Kasur, Lemari");
  });

  // public-figma-v4 Task 7 replaced "is a row: photo, navy code plate with
  // the pill, type, facts, price in ink, then facilities" (design.md 6.3):
  // the photo on top with the pill and a white code plate over it, then the
  // title, type, facts, chips, the blue price, and the soft "Lihat kamar",
  // which is part of the one card link, not a second link.
  it("is a v4 card: photo with the pill and a white code plate over it, title, type, facts, chips, blue price, soft 'Lihat kamar'", () => {
    const html = render(room());
    const plate = html.match(/<span data-testid="card-code" class="([^"]*)"/)?.[1] ?? "";
    for (const name of ["absolute", "bg-surface", "text-primary"]) {
      expect(plate.split(" ")).toContain(name);
    }
    // public-figma-v4 Task 21: the absence of the old navy plate class is now
    // checked once for every public file (design-tokens.test.ts); the code is
    // marked translate="no" on the plate and in the title.
    const title = '>Kamar <span translate="no">UJI-K1</span></h3>';
    expect(html).toMatch(/<span data-testid="card-code" class="[^"]*" translate="no">UJI-K1<\/span>/);
    const at = (needle: string) => html.indexOf(needle);
    expect(at("<img")).toBeLessThan(at("<span data-status="));
    expect(at("<span data-status=")).toBeLessThan(at('data-testid="card-code"'));
    expect(at('data-testid="card-code"')).toBeLessThan(at(title));
    expect(at(title)).toBeGreaterThan(-1);
    expect(at(title)).toBeLessThan(at('data-testid="card-type"'));
    expect(at('data-testid="card-type"')).toBeLessThan(at('data-testid="card-facts"'));
    expect(at('data-testid="card-facts"')).toBeLessThan(at('data-testid="card-chips"'));
    expect(at('data-testid="card-facilities"')).toBeLessThan(at('data-testid="card-price"'));
    const price = html.match(/<p data-testid="card-price"[^>]*><span class="([^"]*)"/)?.[1] ?? "";
    expect(price.split(" ")).toContain("text-primary");
    const go = html.match(/<span data-testid="card-go" class="([^"]*)">Lihat kamar<\/span>/)?.[1] ?? "";
    expect(go.split(" ")).toEqual(expect.arrayContaining(["bg-primary-soft", "text-primary-strong", "min-h-11"]));
    expect(html).not.toMatch(/text-accent|bg-accent/);
    const chips = html.match(/<ul data-testid="card-chips"[\s\S]*?<\/ul>/)?.[0] ?? "";
    const chipClasses = [...chips.matchAll(/<li data-testid="card-[a-z]+" class="([^"]*)"/g)].map((m) => m[1].split(" "));
    expect(chipClasses.length).toBeGreaterThanOrEqual(2);
    for (const classes of chipClasses) expect(classes).toEqual(expect.arrayContaining(["bg-primary-soft", "text-primary-strong"]));
    // Photo on top on a phone; photo on the left from 1024 px, 260 px wide
    // until 1279 px and 340 px from 1280 px (public-figma-v4 Task 16, Figma
    // 72:533; was 340 px from 1024 px).
    const card = html.match(/<a [^>]*class="([^"]*)"/)?.[1] ?? "";
    expect(card).toContain("flex-col");
    expect(card).toContain("lg:grid-cols-[260px_minmax(0,1fr)]");
    expect(card).toContain("xl:grid-cols-[340px_minmax(0,1fr)]");
  });

  // Same meaning; AC is now a chip, so the house stands alone in the facts.
  it("writes 'Letak belum dicatat' for an empty or unknown house (public-redesign R4.8)", () => {
    for (const houseLocation of ["", "samping"]) {
      const html = render(room({ houseLocation: houseLocation as PublicRoom["houseLocation"], statusUpdatedAt: null }));
      expect(html).toMatch(/<p data-testid="card-facts"[^>]*>Letak belum dicatat<\/p>/);
      expect(textOf(html)).not.toContain("undefined");
    }
  });

  it("writes the short WIB date in a time element with the full date as its title (R1.11)", () => {
    const html = render(room({ status: "occupied", statusUpdatedAt: "2026-11-22T17:00:00.000Z" }));
    expect(html).toMatch(
      /<time data-testid="status-date" dateTime="2026-11-22T17:00:00\.000Z" title="23 November 2026">Diperbarui 23\u00A0Nov<\/time>/,
    );
  });

  it("leaves the date and its separator out when an available room has no stored time (R2.3)", () => {
    const html = render(room({ statusUpdatedAt: null }));
    expect(html).toMatch(/<p data-testid="card-facts"[^>]*>Rumah depan<\/p>/);
    expect(textOf(html)).not.toContain("Diperbarui");
  });

  // public-figma-v4 Task 7: the v4 sizes and the plain `photo` ground (R8.7)
  // instead of the 96/176 px sizes and the stripes.
  it("shows the thumbnail with its stored size, responsive sizes attribute, photo ground, and alternative text (R7.4; responsive-public R5.1)", () => {
    const html = render(room());
    expect(html).toMatch(/<img[^>]*alt="Foto kamar UJI-K1"/);
    expect(html).toMatch(/<img[^>]*src="\/foto\/UJI-K1\/foto-1\/thumb\.webp"/);
    expect(html).toMatch(/<img[^>]*width="1600"[^>]*height="1200"/);
    // Task 16: 260 px at 1024-1279 px (was 340 px from 1024 px).
    expect(html).toMatch(
      /<img[^>]*sizes="\(min-width: 1280px\) 340px, \(min-width: 1024px\) 260px, \(min-width: 768px\) 45vw, 100vw"/,
    );
    expect(html).toMatch(/<img[^>]*class="[^"]*\bbg-photo\b/);
    const placeholder = render(room({ photos: [] }));
    expect(placeholder).toMatch(/data-testid="photo-placeholder" class="[^"]*bg-photo text-photo-ink/);
  });

  it("loads the photo lazily only after the first three cards (C2)", () => {
    expect(render(room(), true)).toMatch(/<img[^>]*loading="eager"/);
    expect(render(room(), false)).toMatch(/<img[^>]*loading="lazy"/);
  });

  it("asks for the photo of the first card first, and only that one (Lighthouse audit, 8 December 2026)", () => {
    const first = renderToStaticMarkup(createElement(RoomCard, { room: room(), eager: true, priority: true }));
    expect(first).toMatch(/<img[^>]*fetchPriority="high"/i);
    expect(first).toMatch(/<img[^>]*loading="eager"/);
    expect(render(room(), true)).not.toMatch(/fetchPriority/i);
    const source = stripComments(readFileSync(path.join(webRoot, "components/catalog/catalog-rooms.tsx"), "utf8"));
    expect(source).toContain("priority={at === 0}");
  });

  it("shows a stand-in box when the room has no photo (R2.7)", () => {
    const html = render(room({ photos: [] }));
    expect(html).not.toContain("<img");
    expect(textOf(html)).toContain("Foto belum tersedia");
  });

  it("says Harga belum tersedia, without a number, when the price is empty (R2.5)", () => {
    const text = textOf(render(room({ monthlyPrice: null })));
    expect(text).toContain("Harga belum tersedia");
    expect(text).not.toMatch(/Rp\d/);
  });

  it("writes AC once, from hasAc only (room-management R11.9)", () => {
    for (const hasAc of [true, false]) {
      // public-figma-v4 Task 7: written once, as the AC chip (the text runs
      // into the neighbouring chips once tags are removed, so count in the
      // markup between tags).
      const html = render(room({ hasAc, facilities: ["Kasur"] }));
      expect((html.match(/>[^<]*\bAC\b[^<]*</g) ?? []).length).toBe(1);
      expect(render(room({ hasAc, facilities: ["Kasur"] }))).toMatch(
        new RegExp(`<li data-testid="card-ac"[^>]*>${hasAc ? "AC" : "Tanpa AC"}</li>`),
      );
    }
  });

  it("shows four facilities and counts the rest (C3)", () => {
    const text = textOf(render(room({ facilities: ["Kasur", "Lemari", "Meja", "Kursi", "Wi-Fi", "Rak buku"] })));
    expect(text).toContain("Kasur, Lemari, Meja, Kursi, dan 2 lainnya");
    expect(text).not.toContain("Wi-Fi");
  });

  it("gives a simulated room one small Simulasi label next to its code, without the explanation (R6.1)", () => {
    for (const fields of [
      { isDataSimulated: true },
      { isStatusSimulated: true },
      { isDataSimulated: true, isStatusSimulated: true },
    ]) {
      const html = render(room(fields));
      expect(html.match(/data-testid="simulated-label"/g)).toHaveLength(1);
      expect(html).toMatch(/UJI-K1<\/span>.*<span data-testid="simulated-label"[^>]*>Simulasi<\/span><\/p>/);
      const text = textOf(html);
      expect(text).toContain(SIMULATED_SHORT_LABEL);
      expect(text).not.toContain(SIMULATED_DATA_LABEL);
      expect(text).not.toContain(SIMULATED_STATUS_LABEL);
    }
    expect(render(room())).not.toContain('data-testid="simulated-label"');
  });
});

describe("an unconfirmed card never looks available (R1.5, CP1, C4)", () => {
  it("has no Tersedia, no check icon, no available colours, and no date", () => {
    const html = render(room({ status: "unconfirmed" }));
    const text = textOf(html);
    expect(html).toContain('data-status="unconfirmed"');
    expect(text).not.toContain("Tersedia");
    expect(text).not.toContain("Diperbarui");
    expect(html).not.toContain('data-icon="check"');
    expect(html).not.toContain("available");
  });

  it("writes its status once, as the pill label, and not again in the facts line (R1.11, C4)", () => {
    const html = render(room({ status: "unconfirmed" }));
    const text = textOf(html);
    expect(text.match(/Belum terkonfirmasi/g)).toHaveLength(1);
    expect(text).not.toContain(UNCONFIRMED_NOTE);
    expect(html).toMatch(/<p data-testid="card-facts"[^>]*>Rumah depan<\/p>/);
  });

  // public-catalog R2.14 (C25): the area, only when both length and width are
  // recorded; since public-figma-v4 Task 7 it is the first chip, not part of
  // the facts line.
  it("shows the area as the first chip when the size is recorded", () => {
    const html = render(room({ roomLengthM: 3, roomWidthM: 4, statusUpdatedAt: null }));
    expect(html).toMatch(/<ul data-testid="card-chips"[^>]*><li data-testid="card-area"[^>]*>12 m²<\/li>/);
    expect(textOf(render(room({ roomLengthM: 2.5, roomWidthM: 3 })))).toContain("7,5 m²");
  });

  it.each([
    [null, null],
    [3, null],
    [null, 4],
  ])("shows no area and no placeholder when the size is %s x %s", (length, width) => {
    const html = render(room({ roomLengthM: length, roomWidthM: width }));
    expect(html).not.toContain("card-area");
    expect(textOf(html)).not.toMatch(/m²|belum/i);
  });

  it("shows a status outside the list as unconfirmed", () => {
    const html = render(room({ status: "booked" as PublicRoom["status"] }));
    expect(html).toContain('data-status="unconfirmed"');
    expect(textOf(html)).toContain("Belum terkonfirmasi");
    expect(textOf(html)).not.toContain("Diperbarui");
  });
});

describe("RoomStatus (R1.11, R2.3, R2.4, C4)", () => {
  const status = (value: string, at: string | null) =>
    textOf(renderToStaticMarkup(createElement(RoomStatus, { status: value, statusUpdatedAt: at })));

  it("writes the label and the note as text for every status", () => {
    expect(status("available", "2026-11-22T16:59:00.000Z")).toBe("TersediaDiperbarui 22 November 2026");
    expect(status("occupied", "2026-11-22T17:00:00.000Z")).toBe("TerisiDiperbarui 23 November 2026");
    expect(status("unconfirmed", "2026-11-22T03:00:00.000Z")).toBe(`Belum terkonfirmasi${UNCONFIRMED_NOTE}`);
  });

  it("shows no date when an available room has no stored time (R2.3)", () => {
    expect(status("available", null)).toBe("Tersedia");
  });
});

describe("no WhatsApp on a card (R3.7)", () => {
  it("room-card.tsx has no wa.me link and sends no beacon", () => {
    const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "room-card.tsx"), "utf8"));
    expect(source).not.toMatch(/wa\.me|whatsapp|sendBeacon/i);
  });
});
