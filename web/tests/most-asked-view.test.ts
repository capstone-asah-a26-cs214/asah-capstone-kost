import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MOST_ASKED_FAILED_TEXT,
  MOST_ASKED_LOADING_TEXT,
  MOST_ASKED_TITLE,
  MOST_ASKED_LOADING_CLASS,
  MostAskedLoading,
  MostAskedView,
  RANK_LABEL,
} from "@/components/catalog/most-asked-rooms";
import { formatClickPeriod, SIMULATED_SHORT_LABEL } from "@/lib/room-format";
import type { MostAskedRooms } from "@/lib/server/whatsapp-clicks";

// popular-rooms task 3 (P3 to P6): the section "Paling banyak ditanyakan"
// rendered on its own, for its three states. The labels are the ones
// getMostAskedRooms carries (T47); they are written here again so a change
// in either place shows.

const SOURCE_LABEL = "Jumlah klik tombol WhatsApp di katalog ini";
const COUNT_LABEL = "klik tombol WhatsApp";
const EMPTY_MESSAGE = "Belum ada klik tombol WhatsApp pada periode ini.";
const PERIOD = { start: "2026-10-25", end: "2026-11-23", days: 30 };

// The words the section must never use, in text or in aria-label and title
// (R2.2), compared without case.
const BANNED = ["sewa", "penyewa", "peminat", "diminati", "terlaris", "best seller", "favorit", "populer"];

function result(rooms: MostAskedRooms["rooms"]): MostAskedRooms {
  return {
    state: rooms.length > 0 ? "ranked" : "empty",
    rooms,
    period: PERIOD,
    sourceLabel: SOURCE_LABEL,
    countLabel: COUNT_LABEL,
    emptyMessage: EMPTY_MESSAGE,
  };
}

// 5, 5, 3 clicks: ranks 1, 1, 3 (project-foundation 16.4).
const RANKED = result([
  { rank: 1, code: "UJI-A1", name: "Kamar depan", roomType: "Standar", whatsappClicks: 5, isSimulated: false },
  { rank: 1, code: "UJI-S1", name: null, roomType: "Besar", whatsappClicks: 5, isSimulated: true },
  { rank: 3, code: "UJI-C1", name: null, roomType: "Ekonomi", whatsappClicks: 3, isSimulated: false },
]);
const EMPTY = result([]);

const render = (props: Parameters<typeof MostAskedView>[0]) => renderToStaticMarkup(createElement(MostAskedView, props));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
// The sentence with the source and the period, as one line of text.
const sourceText = (html: string) =>
  (html.match(/data-testid="most-asked-source"[^>]*>(.*?)<\/p>/)?.[1] ?? "").replace(/<[^>]+>/g, "");
const attributes = (html: string) =>
  [...html.matchAll(/\b(?:aria-label|title)="([^"]*)"/g)].map(([, value]) => value);

function bannedIn(html: string): string[] {
  const haystack = [text(html), ...attributes(html)].join(" ").toLowerCase();
  return BANNED.filter((word) => haystack.includes(word));
}

describe("MostAskedView with rooms (CP1; R1.2 to R1.7)", () => {
  const html = render({ result: RANKED });

  it("has the title, and the source with the period in time elements (R1.2, R1.3)", () => {
    expect(html).toContain(`>${MOST_ASKED_TITLE}</h2>`);
    expect(sourceText(html)).toBe(`${SOURCE_LABEL}, ${formatClickPeriod(PERIOD)}.`);
    expect(sourceText(html)).toBe(`${SOURCE_LABEL}, 25\u00A0Okt–23\u00A0Nov 2026 (30 hari, WIB).`);
    expect(html).toContain('<time dateTime="2026-10-25">25\u00A0Okt</time>');
    expect(html).toContain('<time dateTime="2026-11-23">23\u00A0Nov 2026</time>');
  });

  it("puts each date of a period across a new year in its own time element (P2)", () => {
    const crossing = render({ result: { ...RANKED, period: { start: "2026-12-28", end: "2027-01-26", days: 30 } } });
    expect(sourceText(crossing)).toBe(`${SOURCE_LABEL}, 28\u00A0Des 2026–26\u00A0Jan 2027 (30 hari, WIB).`);
    expect(crossing).toContain('<time dateTime="2026-12-28">28\u00A0Des 2026</time>');
    expect(crossing).toContain('<time dateTime="2027-01-26">26\u00A0Jan 2027</time>');
  });

  it("lists the rooms of the result in the same order, with their rank and clicks (CP1; R1.4, R1.5)", () => {
    const rows = [...html.matchAll(/data-testid="most-asked-room" data-code="([^"]+)" data-rank="(\d+)"/g)];
    expect(rows.map(([, code, rank]) => [code, rank])).toEqual([
      ["UJI-A1", "1"],
      ["UJI-S1", "1"],
      ["UJI-C1", "3"],
    ]);
    expect([...html.matchAll(/data-testid="most-asked-clicks"[^>]*>([^<]*)</g)].map(([, value]) => value)).toEqual([
      `5 ${COUNT_LABEL}`,
      `5 ${COUNT_LABEL}`,
      `3 ${COUNT_LABEL}`,
    ]);
    expect(html.match(new RegExp(`<span class="sr-only">${RANK_LABEL} </span>`, "g"))).toHaveLength(3);
    expect(html).toContain("<ol");
  });

  it("makes each row a link to its room page (R1.6)", () => {
    expect([...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href)).toEqual([
      "/kamar/UJI-A1",
      "/kamar/UJI-S1",
      "/kamar/UJI-C1",
    ]);
  });

  // public-figma-v4 R13.4 (Task 9): a comma like the other cards, no " · ".
  it("writes the type and the name split by a comma, or the type alone", () => {
    expect(text(html)).toContain("Standar, Kamar depan");
    expect(text(html)).toContain("Besar");
    expect(text(html)).not.toContain("Besar,");
    expect(text(html)).not.toContain("·");
  });

  it("labels only the simulated room (R5.6)", () => {
    const labels = [...html.matchAll(/data-testid="simulated-label"[^>]*>([^<]*)</g)];
    expect(labels.map(([, value]) => value)).toEqual([SIMULATED_SHORT_LABEL]);
    const simulatedRow = html.slice(html.indexOf('data-code="UJI-S1"'), html.indexOf('data-code="UJI-C1"'));
    expect(simulatedRow).toContain('data-testid="simulated-label"');
  });

  it("shows no price, photo, or status pill (R1.7)", () => {
    expect(html).not.toMatch(/Rp|<img|data-status|Tersedia|Terisi|terkonfirmasi/);
    expect(html).not.toContain(EMPTY_MESSAGE);
  });
});

