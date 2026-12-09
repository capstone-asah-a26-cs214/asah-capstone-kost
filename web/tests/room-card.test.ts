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
    expect(text).toContain("Standar · Kamar sudut");
    expect(text).toContain("Rp750.000 per bulan");
    expect(text).toContain("Rumah depan · AC · Diperbarui 22\u00A0Nov");
    expect(text).not.toContain("November");
    expect(text).toContain("Kasur, Lemari");
  });

  it("puts the code on a plate across the bottom edge of the photo, and the price in ink (public-refresh R2.3, R3.5)", () => {
    const html = render(room());
    const plate = html.match(/<span data-testid="card-code" class="([^"]*)"/)?.[1] ?? "";
    for (const name of ["absolute", "bottom-0", "translate-y-1/2", "bg-surface", "border-card-line", "text-ink", "shadow-front"]) {
      expect(plate.split(" ")).toContain(name);
    }
    // The plate sits inside the photo box, after the status pill.
    expect(html.indexOf('data-testid="card-code"')).toBeGreaterThan(html.indexOf("<img"));
    expect(html.indexOf('data-testid="card-code"')).toBeLessThan(html.indexOf('data-testid="card-price"'));
    const price = html.match(/<p data-testid="card-price"><span class="([^"]*)"/)?.[1] ?? "";
    expect(price.split(" ")).toContain("text-ink");
    expect(html).not.toMatch(/text-accent/);
  });

  it("writes the short WIB date in a time element with the full date as its title (R1.11)", () => {
    const html = render(room({ status: "occupied", statusUpdatedAt: "2026-11-22T17:00:00.000Z" }));
    expect(html).toMatch(
      /<time data-testid="status-date" dateTime="2026-11-22T17:00:00\.000Z" title="23 November 2026">Diperbarui 23\u00A0Nov<\/time>/,
    );
  });

  it("leaves the date and its separator out when an available room has no stored time (R2.3)", () => {
    const text = textOf(render(room({ statusUpdatedAt: null })));
    expect(text).toContain("Rumah depan · AC");
    expect(text).not.toContain("Diperbarui");
    expect(text).not.toMatch(/AC ·/);
  });

  it("shows the thumbnail with its stored size, responsive sizes attribute, placeholder pattern background, and alternative text (R7.4; responsive-public R5.1)", () => {
    const html = render(room());
    expect(html).toMatch(/<img[^>]*alt="Foto kamar UJI-K1"/);
    expect(html).toMatch(/<img[^>]*src="\/foto\/UJI-K1\/foto-1\/thumb\.webp"/);
    expect(html).toMatch(/<img[^>]*width="1600"[^>]*height="1200"/);
    expect(html).toMatch(/<img[^>]*sizes="[^"]*\(min-width: 1024px\)/);
    expect(html).toMatch(/<img[^>]*class="[^"]*--color-placeholder-a/);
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
    expect(source).toContain("priority={index === 0}");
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
      const text = textOf(render(room({ hasAc, facilities: ["Kasur"] })));
      expect((text.match(/\bAC\b/g) ?? []).length).toBe(1);
      expect(text).toContain(hasAc ? "· AC ·" : "· Tanpa AC ·");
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
    expect(html).toMatch(/<p data-testid="card-facts"[^>]*>Rumah depan · AC<\/p>/);
  });

  // public-catalog R2.14 (C25): the area after the AC label, only when both
  // length and width are recorded.
  it("shows the area in the facts line when the size is recorded", () => {
    const html = render(room({ roomLengthM: 3, roomWidthM: 4, statusUpdatedAt: null }));
    expect(html).toMatch(/<p data-testid="card-facts"[^>]*>Rumah depan · AC · <span data-testid="card-area">12 m²<\/span><\/p>/);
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
