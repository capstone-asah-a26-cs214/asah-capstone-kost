import { describe, expect, it } from "vitest";
import { ROOM_SOURCES, ROOM_STATUSES, VERIFICATION_STATUSES } from "@/lib/schemas/room";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import type { AdminRoom } from "@/lib/server/rooms";

// room-dashboard task 2 (D2): the numbers of the dashboard as a pure
// function. The emulator test tests/emulator/room-dashboard.test.ts checks
// them against the catalogue read of the same collection (CP2).

const NOW = new Date("2026-11-24T05:00:00.000Z");
// A status outside the list, which the repository cannot write (R1.8).
const ODD_STATUS = "tersedia" as AdminRoom["status"];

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

// One room for every combination of status (the three and one outside the
// list), verification, activity, data source, and status source: 4 x 2 x 2 x
// 3 x 3 = 144 rooms.
function everyCombination(): AdminRoom[] {
  const rooms: AdminRoom[] = [];
  let n = 0;
  for (const status of [...ROOM_STATUSES, ODD_STATUS]) {
    for (const verificationStatus of VERIFICATION_STATUSES) {
      for (const isActive of [true, false]) {
        for (const dataSource of ROOM_SOURCES) {
          for (const statusSource of ROOM_SOURCES) {
            n += 1;
            rooms.push(room(`K-${n}`, { status, verificationStatus, isActive, dataSource, statusSource }));
          }
        }
      }
    }
  }
  return rooms;
}

const boxes = (summary: ReturnType<typeof summarizeDashboard>) =>
  summary.catalog.byStatus.available + summary.catalog.byStatus.unconfirmed + summary.catalog.byStatus.occupied;

describe("summarizeDashboard over every combination (CP1, CP3, CP4, CP6)", () => {
  const rooms = everyCombination();
  const summary = summarizeDashboard(rooms, NOW);
  const active = rooms.filter((r) => r.isActive);
  const shown = active.filter((r) => r.verificationStatus === "verified");

  it("has 144 rooms to count", () => {
    expect(rooms).toHaveLength(144);
  });

  it("CP1: the total is the three boxes, the catalogue rooms (room-management R12.5, 8 December 2026)", () => {
    expect(summary.total).toBe(shown.length);
    expect(summary.total).toBe(boxes(summary));
  });

  it("CP3: only verified active rooms with status available count as available (R1.8)", () => {
    const available = shown.filter((r) => r.status === "available").length;
    expect(summary.catalog.byStatus.available).toBe(available);
    const unconfirmed = shown.filter((r) => r.status === "unconfirmed" || r.status === ODD_STATUS).length;
    expect(summary.catalog.byStatus.unconfirmed).toBe(unconfirmed);
    expect(summary.catalog.byStatus.occupied).toBe(shown.filter((r) => r.status === "occupied").length);
  });

  it("CP4: drafts only add to the drafts, never to a box or the total (R1.6)", () => {
    expect(boxes(summary)).toBe(shown.length);
    expect(summary.catalog.drafts).toBe(active.length - shown.length);
    // The shape holds no count per status that includes drafts.
    // catalog-reach R1, R3.4 add two lists of codes, never a count per status.
    expect(Object.keys(summary).sort()).toEqual(
      [
        "catalog",
        "computedAt",
        "expiredAvailability",
        "hiddenRooms",
        "incompleteRooms",
        "lastStatusUpdatedAt",
        "simulated",
        "total",
      ].sort(),
    );
    expect(Object.keys(summary.catalog).sort()).toEqual(["byStatus", "drafts"]);
  });

  it("CP6: the hidden rooms are the active drafts then the inactive rooms, and simulated rooms count only when active (R1.9; room-management R12.6)", () => {
    expect(summary.hiddenRooms.filter((r) => r.kind === "inactive")).toHaveLength(rooms.length - active.length);
    expect(summary.hiddenRooms.filter((r) => r.kind === "draft")).toHaveLength(active.length - shown.length);
    expect(summary.hiddenRooms.length + summary.total).toBe(rooms.length);
    const kinds = summary.hiddenRooms.map((r) => r.kind);
    expect(kinds.indexOf("inactive")).toBe(kinds.lastIndexOf("draft") + 1);
    const simulated = active.filter((r) => r.dataSource === "simulated" || r.statusSource === "simulated").length;
    expect(summary.simulated).toBe(simulated);
    // 5 of the 9 source pairs are simulated, for each of the 8 active
    // combinations of status and verification.
    expect(summary.simulated).toBe(40);
  });
});

