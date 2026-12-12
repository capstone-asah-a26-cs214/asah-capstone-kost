import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// panel-figma-v4 Task 9: an active row holds RoomRowStatus, a client component
// that calls the panel's Server Action and refreshes through the App Router.
// A server render needs neither; both are stood in for here.
vi.mock("@/app/pengelola/(panel)/actions", () => ({ setRoomStatusAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/pengelola/kamar" }));
import {
  DRAFTS_TITLE,
  emptyFilterText,
  INACTIVE_TITLE,
  isCatalogRoom,
  NO_CATALOG_ROOMS_TEXT,
  NOT_IN_CATALOG_TEXT,
  RoomList,
  SHOW_ALL_ROOMS_TEXT,
  showHiddenRoomsText,
} from "@/components/rooms/room-list";
import type { AdminRoom } from "@/lib/server/rooms";
import type { RoomStatus } from "@/lib/schemas/room";

// room-management task 18 (R12.1 to R12.4; K21, owner 8 December 2026) and
// panel-figma-v4 Task 8 (R10.3, R10.5, R10.7, R10.8; [turunan PF22]): the room
// list shows the catalogue rooms, filtered by the status chips; the active
// drafts and the inactive rooms sit behind one closed <details> button, are
// never filtered, and show none when there are none. Made-up rooms.

function room(code: string, overrides: Partial<AdminRoom> = {}): AdminRoom {
  return {
    code,
    name: null,
    roomType: "Standar",
    monthlyPrice: 700_000,
    roomLengthM: null,
    roomWidthM: null,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    status: "available",
    statusUpdatedAt: null,
    availableFrom: null,
    verificationStatus: "verified",
    isActive: true,
    dataSource: "manager",
    statusSource: "manager",
    photos: [],
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const render = (rooms: AdminRoom[], filter: RoomStatus | null = null) =>
  renderToStaticMarkup(createElement(RoomList, { rooms, filter }));

// The codes of the rows inside a piece of markup, in order.
const codes = (html: string) => [...html.matchAll(/data-testid="room-row" data-code="([^"]+)"/g)].map(([, code]) => code);

function split(html: string): { shown: string; hidden: string } {
  const start = html.indexOf("<details");
  if (start === -1) return { shown: html, hidden: "" };
  return { shown: html.slice(0, start), hidden: html.slice(start) };
}

const ROOMS = [
  room("A-1"),
  room("A-2", { status: "occupied" }),
  room("A-3", { status: "unconfirmed" }),
  room("D-1", { verificationStatus: "draft" }),
  room("X-1", { isActive: false }),
  room("X-2", { isActive: false, verificationStatus: "draft", status: "occupied" }),
];

describe("RoomList, catalogue rooms by default (R12.1 to R12.3; panel-figma-v4 R10.5)", () => {
  const html = render(ROOMS);
  const { shown, hidden } = split(html);

  it("shows only active verified rooms outside the button, by code", () => {
    expect(codes(shown)).toEqual(["A-1", "A-2", "A-3"]);
    expect(shown).toContain('aria-label="Daftar kamar"');
  });

  it("hides the active drafts under 'Kamar draf', then the inactive rooms, behind one closed button that counts them", () => {
    expect(html.match(/<details/g)).toHaveLength(1);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(hidden).toContain(`<span>${showHiddenRoomsText(3)}</span>`);
    expect(showHiddenRoomsText(3)).toBe("Tampilkan kamar nonaktif (3)");
    expect(codes(hidden)).toEqual(["D-1", "X-1", "X-2"]);
    expect(hidden).toContain(NOT_IN_CATALOG_TEXT);
    expect(hidden).toContain(`>${DRAFTS_TITLE}</h2>`);
    expect(hidden).toContain(`>${INACTIVE_TITLE}</h2>`);
    expect(hidden.indexOf('data-code="D-1"')).toBeLessThan(hidden.indexOf(INACTIVE_TITLE));
  });

  it("has no button when every room is in the catalogue (R12.3)", () => {
    const only = render([room("A-1"), room("A-2")]);
    expect(only).not.toContain("<details");
    expect(only).not.toContain("Tampilkan kamar nonaktif");
    expect(only).not.toContain(NO_CATALOG_ROOMS_TEXT);
    expect(codes(only)).toEqual(["A-1", "A-2"]);
  });

  it("says there is no catalogue room yet, and still offers the button, when every room is hidden (R12.4)", () => {
    const none = render([room("D-1", { verificationStatus: "draft" }), room("X-1", { isActive: false })]);
    const parts = split(none);
    expect(parts.shown).toContain(NO_CATALOG_ROOMS_TEXT);
    expect(codes(parts.shown)).toEqual([]);
    expect(parts.hidden).toContain(`<span>${showHiddenRoomsText(2)}</span>`);
  });

  it("uses the public rule: active and verified", () => {
    expect(isCatalogRoom(room("A"))).toBe(true);
    expect(isCatalogRoom(room("D", { verificationStatus: "draft" }))).toBe(false);
    expect(isCatalogRoom(room("X", { isActive: false }))).toBe(false);
  });
});

describe("RoomList with a status filter (panel-figma-v4 R10.3, R10.5, R10.8)", () => {
  it("keeps only the catalogue rooms of that status, and never filters the drafts or the inactive rooms", () => {
    for (const [status, expected] of [
      ["available", ["A-1"]],
      ["occupied", ["A-2"]],
      ["unconfirmed", ["A-3"]],
    ] as const) {
      const { shown, hidden } = split(render(ROOMS, status));
      expect(codes(shown)).toEqual(expected);
      expect(codes(hidden)).toEqual(["D-1", "X-1", "X-2"]);
      expect(hidden).toContain(`<span>${showHiddenRoomsText(3)}</span>`);
    }
  });

  it("says when the filter leaves no room and links back to every room", () => {
    const html = render([room("A-1"), room("D-1", { verificationStatus: "draft", status: "occupied" })], "occupied");
    const { shown, hidden } = split(html);
    expect(codes(shown)).toEqual([]);
    expect(shown).toContain(emptyFilterText("occupied"));
    expect(emptyFilterText("occupied")).toBe("Tidak ada kamar katalog berstatus terisi.");
    expect(emptyFilterText("unconfirmed")).toBe("Tidak ada kamar katalog berstatus belum terkonfirmasi.");
    expect(shown).toMatch(new RegExp(`href="/pengelola/kamar"[^>]*>${SHOW_ALL_ROOMS_TEXT}</a>`));
    expect(shown).not.toContain(NO_CATALOG_ROOMS_TEXT);
    // The draft of that status stays behind the button.
    expect(codes(hidden)).toEqual(["D-1"]);
  });
});

describe("a row of the room list (panel-figma-v4 R10.7, R11.13; [turunan PF12, PF22])", () => {
  const html = render(ROOMS);
  const row = (code: string) => {
    const start = html.indexOf(`data-testid="room-row" data-code="${code}"`);
    const next = html.indexOf('data-testid="room-row"', start + 1);
    return html.slice(start, next === -1 ? undefined : next);
  };

  it("has one row link to the edit page, not prefetched, with no control inside it", () => {
    const links = [...html.matchAll(/<a([^>]*)data-testid="room-row-link"([^>]*)>([\s\S]*?)<\/a>/g)];
    expect(links).toHaveLength(ROOMS.length);
    for (const [, before, after, inner] of links) {
      expect(`${before}${after}`).toMatch(/href="\/pengelola\/kamar\/[^"]+"/);
      expect(inner).not.toMatch(/<button|role="radio|<input|<a /);
    }
    // next/link without prefetch renders no data attribute; the source keeps
    // prefetch={false} on both links of a row.
  });

  it("shows the code, the facts, and the price in the link, and the status segment outside it", () => {
    const a1 = row("A-1");
    expect(a1).toContain(">A-1</span>");
    expect(a1).toContain("Standar · Tanpa AC · depan");
    expect(a1).toMatch(/role="radiogroup" aria-label="Status kamar A-1"/);
    const link = a1.slice(a1.indexOf('data-testid="room-row-link"'), a1.indexOf("</a>"));
    expect(link).not.toContain("radiogroup");
  });

  it("renders the segment disabled until JavaScript runs, with the stored status checked (R11.13)", () => {
    const a2 = row("A-2");
    const radios = [...a2.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([tag]) => tag);
    expect(radios).toHaveLength(3);
    for (const radio of radios) expect(radio).toContain("disabled");
    expect(a2).toMatch(/data-status="occupied" aria-checked="true"/);
  });

  it("gives an inactive room its status pill, not a segment", () => {
    const x1 = row("X-1");
    expect(x1).not.toContain("radiogroup");
    expect(x1).toContain("Tersedia");
  });

  it("hides the wide edit icon from screen readers and the tab order, so a row has one link for them", () => {
    const icons = [...html.matchAll(/<a[^>]*aria-hidden="true"[^>]*tabindex="-1"[^>]*>/g)];
    expect(icons).toHaveLength(ROOMS.length);
  });

  // From 1200 px since K20 ([turunan PF27]); 1024 px before.
  it("keeps the column titles from 1200 px away from screen readers", () => {
    expect(html).toMatch(/<div aria-hidden="true" data-testid="room-list-columns" class="hidden [^"]*min-\[1200px\]:grid/);
  });

  it("starts every column class of a row at the same width, so no width mixes the card and the columns ([turunan PF27])", () => {
    expect(html).toContain("min-[1200px]:grid-cols-");
    expect(html).not.toMatch(/\slg:/);
  });
});
