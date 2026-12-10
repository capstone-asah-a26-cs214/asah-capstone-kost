import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoomCardList } from "@/components/catalog/catalog-rooms";
import { StatusGrid } from "@/components/catalog/status-grid";
import { sortCatalogRooms } from "@/lib/catalog";
import type { PublicRoom } from "@/lib/server/rooms";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-figma-v4 Task 7 (R9.1–R9.6, R8.6; design.md 6.4): the "Status N
// kamar" grid and the card list of the catalogue. Replaces
// catalog-routes.test.ts (public-redesign R4): the house routes are gone (Q4),
// and the grid now carries the house grouping and "every room is shown".
// Made-up rooms; no price of Rp600 ribu.

const room = (code: string, fields: Partial<PublicRoom> = {}): PublicRoom => ({
  code,
  name: null,
  roomType: "Standar",
  monthlyPrice: 123456,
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

const renderGrid = (rooms: PublicRoom[]) => renderToStaticMarkup(createElement(StatusGrid, { rooms }));
const houses = (html: string) => [...html.matchAll(/data-testid="status-group" data-house="([a-z]+)"/g)].map((m) => m[1]);
const tiles = (html: string) =>
  [...html.matchAll(/<a [^>]*data-testid="status-tile" data-code="([^"]+)" data-status="([a-z]+)" aria-label="([^"]+)" class="([^"]+)"/g)].map(
    ([, code, status, label, className]) => ({ code, status, label, className }),
  );

describe("StatusGrid (public-figma-v4 R9)", () => {
  // Replaces "draws the front route, then the back route, each with its name
  // as an h3 and its room count" and "puts rooms without a known house last".
  it("groups every public room by house, front, back, then 'Letak belum dicatat', and drops none", () => {
    const rooms = [
      room("B-01", { houseLocation: "back" }),
      room("U-01", { houseLocation: "" as PublicRoom["houseLocation"] }),
      room("A-02", { status: "occupied" }),
      room("A-01", { status: "unconfirmed" }),
      room("U-02", { houseLocation: "samping" as PublicRoom["houseLocation"] }),
    ];
    const html = renderGrid(sortCatalogRooms(rooms));
    expect(html).toContain('id="status-kamar"');
    expect(html).toContain(">Status 5 kamar</h2>");
    expect(houses(html)).toEqual(["front", "back", "unknown"]);
    expect(html).toContain(">Rumah depan, 2 kamar</h3>");
    expect(html).toContain(">Letak belum dicatat, 2 kamar</h3>");
    expect(tiles(html).map((tile) => tile.code)).toEqual(["A-01", "A-02", "B-01", "U-01", "U-02"]);
  });

  it("renders no 'Letak belum dicatat' group when every room has a known house", () => {
    const html = renderGrid([room("A-01"), room("B-01", { houseLocation: "back" })]);
    expect(html).not.toContain("Letak belum dicatat");
    expect(houses(html)).toEqual(["front", "back"]);
  });

  it("tells each status by icon and accessible name, links to the room page, and is at least 44 x 44 px", () => {
    const html = renderGrid([
      room("A-01"),
      room("A-02", { status: "occupied" }),
      room("A-03", { status: "unconfirmed" }),
      // A status outside the list is shown as unconfirmed, never available.
      room("A-04", { status: "lain" as PublicRoom["status"] }),
    ]);
    const found = tiles(html);
    expect(found.map(({ code, status, label }) => ({ code, status, label }))).toEqual([
      { code: "A-01", status: "available", label: "Kamar A-01, tersedia" },
      { code: "A-02", status: "occupied", label: "Kamar A-02, terisi" },
      { code: "A-03", status: "unconfirmed", label: "Kamar A-03, belum terkonfirmasi" },
      { code: "A-04", status: "unconfirmed", label: "Kamar A-04, belum terkonfirmasi" },
    ]);
    for (const tile of found) expect(tile.className).toMatch(/\bmin-h-11\b.*\bmin-w-11\b/);
    expect(html).toContain('href="/kamar/A-01"');
    expect(html).toMatch(/data-code="A-01"[^>]*>.*?data-icon="check"/);
    expect(html).toMatch(/data-code="A-02"[^>]*>.*?data-icon="lock"/);
    expect(html).toMatch(/data-code="A-03"[^>]*>.*?data-icon="info"/);
  });

  it("never gives an unconfirmed tile the available colours, and gives it a dashed edge (R9.3)", () => {
    const [unconfirmed] = tiles(renderGrid([room("A-03", { status: "unconfirmed" })]));
    expect(unconfirmed.className).toContain("border-dashed");
    expect(unconfirmed.className).toContain("border-unconfirmed-line");
    expect(unconfirmed.className).not.toMatch(/available/);
  });

  it("shows the legend with the full labels of the three statuses (R9.4)", () => {
    const html = renderGrid([room("A-01")]);
    for (const label of ["Tersedia", "Terisi", "Belum terkonfirmasi"]) expect(html).toContain(`>${label}</span>`);
  });

  it("is given every public room, never the filtered list (R9.5)", () => {
    const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "catalog-rooms.tsx"), "utf8"));
    expect(source).toContain("<StatusGrid rooms={sortCatalogRooms(rooms)}");
  });
});

describe("RoomCardList (public-figma-v4 R8.6)", () => {
  // Same meaning as "loads the photos of the first three rows of the whole
  // list eagerly, across routes".
  it("loads the photos of the first three cards eagerly and the first with priority", () => {
    const photo = { id: "f", altText: null, width: 800, height: 600 };
    const html = renderToStaticMarkup(
      createElement(RoomCardList, {
        label: "Kamar tersedia",
        rooms: [
          room("A-01", { photos: [photo] }),
          room("A-02", { photos: [photo] }),
          room("B-01", { houseLocation: "back", photos: [photo] }),
          room("B-02", { houseLocation: "back", photos: [photo] }),
        ],
      }),
    );
    const loading = [...html.matchAll(/<img [^>]*loading="(eager|lazy)"/g)].map((m) => m[1]);
    expect(loading).toEqual(["eager", "eager", "eager", "lazy"]);
    expect(html.match(/<img [^>]*fetchPriority="high"/gi)).toHaveLength(1);
    expect(html).toContain('aria-label="Kamar tersedia"');
  });
});
