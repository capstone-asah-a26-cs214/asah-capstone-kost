import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import {
  createRoom,
  deactivateRoom,
  getPublicRoom,
  INVALID_ROOM_MESSAGE,
  listPublicRooms,
  roomNotFoundMessage,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 34: requirements 6.13, 6.15 (the behaviour part; the static part is in
// tests/rooms-repository-guard.test.ts), 6.16, 6.17, and 17.3 at the
// repository level, with T33 to T35, against the Firestore emulator. 6.21 for
// both functions is in rooms-unreachable.test.ts. Prices are made up for the
// tests and are not Kost Umik Susi rates.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const roomIds = async () => (await getDb().collection("rooms").get()).docs.map((doc) => doc.id).sort();

async function addPublicRoom(code = "S-01"): Promise<string> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 750_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: true,
    statusSource: "manager",
    dataSource: "manager",
  });
  await updateRoom(code, { verificationStatus: "verified" });
  return code;
}

async function stored(code: string) {
  return (await roomDoc(code).get()).data()!;
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  const error = await promise.then(
    () => {
      throw new Error("Expected the call to fail.");
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

// Lets the server clock move on, so a new server timestamp is later.
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

// The only fields setRoomStatus and deactivateRoom may change; every other
// field must stay as it was.
const CHANGED_FIELDS = new Set(["status", "statusUpdatedAt", "updatedAt", "isActive"]);

function withoutTimes(data: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(data).filter(([field]) => !CHANGED_FIELDS.has(field)));
}

describe("setRoomStatus (6.13, T33)", () => {
  it("writes status, statusUpdatedAt, and updatedAt together and leaves the rest alone", async () => {
    const code = await addPublicRoom();
    const before = await stored(code);
    await tick();

    await setRoomStatus(code, "available");

    const after = await stored(code);
    expect(after.status).toBe("available");
    expect(after.statusUpdatedAt).toBeInstanceOf(Timestamp);
    expect(after.statusUpdatedAt.toMillis()).toBeGreaterThan(before.statusUpdatedAt.toMillis());
    expect(after.updatedAt.isEqual(after.statusUpdatedAt)).toBe(true);
    expect(withoutTimes(after)).toEqual(withoutTimes(before));
    expect(after.isActive).toBe(true);
  });

  it("tidies the code as everywhere else", async () => {
    const code = await addPublicRoom("S-02");
    await setRoomStatus(" s-02 ", "occupied");
    expect((await stored(code)).status).toBe("occupied");
  });

  it("accepts the status the room already has and renews statusUpdatedAt (T34)", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied");
    const first = await stored(code);
    await tick();

    await setRoomStatus(code, "occupied");

    const second = await stored(code);
    expect(second.status).toBe("occupied");
    expect(second.statusUpdatedAt.toMillis()).toBeGreaterThan(first.statusUpdatedAt.toMillis());
  });

  it("shows the new status and its time in the public read", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "available");
    const data = await stored(code);
    expect(await getPublicRoom(code)).toMatchObject({
      status: "available",
      statusUpdatedAt: data.statusUpdatedAt.toDate().toISOString(),
    });
  });

  it.each([["tersedia"], ["AVAILABLE"], [""], [null], [undefined], [1]])(
    "rejects the status %j with VALIDATION_ERROR and changes nothing",
    async (status) => {
      const code = await addPublicRoom();
      const before = await stored(code);
      const error = await rejection(setRoomStatus(code, status));
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.message).toBe(INVALID_ROOM_MESSAGE);
      expect(error.details?.map((detail) => detail.field)).toEqual(["status"]);
      expect(await stored(code)).toEqual(before);
    },
  );

  it("answers NOT_FOUND for an unknown code and creates no document (6.17)", async () => {
    await addPublicRoom();
    const error = await rejection(setRoomStatus("TIDAK-ADA", "available"));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
    expect(await roomIds()).toEqual(["S-01"]);
  });

  it.each([["kode dengan spasi"], ["A/B"], [""], [42]])(
    "answers NOT_FOUND for the code %j that cannot exist",
    async (code) => {
      const error = await rejection(setRoomStatus(code, "available"));
      expect(error.code).toBe("NOT_FOUND");
      expect(await roomIds()).toEqual([]);
    },
  );
});

describe("deactivateRoom (6.16, 17.3, T35)", () => {
  it("sets isActive to false, keeps the document and its fields, and renews updatedAt", async () => {
    const code = await addPublicRoom();
    const before = await stored(code);
    await tick();

    await deactivateRoom(code);

    const after = await stored(code);
    expect(after.isActive).toBe(false);
    expect(after.updatedAt.toMillis()).toBeGreaterThan(before.updatedAt.toMillis());
    expect(after.status).toBe(before.status);
    expect(after.statusUpdatedAt.isEqual(before.statusUpdatedAt)).toBe(true);
    expect(withoutTimes(after)).toEqual(withoutTimes(before));
    expect(await roomIds()).toEqual([code]);
  });

  it("takes the room out of the public reads", async () => {
    const code = await addPublicRoom();
    await addPublicRoom("S-02");
    expect(await getPublicRoom(code)).not.toBeNull();

    await deactivateRoom(code);

    expect(await getPublicRoom(code)).toBeNull();
    expect((await listPublicRooms()).map((room) => room.code)).toEqual(["S-02"]);
  });

  it("succeeds again on a room that is already inactive", async () => {
    const code = await addPublicRoom();
    await deactivateRoom(code);
    await expect(deactivateRoom(code)).resolves.toBeUndefined();
    expect((await stored(code)).isActive).toBe(false);
  });

  it("answers NOT_FOUND for an unknown code and creates no document (6.17)", async () => {
    const error = await rejection(deactivateRoom("TIDAK-ADA"));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
    expect(await roomIds()).toEqual([]);
  });

  it("answers NOT_FOUND for a code that cannot exist", async () => {
    const error = await rejection(deactivateRoom("A/B"));
    expect(error.code).toBe("NOT_FOUND");
  });
});

describe("the code cannot be changed (6.15)", () => {
  it("rejects a code in a change of fields, and the room keeps its ID", async () => {
    const code = await addPublicRoom();
    const error = await rejection(updateRoom(code, { code: "S-99" }));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(await roomIds()).toEqual([code]);
  });
});
