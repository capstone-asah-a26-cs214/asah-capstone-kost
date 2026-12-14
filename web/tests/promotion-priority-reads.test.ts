import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/server/errors";
import { readPromotionPriority } from "@/lib/server/promotion-priority";
import type { PublicRoom } from "@/lib/server/rooms";

const now = new Date("2026-12-13T00:00:00.000Z");
const room: PublicRoom = {
  code: "A-1", name: null, roomType: "Standar", houseLocation: "front", hasAc: false,
  monthlyPrice: null, facilities: ["Rak"], roomLengthM: 3, roomWidthM: 4,
  photos: [{ id: "test", altText: null, width: 800, height: 800 }],
  status: "available", availableFrom: null, statusUpdatedAt: now.toISOString(),
  isDataSimulated: false, isStatusSimulated: false,
};
const down = async () => { throw new AppError("SERVICE_UNAVAILABLE", "Data belum tersedia."); };
const empty = async () => [];

describe("optional priority reads (room-promotion-priority R1, R3)", () => {
  it("skips reads when only simulated or unavailable rooms exist", async () => {
    const readers = { listOpenMaintenanceLogs: vi.fn(down), listRoomStatusEvents: vi.fn(down) };
    expect(await readPromotionPriority([], now, readers)).toBeNull();
    expect(await readPromotionPriority([
      { ...room, isStatusSimulated: true }, { ...room, isDataSimulated: true }, { ...room, status: "occupied" },
    ], now, readers)).toBeNull();
    expect(readers.listOpenMaintenanceLogs).not.toHaveBeenCalled();
    expect(readers.listRoomStatusEvents).not.toHaveBeenCalled();
  });

  it.each([
    [true, true], [true, false], [false, true], [false, false],
  ])("reads each source once for all rooms (maintenance fails %s, history fails %s)", async (maintenanceFailed, historyFailed) => {
    const readers = {
      listOpenMaintenanceLogs: vi.fn(maintenanceFailed ? down : empty),
      listRoomStatusEvents: vi.fn(historyFailed ? down : empty),
    };
    const result = await readPromotionPriority([room, { ...room, code: "B-1" }], now, readers);
    expect(readers.listOpenMaintenanceLogs).toHaveBeenCalledTimes(1);
    expect(readers.listRoomStatusEvents).toHaveBeenCalledTimes(1);
    expect(result?.historyFailed).toBe(historyFailed);
    if (maintenanceFailed) expect(result?.groups).toBeNull();
    else expect(result?.groups?.ready.map((row) => row.vacantDays)).toEqual(historyFailed ? [null, null] : [0, 0]);
  });

  it("propagates unexpected failures", async () => {
    await expect(readPromotionPriority([room], now, {
      listOpenMaintenanceLogs: empty,
      listRoomStatusEvents: async () => { throw new Error("unexpected"); },
    })).rejects.toThrow("unexpected");
  });
});
