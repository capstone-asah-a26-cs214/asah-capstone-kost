import { describe, expect, it } from "vitest";
import {
  CARD_FACILITY_LIMIT,
  cardFacilityText,
  groupRoomsByHouse,
  HOUSE_GROUP_LABELS,
  houseLabel,
  roomsInfoCountText,
  sortCatalogRooms,
  startingMonthlyPrice,
} from "@/lib/catalog";

// public-catalog task 3: order of the catalogue (R1.4, CP2).

const codes = (rooms: Array<{ code: string }>) => rooms.map((room) => room.code);

// public-figma-v4 Task 18 (design.md 9.4 (a)): occupied and unconfirmed rooms
// are named apart; an unconfirmed room is never counted as occupied.
describe("roomsInfoCountText (public-figma-v4 Task 18)", () => {
  it("names both counts apart when both are there", () => {
    expect(roomsInfoCountText(3, 2)).toBe("3 kamar terisi dan 2 kamar belum terkonfirmasi saat ini.");
  });

  it("names only the occupied rooms when none is unconfirmed", () => {
    expect(roomsInfoCountText(4, 0)).toBe("4 kamar terisi saat ini.");
  });

  it("never calls an unconfirmed room occupied", () => {
    const text = roomsInfoCountText(0, 2);
    expect(text).toBe("2 kamar belum terkonfirmasi saat ini.");
    expect(text).not.toContain("terisi");
  });

  it("is null when there is no room to count", () => {
    expect(roomsInfoCountText(0, 0)).toBeNull();
  });
});

// public-figma-v4 R6 (design.md 7.1, Q1 default). Synthetic prices only
// (123456, 234567, 345678), never a real price or the interview rate.
describe("startingMonthlyPrice (public-figma-v4 R6.1, R6.2, R6.5)", () => {
  const priced = (fields: {
    status?: string;
    monthlyPrice?: number | null;
    isDataSimulated?: boolean;
    isStatusSimulated?: boolean;
  }) => ({
    status: "available",
    monthlyPrice: 234567,
    isDataSimulated: false,
    isStatusSimulated: false,
    ...fields,
  });

  it("is null when the rooms could not be read or there are none", () => {
    expect(startingMonthlyPrice(null)).toBeNull();
    expect(startingMonthlyPrice([])).toBeNull();
  });

  it("is null when every room is occupied or unconfirmed, whatever their prices", () => {
    expect(
      startingMonthlyPrice([
        priced({ status: "occupied", monthlyPrice: 123456 }),
        priced({ status: "unconfirmed", monthlyPrice: 123456 }),
        priced({ status: "unknown-status", monthlyPrice: 123456 }),
      ]),
    ).toBeNull();
  });

  it("skips a missing, zero, negative, or non-finite price", () => {
    expect(
      startingMonthlyPrice([
        priced({ monthlyPrice: null }),
        priced({ monthlyPrice: 0 }),
        priced({ monthlyPrice: -123456 }),
        priced({ monthlyPrice: Number.NaN }),
        priced({ monthlyPrice: Number.POSITIVE_INFINITY }),
      ]),
    ).toBeNull();
  });

  it("skips rooms with simulated data or a simulated status", () => {
    expect(startingMonthlyPrice([priced({ monthlyPrice: 123456, isDataSimulated: true })])).toBeNull();
    expect(startingMonthlyPrice([priced({ monthlyPrice: 123456, isStatusSimulated: true })])).toBeNull();
  });

  it("gives the lowest valid price of the available real rooms in a mixed list", () => {
    expect(
      startingMonthlyPrice([
        priced({ monthlyPrice: 345678 }),
        priced({ status: "occupied", monthlyPrice: 100000 }),
        priced({ status: "unconfirmed", monthlyPrice: 110000 }),
        priced({ monthlyPrice: 120000, isDataSimulated: true }),
        priced({ monthlyPrice: 0 }),
        priced({ monthlyPrice: 234567 }),
        priced({ monthlyPrice: null }),
      ]),
    ).toBe(234567);
  });
});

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

