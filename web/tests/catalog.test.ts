import { describe, expect, it } from "vitest";
import { sortCatalogRooms } from "@/lib/catalog";

// public-catalog task 3: order of the catalogue (R1.4, CP2).

const codes = (rooms: Array<{ code: string }>) => rooms.map((room) => room.code);

describe("sortCatalogRooms (R1.4, CP2)", () => {
  it("puts available rooms first, then unconfirmed, then occupied", () => {
    const rooms = [
      { code: "A-01", status: "occupied" },
      { code: "A-02", status: "unconfirmed" },
      { code: "A-03", status: "available" },
    ];
    expect(codes(sortCatalogRooms(rooms))).toEqual(["A-03", "A-02", "A-01"]);
  });

  it("orders each group by code", () => {
    const rooms = [
      { code: "D-02", status: "occupied" },
      { code: "B-10", status: "available" },
      { code: "C-01", status: "unconfirmed" },
      { code: "A-09", status: "occupied" },
      { code: "B-02", status: "available" },
      { code: "A-01", status: "unconfirmed" },
    ];
    expect(codes(sortCatalogRooms(rooms))).toEqual(["B-02", "B-10", "A-01", "C-01", "A-09", "D-02"]);
  });

  it("puts a status outside the list in the unconfirmed group, never with available rooms", () => {
    const rooms = [
      { code: "A-01", status: "available" },
      { code: "A-02", status: "occupied" },
      { code: "A-03", status: "booked" },
      { code: "A-00", status: "unconfirmed" },
    ];
    expect(codes(sortCatalogRooms(rooms))).toEqual(["A-01", "A-00", "A-03", "A-02"]);
  });

  it("keeps every room, keeps their fields, and leaves the input as it is", () => {
    const rooms = [
      { code: "B-01", status: "occupied", roomType: "Standar" },
      { code: "A-01", status: "available", roomType: "AC" },
    ];
    const before = structuredClone(rooms);
    const sorted = sortCatalogRooms(rooms);
    expect(sorted).toHaveLength(2);
    expect(sorted[0]).toBe(rooms[1]);
    expect(rooms).toEqual(before);
  });

  it("gives an empty list for no rooms", () => {
    expect(sortCatalogRooms([])).toEqual([]);
  });
});
