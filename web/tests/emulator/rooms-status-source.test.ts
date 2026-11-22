import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { RoomSource } from "@/lib/schemas/room";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import {
  createRoom,
  deactivateRoom,
  getPublicRoom,
  reactivateRoom,
  roomNotFoundMessage,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// room-management task 5: the status source rule of setRoomStatus, now a
// transaction, and reactivateRoom (R4.2, R4.3, R4.7, R4.8, R6.4 to R6.7;
// design K2, KP1 to KP3), against the Firestore emulator. Rooms and prices
// are made up.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const roomIds = async () => (await getDb().collection("rooms").get()).docs.map((doc) => doc.id).sort();
const stored = async (code: string) => (await roomDoc(code).get()).data()!;
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

async function addRoom(
  code: string,
  sources: { dataSource: RoomSource; statusSource: RoomSource },
  verified = true,
): Promise<string> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 710_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    ...sources,
  });
  if (verified) await updateRoom(code, { verificationStatus: "verified" });
  return code;
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    return error as AppError;
  }
  throw new Error("Expected the call to fail.");
}

// Every pair of sources: the status source becomes "manager" unless one of
// the two is simulated, in which case neither changes (KP1, KP2).
const SOURCE_CASES: Array<[RoomSource, RoomSource, RoomSource]> = [
  ["manager", "manager", "manager"],
  ["manager", "interview", "manager"],
  ["interview", "interview", "manager"],
  ["interview", "manager", "manager"],
  ["simulated", "simulated", "simulated"],
  ["simulated", "manager", "manager"],
  ["simulated", "interview", "interview"],
  ["manager", "simulated", "simulated"],
  ["interview", "simulated", "simulated"],
];

describe("setRoomStatus and the status source (R4.7, R4.8, K2)", () => {
  it.each(SOURCE_CASES)(
    "dataSource %s and statusSource %s leave statusSource %s, with the time in the same write",
    async (dataSource, statusSource, expected) => {
      const code = await addRoom("S-01", { dataSource, statusSource });
      const before = await stored(code);
      await tick();
      await setRoomStatus(code, "occupied");
      const after = await stored(code);
      expect(after.status).toBe("occupied");
      expect(after.statusSource).toBe(expected);
      expect(after.dataSource).toBe(dataSource);
      expect(after.statusUpdatedAt.toMillis()).toBeGreaterThan(before.statusUpdatedAt.toMillis());
      expect(after.updatedAt.isEqual(after.statusUpdatedAt)).toBe(true);
    },
  );

  it("keeps the simulation labels of a simulated room after any number of status changes (KP1)", async () => {
    const code = await addRoom("SIM-01", { dataSource: "simulated", statusSource: "simulated" });
    for (const status of ["available", "occupied", "unconfirmed", "available"]) await setRoomStatus(code, status);
    expect(await getPublicRoom(code)).toMatchObject({ status: "available", isDataSimulated: true, isStatusSimulated: true });
  });

  it("renews the time for the same status (R4.3)", async () => {
    const code = await addRoom("S-02", { dataSource: "interview", statusSource: "interview" });
    await setRoomStatus(code, "available");
    const first = await stored(code);
    await tick();
    await setRoomStatus(code, "available");
    const second = await stored(code);
    expect(second.statusUpdatedAt.toMillis()).toBeGreaterThan(first.statusUpdatedAt.toMillis());
    expect(second.statusSource).toBe("manager");
  });

  it("answers NOT_FOUND for an unknown code and creates no document (R6.7, 6.17)", async () => {
    const error = await rejection(setRoomStatus("TIDAK-ADA", "available"));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
    expect(await roomIds()).toEqual([]);
  });
});

describe("reactivateRoom (R6.4 to R6.7, KP3)", () => {
  it("makes an inactive room active and unconfirmed, with one server time, and the status source rule", async () => {
    const code = await addRoom("A-01", { dataSource: "manager", statusSource: "interview" });
    await setRoomStatus(code, "occupied");
    await updateRoom(code, { statusSource: "interview" });
    await deactivateRoom(code);
    const before = await stored(code);
    await tick();

    await reactivateRoom(code);

    const after = await stored(code);
    expect(after).toMatchObject({ isActive: true, status: "unconfirmed", statusSource: "manager" });
    expect(after.statusUpdatedAt).toBeInstanceOf(Timestamp);
    expect(after.statusUpdatedAt.toMillis()).toBeGreaterThan(before.statusUpdatedAt.toMillis());
    expect(after.updatedAt.isEqual(after.statusUpdatedAt)).toBe(true);
    // Nothing else changes: data, photos, verification.
    const CHANGED = new Set(["isActive", "status", "statusUpdatedAt", "updatedAt", "statusSource"]);
    const rest = (data: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(data).filter(([field]) => !CHANGED.has(field)));
    expect(rest(after)).toEqual(rest(before));
  });

  it("keeps the verification: a verified room is back in the catalogue as unconfirmed, a draft stays hidden (R6.6)", async () => {
    const verified = await addRoom("A-02", { dataSource: "manager", statusSource: "manager" });
    const draft = await addRoom("A-03", { dataSource: "manager", statusSource: "manager" }, false);
    for (const code of [verified, draft]) {
      await setRoomStatus(code, "available");
      await deactivateRoom(code);
      await reactivateRoom(code);
    }
    expect(await getPublicRoom(verified)).toMatchObject({ status: "unconfirmed" });
    expect((await stored(verified)).verificationStatus).toBe("verified");
    expect(await getPublicRoom(draft)).toBeNull();
    expect((await stored(draft)).verificationStatus).toBe("draft");
  });

  it("leaves both sources of a simulated room alone (R4.8, KP1)", async () => {
    const code = await addRoom("SIM-02", { dataSource: "simulated", statusSource: "interview" });
    await deactivateRoom(code);
    await reactivateRoom(code);
    expect(await stored(code)).toMatchObject({ isActive: true, dataSource: "simulated", statusSource: "interview" });
  });

  it("changes nothing at all for a room that is already active (R6.5, KP3)", async () => {
    const code = await addRoom("A-04", { dataSource: "interview", statusSource: "interview" });
    await setRoomStatus(code, "occupied");
    const before = await stored(code);
    await tick();
    await reactivateRoom(code);
    expect(await stored(code)).toEqual(before);
  });

  it("gives the same room when it runs twice in a row (KP3)", async () => {
    const code = await addRoom("A-05", { dataSource: "manager", statusSource: "manager" });
    await deactivateRoom(code);
    await reactivateRoom(code);
    const once = await stored(code);
    await tick();
    await reactivateRoom(code);
    expect(await stored(code)).toEqual(once);
  });

  it("answers NOT_FOUND for an unknown code and creates no document (R6.7)", async () => {
    await addRoom("A-06", { dataSource: "manager", statusSource: "manager" });
    const error = await rejection(reactivateRoom("TIDAK-ADA"));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
    expect(await roomIds()).toEqual(["A-06"]);
  });

  it.each([["kode dengan spasi"], ["A/B"], [""], [42]])(
    "answers NOT_FOUND for the code %j that cannot exist, without a call",
    async (code) => {
      const error = await rejection(reactivateRoom(code));
      expect(error.code).toBe("NOT_FOUND");
      expect(await roomIds()).toEqual([]);
    },
  );
});