// public-catalog task 5: the facilities of a card (C3, C17).
describe("cardFacilityText (C3, C17)", () => {
  const labels = ["Kasur", "Lemari", "Meja", "Kursi", "Wi-Fi", "Kipas angin", "Rak buku"];

  it("shows at most four labels", () => {
    expect(CARD_FACILITY_LIMIT).toBe(4);
  });

  it("is null for a room without facilities, so the card leaves the line out", () => {
    expect(cardFacilityText([])).toBeNull();
  });

  it("lists one to four facilities as they are", () => {
    expect(cardFacilityText(["Kasur"])).toBe("Kasur");
    expect(cardFacilityText(labels.slice(0, 4))).toBe("Kasur, Lemari, Meja, Kursi");
  });

  it("counts the rest after four", () => {
    expect(cardFacilityText(labels.slice(0, 5))).toBe("Kasur, Lemari, Meja, Kursi, dan 1 lainnya");
    expect(cardFacilityText(labels)).toBe("Kasur, Lemari, Meja, Kursi, dan 3 lainnya");
  });
});

// public-redesign R4.1, R4.6, R4.8 (design.md 5.1): the house routes.
describe("groupRoomsByHouse (public-redesign R4)", () => {
  type Row = { code: string; status: string; houseLocation: unknown };
  const row = (code: string, houseLocation: unknown, status = "available"): Row => ({ code, status, houseLocation });

  it("puts the front house first, then the back house, keeping the catalogue order inside each", () => {
    const rooms = sortCatalogRooms([
      row("B-02", "back", "occupied"),
      row("A-03", "front", "occupied"),
      row("B-01", "back"),
      row("A-02", "front", "unconfirmed"),
      row("A-01", "front"),
    ]);
    const groups = groupRoomsByHouse(rooms);
    expect(groups.map((group) => group.house)).toEqual(["front", "back"]);
    expect(codes(groups[0].rooms)).toEqual(["A-01", "A-02", "A-03"]);
    expect(codes(groups[1].rooms)).toEqual(["B-01", "B-02"]);
  });

  it("keeps the input order inside a group, whatever it is", () => {
    const groups = groupRoomsByHouse([row("Z", "front"), row("A", "front")]);
    expect(codes(groups[0].rooms)).toEqual(["Z", "A"]);
  });

  it("leaves empty groups out, and gives nothing for no rooms", () => {
    expect(groupRoomsByHouse([row("B-01", "back")]).map((group) => group.house)).toEqual(["back"]);
    expect(groupRoomsByHouse([])).toEqual([]);
  });

  it("puts rooms with an empty or unknown house in a last group and drops none (R4.8)", () => {
    const rooms = [
      row("U-1", ""),
      row("A-01", "front"),
      row("U-2", null),
      row("U-3", undefined),
      row("B-01", "back"),
      row("U-4", "samping"),
    ];
    const groups = groupRoomsByHouse(rooms);
    expect(groups.map((group) => group.house)).toEqual(["front", "back", "unknown"]);
    expect(codes(groups[2].rooms)).toEqual(["U-1", "U-2", "U-3", "U-4"]);
    expect(groups.reduce((sum, group) => sum + group.rooms.length, 0)).toBe(rooms.length);
  });

  it("has no unknown group when every room has a known house", () => {
    const groups = groupRoomsByHouse([row("A-01", "front"), row("B-01", "back")]);
    expect(groups.some((group) => group.house === "unknown")).toBe(false);
  });

  it("names every house, and 'Letak belum dicatat' for an empty or unknown value", () => {
    expect(houseLabel("front")).toBe("Rumah depan");
    expect(houseLabel("back")).toBe("Rumah belakang");
    for (const value of ["", null, undefined, "samping", 3]) {
      expect(houseLabel(value)).toBe("Letak belum dicatat");
    }
    expect(HOUSE_GROUP_LABELS).toEqual({ front: "Rumah depan", back: "Rumah belakang", unknown: "Letak belum dicatat" });
  });
});
