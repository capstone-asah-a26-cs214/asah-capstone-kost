import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ROOM_STATUSES } from "@/lib/schemas/room";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import {
  createRoom,
  deactivateRoom,
  listAdminRooms,
  listPublicRooms,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";
import { shownStatus } from "@/lib/room-format";
import { clearEmulatorBeforeEach } from "./helpers";

// room-dashboard task 2 (CP1, CP2; R1.3, R1.5, R3.1): the dashboard's numbers
// from listAdminRooms against the catalogue's listPublicRooms, on the same
// emulator collection. Rooms are written through the repository, so the
// collection holds what the application would write. Prices are made up.

clearEmulatorBeforeEach();

const NOW = new Date("2026-11-24T05:00:00.000Z");

type State = {
  status: string;
  verified: boolean;
  isActive: boolean;
  dataSource?: "manager" | "simulated";
  statusSource?: "manager" | "simulated";
};

async function addRoom(code: string, state: State): Promise<void> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 650_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: state.statusSource ?? "manager",
    dataSource: state.dataSource ?? "manager",
  });
  if (state.verified) await updateRoom(code, { verificationStatus: "verified" });
  if (state.status !== "unconfirmed") await setRoomStatus(code, state.status);
  if (!state.isActive) await deactivateRoom(code);
}

// The cards of the catalogue per status, as the catalogue shows them.
function cardsPerStatus(rooms: Array<{ status: string }>): Record<string, number> {
  const counts: Record<string, number> = { available: 0, occupied: 0, unconfirmed: 0 };
  for (const room of rooms) counts[shownStatus(room.status)] += 1;
  return counts;
}

describe("summarizeDashboard against the catalogue (CP1, CP2)", () => {
  it("gives each box the number of catalogue cards with that status, and adds up", async () => {
    let n = 0;
    for (const status of ROOM_STATUSES) {
      for (const verified of [true, false]) {
        for (const isActive of [true, false]) {
          n += 1;
          await addRoom(`D-${String(n).padStart(2, "0")}`, { status, verified, isActive });
        }
      }
    }
    await addRoom("S-01", { status: "available", verified: true, isActive: true, dataSource: "simulated" });
    await addRoom("S-02", { status: "occupied", verified: false, isActive: true, statusSource: "simulated" });

    const summary = summarizeDashboard(await listAdminRooms(), NOW);
    const cards = await listPublicRooms();

    expect(summary.catalog.byStatus).toEqual(cardsPerStatus(cards));
    // room-management R12.5, R12.6 (8 December 2026): the total is the
    // catalogue cards (3 of the 12, and S-01); the 4 active drafts (3, and
    // S-02) and the 6 inactive rooms are the hidden rooms (since
    // panel-figma-v4 Task 6 the drafts are listed in Perlu perhatian, and
    // both stay behind the button of /pengelola/kamar).
    expect(summary).toMatchObject({ total: 4, simulated: 2 });
    expect(summary.total).toBe(cards.length);
    expect(summary.catalog.drafts).toBe(4);
    const { available, unconfirmed, occupied } = summary.catalog.byStatus;
    expect(summary.total).toBe(available + unconfirmed + occupied);
    expect(summary.hiddenRooms.filter((room) => room.kind === "draft")).toHaveLength(4);
    expect(summary.hiddenRooms.filter((room) => room.kind === "inactive")).toHaveLength(6);
    expect(summary.hiddenRooms.map((room) => room.code)).not.toContain("S-01");
  });

  it("follows the catalogue after a status change, a verification, and a deactivation", async () => {
    await addRoom("F-01", { status: "available", verified: true, isActive: true });
    await addRoom("F-02", { status: "available", verified: false, isActive: true });
    await addRoom("F-03", { status: "unconfirmed", verified: true, isActive: true });

    await setRoomStatus("F-01", "occupied");
    await updateRoom("F-02", { verificationStatus: "verified" });
    await deactivateRoom("F-03");

    const summary = summarizeDashboard(await listAdminRooms(), NOW);
    expect(summary.catalog).toEqual({ byStatus: { available: 1, occupied: 1, unconfirmed: 0 }, drafts: 0 });
    expect(summary.catalog.byStatus).toEqual(cardsPerStatus(await listPublicRooms()));
    expect(summary.total).toBe(2);
    expect(summary.hiddenRooms).toEqual([{ code: "F-03", kind: "inactive" }]);
    // setRoomStatus writes the status time, so the latest one is that of the
    // last change among active rooms.
    const times = (await listAdminRooms()).filter((r) => r.isActive).map((r) => r.statusUpdatedAt as string);
    expect(summary.lastStatusUpdatedAt).toBe(times.sort().at(-1));
  });
});