describe("summarizeDashboard, written cases", () => {
  it("is all zero for no rooms, with no status time", () => {
    expect(summarizeDashboard([], NOW)).toEqual({
      total: 0,
      catalog: { byStatus: { available: 0, occupied: 0, unconfirmed: 0 }, drafts: 0 },
      hiddenRooms: [],
      simulated: 0,
      lastStatusUpdatedAt: null,
      computedAt: NOW.toISOString(),
      incompleteRooms: [],
      expiredAvailability: [],
    });
  });

  it("keeps an available draft and an occupied draft out of the boxes (R1.6)", () => {
    const summary = summarizeDashboard(
      [
        room("A-1", { status: "available" }),
        room("D-1", { status: "available", verificationStatus: "draft" }),
        room("D-2", { status: "occupied", verificationStatus: "draft" }),
      ],
      NOW,
    );
    expect(summary.total).toBe(1);
    expect(summary.catalog).toEqual({ byStatus: { available: 1, occupied: 0, unconfirmed: 0 }, drafts: 2 });
    expect(summary.hiddenRooms).toEqual([
      { code: "D-1", kind: "draft" },
      { code: "D-2", kind: "draft" },
    ]);
  });

  it("lists a room that is only inactive among the hidden rooms, and nowhere else (room-management R12.6)", () => {
    const summary = summarizeDashboard([room("X-1", { status: "available", isActive: false, dataSource: "simulated" })], NOW);
    expect(summary).toMatchObject({ total: 0, simulated: 0, lastStatusUpdatedAt: null });
    expect(summary.hiddenRooms).toEqual([{ code: "X-1", kind: "inactive" }]);
    expect(boxes(summary) + summary.catalog.drafts).toBe(0);
  });

  it("names drafts in the completeness card with isDraft, and only catalogue rooms in the date reminder (room-management R12.7, R12.8)", () => {
    const summary = summarizeDashboard(
      [
        room("A-1", { status: "occupied", availableFrom: "2026-11-01" }),
        room("D-1", { status: "occupied", availableFrom: "2026-11-01", verificationStatus: "draft" }),
        room("X-1", { status: "occupied", availableFrom: "2026-11-01", isActive: false }),
      ],
      NOW,
    );
    expect(summary.incompleteRooms.map((issue) => [issue.code, issue.isDraft])).toEqual([
      ["A-1", false],
      ["D-1", true],
    ]);
    expect(summary.expiredAvailability.map((item) => item.code)).toEqual(["A-1"]);
  });

  it("counts a room with only a simulated status as simulated (R1.9)", () => {
    expect(summarizeDashboard([room("S-1", { statusSource: "simulated" })], NOW).simulated).toBe(1);
  });

  it("returns the moment it was given as computedAt (R2.2)", () => {
    expect(summarizeDashboard([room("A-1")], NOW).computedAt).toBe("2026-11-24T05:00:00.000Z");
  });
});

describe("the latest status time (CP5; R2.1, R2.3)", () => {
  it("is the largest statusUpdatedAt among active rooms, drafts included", () => {
    const summary = summarizeDashboard(
      [
        room("A-1", { statusUpdatedAt: "2026-11-20T03:00:00.000Z" }),
        room("D-1", { verificationStatus: "draft", statusUpdatedAt: "2026-11-22T10:30:00.000Z" }),
        room("A-2", { statusUpdatedAt: "2026-11-21T23:59:59.000Z" }),
        room("A-3", { statusUpdatedAt: null }),
      ],
      NOW,
    );
    expect(summary.lastStatusUpdatedAt).toBe("2026-11-22T10:30:00.000Z");
  });

  it("ignores a later time of an inactive room", () => {
    const summary = summarizeDashboard(
      [
        room("A-1", { statusUpdatedAt: "2026-11-20T03:00:00.000Z" }),
        room("X-1", { isActive: false, statusUpdatedAt: "2026-11-23T03:00:00.000Z" }),
      ],
      NOW,
    );
    expect(summary.lastStatusUpdatedAt).toBe("2026-11-20T03:00:00.000Z");
  });

  it("is null when no active room has a status time", () => {
    const summary = summarizeDashboard(
      [room("A-1"), room("X-1", { isActive: false, statusUpdatedAt: "2026-11-23T03:00:00.000Z" })],
      NOW,
    );
    expect(summary.lastStatusUpdatedAt).toBeNull();
  });
});
