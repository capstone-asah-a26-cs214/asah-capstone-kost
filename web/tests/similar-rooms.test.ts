import { describe, expect, it } from "vitest";
import { PRIVATE_BATHROOM_LABEL } from "@/lib/room-filter";
import { availableRoomsFallback, type SimilarRoomFacts, similarRooms, wantsSimilarRooms } from "@/lib/similar-rooms";

// catalog-reach task 7 (R4; CR3, CR4): "Kamar lain yang mirip" as a fixed
// rule. Made-up rooms and prices.

function room(code: string, fields: Partial<SimilarRoomFacts> = {}): SimilarRoomFacts {
  return {
    code,
    status: "available",
    hasAc: true,
    houseLocation: "front",
    monthlyPrice: 1_000_000,
    facilities: [PRIVATE_BATHROOM_LABEL],
    isDataSimulated: false,
    isStatusSimulated: false,
    ...fields,
  };
}

const BASE = room("X-1", { status: "occupied" });

describe("which pages show the section (R4.1, R4.7)", () => {
  it("only an occupied or unconfirmed room, or a status outside the list", () => {
    expect(wantsSimilarRooms("occupied")).toBe(true);
    expect(wantsSimilarRooms("unconfirmed")).toBe(true);
    expect(wantsSimilarRooms("tersedia")).toBe(true);
    expect(wantsSimilarRooms("available")).toBe(false);
  });
});

describe("similarRooms (R4.2, R4.3)", () => {
  it("keeps only available, real rooms with the same AC and ensuite bathroom, never the room itself", () => {
    const rooms = [
      BASE,
      room("A-1"),
      room("B-1", { status: "occupied" }),
      room("B-2", { status: "unconfirmed" }),
      room("C-1", { hasAc: false }),
      room("C-2", { facilities: ["Kasur"] }),
      room("D-1", { isDataSimulated: true }),
      room("D-2", { isStatusSimulated: true }),
    ];
    expect(similarRooms(BASE, rooms).map((item) => item.code)).toEqual(["A-1"]);
  });

  it("matches a room without an ensuite bathroom with others without one", () => {
    const base = room("X-2", { status: "unconfirmed", facilities: [] });
    const rooms = [room("A-1"), room("A-2", { facilities: ["Kasur"] })];
    expect(similarRooms(base, rooms).map((item) => item.code)).toEqual(["A-2"]);
  });

  it("orders the same house first, then the smallest price gap, then code, at most 3", () => {
    const rooms = [
      room("Z-9", { houseLocation: "back", monthlyPrice: 1_000_000 }),
      room("F-3", { monthlyPrice: 1_300_000 }),
      room("F-2", { monthlyPrice: 900_000 }),
      room("F-1", { monthlyPrice: 1_100_000 }),
      room("F-0", { monthlyPrice: null }),
    ];
    expect(similarRooms(BASE, rooms).map((item) => item.code)).toEqual(["F-1", "F-2", "F-3"]);
    expect(similarRooms(BASE, rooms, 10).map((item) => item.code)).toEqual(["F-1", "F-2", "F-3", "F-0", "Z-9"]);
  });

  it("uses house and code when the room itself has no price (CR4)", () => {
    const base = room("X-3", { status: "occupied", monthlyPrice: null });
    const rooms = [room("B-2", { monthlyPrice: 5 }), room("B-1", { monthlyPrice: 9_000_000 }), room("A-9", { houseLocation: "back" })];
    expect(similarRooms(base, rooms).map((item) => item.code)).toEqual(["B-1", "B-2", "A-9"]);
  });

  it("gives an empty list when nothing matches (R4.5)", () => {
    expect(similarRooms(BASE, [BASE, room("B-1", { status: "occupied" })])).toEqual([]);
  });
});

describe("availableRoomsFallback (R4.8–R4.11; CR15)", () => {
  it("keeps available, real rooms of any AC or bathroom, never the room itself", () => {
    const rooms = [
      BASE,
      room("A-1", { hasAc: false, facilities: [] }),
      room("A-2", { houseLocation: "back" }),
      room("B-1", { status: "occupied" }),
      room("B-2", { status: "unconfirmed" }),
      room("D-1", { isDataSimulated: true }),
      room("D-2", { isStatusSimulated: true }),
    ];
    expect(availableRoomsFallback(BASE, rooms).map((item) => item.code)).toEqual(["A-1", "A-2"]);
  });

  it("orders the cheapest first, then code, rooms without a price last, at most 3", () => {
    const rooms = [
      room("C-1", { monthlyPrice: null }),
      room("B-2", { monthlyPrice: 900_000 }),
      room("B-1", { monthlyPrice: 900_000 }),
      room("A-9", { monthlyPrice: 1_500_000 }),
      room("A-1", { monthlyPrice: 700_000, hasAc: false }),
    ];
    expect(availableRoomsFallback(BASE, rooms).map((item) => item.code)).toEqual(["A-1", "B-1", "B-2"]);
    expect(availableRoomsFallback(BASE, rooms, 10).map((item) => item.code)).toEqual(["A-1", "B-1", "B-2", "A-9", "C-1"]);
  });

  it("gives an empty list when no room is available at all (R4.11)", () => {
    expect(availableRoomsFallback(BASE, [BASE, room("B-1", { status: "occupied" }), room("B-2", { status: "unconfirmed" })])).toEqual([]);
  });
});
