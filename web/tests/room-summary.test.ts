import { describe, expect, it } from "vitest";
import { ROOM_STATUSES, VERIFICATION_STATUSES } from "@/lib/schemas/room";
import { type AdminRoom, summarizeCatalogRooms, summarizeRooms } from "@/lib/server/rooms";

// Task 35, requirements 7.7 and 7.10, T37: the dashboard summary as a pure
// function. The emulator test rooms-admin.test.ts checks it against the
// catalogue read of the same collection.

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
    status: "unconfirmed",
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

// Every combination of status, verification, and activity, `copies` times
// each, in a fixed order.
function combinations(copies: number): AdminRoom[] {
  const rooms: AdminRoom[] = [];
  let n = 0;
  for (let copy = 0; copy < copies; copy += 1) {
    for (const status of ROOM_STATUSES) {
      for (const verificationStatus of VERIFICATION_STATUSES) {
        for (const isActive of [true, false]) {
          n += 1;
          rooms.push(room(`K-${n}`, { status, verificationStatus, isActive }));
        }
      }
    }
  }
  return rooms;
}

const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
const publicCount = (rooms: AdminRoom[]) =>
  rooms.filter((r) => r.isActive && r.verificationStatus === "verified").length;

describe("summarizeRooms (7.7, 7.10, T37)", () => {
  it("is all zero for no rooms", () => {
    expect(summarizeRooms([])).toEqual({
      total: 0,
      byStatus: { available: 0, occupied: 0, unconfirmed: 0 },
      drafts: 0,
    });
  });

  it("counts active rooms only, drafts included, with drafts as their own number", () => {
    expect(summarizeRooms(combinations(1))).toEqual({
      total: 6,
      byStatus: { available: 2, occupied: 2, unconfirmed: 2 },
      drafts: 3,
    });
  });

  it.each([1, 2, 3, 5])("keeps the sums for %i copies of every combination", (copies) => {
    const rooms = combinations(copies);
    const summary = summarizeRooms(rooms);
    expect(sum(summary.byStatus)).toBe(summary.total);
    expect(summary.total - summary.drafts).toBe(publicCount(rooms));
    expect(summary.total).toBe(rooms.filter((r) => r.isActive).length);
  });

  it("keeps the sums for every prefix of a mixed list", () => {
    const rooms = combinations(2);
    for (let length = 0; length <= rooms.length; length += 1) {
      const part = rooms.slice(0, length);
      const summary = summarizeRooms(part);
      expect(sum(summary.byStatus)).toBe(summary.total);
      expect(summary.total - summary.drafts).toBe(publicCount(part));
    }
  });

  it("never counts an inactive room, whatever its status", () => {
    const rooms = ROOM_STATUSES.map((status, i) => room(`X-${i}`, { status, isActive: false }));
    expect(summarizeRooms(rooms)).toEqual({
      total: 0,
      byStatus: { available: 0, occupied: 0, unconfirmed: 0 },
      drafts: 0,
    });
  });

  it("counts a status outside the list as unconfirmed, never as available", () => {
    const odd = room("ODD-1", { status: "tersedia" as AdminRoom["status"] });
    expect(summarizeRooms([odd]).byStatus).toEqual({ available: 0, occupied: 0, unconfirmed: 1 });
  });
});

// room-management task 16 (R1.11, K16; owner, 23 November 2026): the count
// boxes of the room list hold only the rooms of the catalogue, with the
// active drafts apart.
describe("summarizeCatalogRooms (room-management R1.11, K16)", () => {
  it("counts only active verified rooms per status, and the active drafts apart", () => {
    // combinations(1): per status, one active verified, one inactive
    // verified, one active draft, one inactive draft.
    expect(summarizeCatalogRooms(combinations(1))).toEqual({
      byStatus: { available: 1, occupied: 1, unconfirmed: 1 },
      drafts: 3,
    });
    expect(summarizeCatalogRooms(combinations(2))).toEqual({
      byStatus: { available: 2, occupied: 2, unconfirmed: 2 },
      drafts: 6,
    });
  });

  it("adds up to the number of catalogue rooms", () => {
    const rooms = combinations(3);
    expect(sum(summarizeCatalogRooms(rooms).byStatus)).toBe(publicCount(rooms));
  });

  it("never counts an inactive room, verified or draft", () => {
    const rooms = ROOM_STATUSES.flatMap((status, i) => [
      room(`X-${i}`, { status, isActive: false }),
      room(`Y-${i}`, { status, isActive: false, verificationStatus: "draft" }),
    ]);
    expect(summarizeCatalogRooms(rooms)).toEqual({ byStatus: { available: 0, occupied: 0, unconfirmed: 0 }, drafts: 0 });
  });

  it("counts a draft only as a draft, never in a status box", () => {
    const draft = room("D-1", { status: "available", verificationStatus: "draft" });
    expect(summarizeCatalogRooms([draft])).toEqual({ byStatus: { available: 0, occupied: 0, unconfirmed: 0 }, drafts: 1 });
  });

  it("counts a status outside the list as unconfirmed, never as available", () => {
    const odd = room("ODD-1", { status: "tersedia" as AdminRoom["status"] });
    expect(summarizeCatalogRooms([odd]).byStatus).toEqual({ available: 0, occupied: 0, unconfirmed: 1 });
  });
});
