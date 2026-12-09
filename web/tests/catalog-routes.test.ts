import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HouseRoutes } from "@/components/catalog/catalog-rooms";
import { sortCatalogRooms } from "@/lib/catalog";
import type { PublicRoom } from "@/lib/server/rooms";

// public-redesign R4.1, R4.3, R4.6, R4.8 (design.md 5.1, 5.2): the house
// routes of the catalogue list. Made-up rooms; no price of Rp600 ribu.

const room = (code: string, fields: Partial<PublicRoom> = {}): PublicRoom => ({
  code,
  name: null,
  roomType: "Standar",
  monthlyPrice: 750000,
  facilities: ["Kasur"],
  houseLocation: "front",
  hasAc: false,
  status: "available",
  statusUpdatedAt: null,
  roomLengthM: null,
  roomWidthM: null,
  availableFrom: null,
  photos: [],
  isDataSimulated: false,
  isStatusSimulated: false,
  ...fields,
});

const render = (rooms: PublicRoom[]) =>
  renderToStaticMarkup(createElement(HouseRoutes, { rooms: sortCatalogRooms(rooms) }));
const houses = (html: string) => [...html.matchAll(/data-testid="route-group" data-house="([a-z]+)"/g)].map((m) => m[1]);
const codesIn = (html: string) => [...html.matchAll(/data-testid="room-card" data-code="([^"]+)"/g)].map((m) => m[1]);

describe("HouseRoutes (public-redesign R4)", () => {
  it("draws the front route, then the back route, each with its name as an h3 and its room count", () => {
    const html = render([
      room("B-01", { houseLocation: "back" }),
      room("A-02", { status: "occupied" }),
      room("A-01", { status: "unconfirmed" }),
    ]);
    expect(houses(html)).toEqual(["front", "back"]);
    expect(html).toMatch(/<h3 id="route-front-title"[^>]*bg-route-front[^>]*>.*Rumah depan<\/h3>/);
    expect(html).toMatch(/<h3 id="route-back-title"[^>]*bg-route-back[^>]*>.*Rumah belakang<\/h3>/);
    expect(html).toContain('data-testid="route-count" class="text-[15px] text-ink-2">2 kamar');
    // Inside a house: available, unconfirmed, occupied (R4.1).
    expect(codesIn(html)).toEqual(["A-01", "A-02", "B-01"]);
    // The line and the stops are decoration.
    expect(html).toMatch(/<span aria-hidden="true" data-testid="route-line"/);
  });

  it("shows only the route of the rooms passed in, as after the house filter (R4.5, R4.6)", () => {
    const html = render([room("B-01", { houseLocation: "back" }), room("B-02", { houseLocation: "back" })]);
    expect(houses(html)).toEqual(["back"]);
  });

  it("puts rooms without a known house last, under 'Letak belum dicatat', and drops none (R4.8)", () => {
    const rooms = [
      room("A-01"),
      room("U-01", { houseLocation: "" as PublicRoom["houseLocation"] }),
      room("B-01", { houseLocation: "back" }),
      room("U-02", { houseLocation: "samping" as PublicRoom["houseLocation"] }),
    ];
    const html = render(rooms);
    expect(houses(html)).toEqual(["front", "back", "unknown"]);
    expect(html).toMatch(/<h3 id="route-unknown-title"[^>]*bg-ink-2[^>]*>.*Letak belum dicatat<\/h3>/);
    expect(codesIn(html)).toHaveLength(rooms.length);
    expect(codesIn(html).slice(-2)).toEqual(["U-01", "U-02"]);
    // Each of those rows writes the house as "Letak belum dicatat".
    expect(html.match(/Letak belum dicatat · Tanpa AC/g)).toHaveLength(2);
  });

  it("renders no 'Letak belum dicatat' route when every room has a known house", () => {
    const html = render([room("A-01"), room("B-01", { houseLocation: "back" })]);
    expect(html).not.toContain("Letak belum dicatat");
    expect(html).not.toContain('data-house="unknown"');
  });

  it("loads the photos of the first three rows of the whole list eagerly, across routes", () => {
    const photo = { id: "f", altText: null, width: 800, height: 600 };
    const html = render([
      room("A-01", { photos: [photo] }),
      room("A-02", { photos: [photo] }),
      room("B-01", { houseLocation: "back", photos: [photo] }),
      room("B-02", { houseLocation: "back", photos: [photo] }),
    ]);
    const loading = [...html.matchAll(/<img [^>]*loading="(eager|lazy)"/g)].map((m) => m[1]);
    expect(loading).toEqual(["eager", "eager", "eager", "lazy"]);
    expect(html.match(/<img [^>]*fetchPriority="high"/gi)).toHaveLength(1);
  });
});