describe("MostAskedView without clicks (CP4; R3.1)", () => {
  const html = render({ result: EMPTY });

  it("says there were no clicks, with the title, the source, and the period, and no list", () => {
    expect(html).toContain(`>${MOST_ASKED_TITLE}</h2>`);
    expect(text(html)).toContain(EMPTY_MESSAGE);
    expect(sourceText(html)).toBe(`${SOURCE_LABEL}, ${formatClickPeriod(PERIOD)}.`);
    expect(html).not.toContain("<ol");
    expect(html).not.toContain('data-testid="most-asked-room"');
    expect(html).not.toContain(MOST_ASKED_FAILED_TEXT);
  });
});

describe("MostAskedView when the result could not be read (CP4; R4.2, P6)", () => {
  const html = render({ failed: true });

  it("says so in the section, with a reload link, and never the empty message or the period", () => {
    expect(html).toContain(`>${MOST_ASKED_TITLE}</h2>`);
    expect(html).toContain('role="alert"');
    expect(text(html)).toContain(MOST_ASKED_FAILED_TEXT);
    expect(html).toContain('href="/"');
    expect(text(html)).toContain("Muat ulang");
    expect(html).not.toContain(EMPTY_MESSAGE);
    expect(html).not.toContain(SOURCE_LABEL);
    expect(html).not.toContain("<time");
    expect(html).not.toContain("<ol");
  });
});

describe("MostAskedLoading (R4.1, P3)", () => {
  // public-figma-v4 Task 17 (design.md 9.3 (f)) replaced "a bare status
  // paragraph": a white card holding the still v4 loading line.
  it("is a status message in a white card, with a still loading icon", () => {
    const html = renderToStaticMarkup(createElement(MostAskedLoading));
    expect(html).toMatch(new RegExp(`^<div data-testid="most-asked-loading" class="${MOST_ASKED_LOADING_CLASS.replace(/[[\]]/g, "\\$&")}">`));
    expect(MOST_ASKED_LOADING_CLASS.split(" ")).toEqual(expect.arrayContaining(["min-h-32", "bg-surface", "shadow-card"]));
    expect(html).toMatch(new RegExp(`<p role="status" class="[^"]*">.*${MOST_ASKED_LOADING_TEXT}</p>`));
    expect(html).toContain('data-icon="loading"');
    expect(html).not.toMatch(/animate-/);
  });

  it("keeps room where the final card goes, less than the card without clicks (Lighthouse CLS, 8 December 2026)", () => {
    // public-redesign R6.4: the side column places both the final card and
    // the loading view, so neither picks a grid cell of its own.
    expect(MOST_ASKED_LOADING_CLASS).not.toMatch(/(md|lg):(row|col)-/);
    // min-h-32 = 128 px < about 146 px, the card without clicks in its wide
    // 8/12 cell at 1280 px (public-figma-v4 Task 7, log-1896; was min-h-44
    // = 176 px < 189 px in the side column of public-redesign Task 6).
    expect(MOST_ASKED_LOADING_CLASS).toMatch(/(^| )min-h-32( |$)/);
    expect(MOST_ASKED_LOADING_CLASS).not.toMatch(/(md|lg):min-h-/);
  });
});

describe("the words of the section (CP3; R2.1, R2.2)", () => {
  it.each([
    ["with rooms", render({ result: RANKED })],
    ["without clicks", render({ result: EMPTY })],
    ["failed", render({ failed: true })],
    ["loading", renderToStaticMarkup(createElement(MostAskedLoading))],
  ])("uses none of the banned words %s, in text or in aria-label and title", (_state, html) => {
    expect(bannedIn(html)).toEqual([]);
  });

  it("finds a banned word in an attribute, so the check itself works", () => {
    expect(bannedIn('<a aria-label="Kamar POPULER">x</a>')).toEqual(["populer"]);
    expect(bannedIn('<a title="Diminati">x</a>')).toEqual(["diminati"]);
  });
});
