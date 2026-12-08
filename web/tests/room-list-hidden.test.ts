import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  INACTIVE_TITLE,
  isCatalogRoom,
  NO_CATALOG_ROOMS_TEXT,
  NOT_IN_CATALOG_TEXT,
  RoomList,
  showHiddenRoomsText,
} from "@/components/rooms/room-list";
import type { AdminRoom } from "@/lib/server/rooms";

// room-management task 18 (R12.1 to R12.4; K21, owner 8 December 2026): the
// room list shows only the catalogue rooms by default; the active drafts and
// the inactive rooms sit behind one closed <details> button, none when there
// are none. Made-up rooms.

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

const render = (rooms: AdminRoom[]) => renderToStaticMarkup(createElement(RoomList, { rooms }));

// The codes of the rows inside a piece of markup, in order.
const codes = (html: string) => [...html.matchAll(/data-testid="room-row" data-code="([^"]+)"/g)].map(([, code]) => code);

function split(html: string): { shown: string; hidden: string } {
  const start = html.indexOf("<details");
  if (start === -1) return { shown: html, hidden: "" };
  return { shown: html.slice(0, start), hidden: html.slice(start) };
}

describe("RoomList, catalogue rooms by default (R12.1 to R12.3)", () => {
  const rooms = [
    room("A-1"),
    room("A-2", { status: "occupied" }),
    room("D-1", { verificationStatus: "draft" }),
    room("X-1", { isActive: false }),
    room("X-2", { isActive: false, verificationStatus: "draft" }),
  ];
  const html = render(rooms);
  const { shown, hidden } = split(html);

  it("shows only active verified rooms outside the button, by code", () => {
    expect(codes(shown)).toEqual(["A-1", "A-2"]);
    expect(shown).toContain('aria-label="Daftar kamar"');
  });

  it("hides the active drafts, then the inactive rooms, behind one closed button that counts them", () => {
    expect(html.match(/<details/g)).toHaveLength(1);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(hidden).toContain(`<span>${showHiddenRoomsText(3)}</span>`);
    expect(showHiddenRoomsText(3)).toBe("Tampilkan kamar nonaktif (3)");
    expect(codes(hidden)).toEqual(["D-1", "X-1", "X-2"]);
    expect(hidden).toContain(NOT_IN_CATALOG_TEXT);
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
