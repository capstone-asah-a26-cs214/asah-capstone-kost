import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCalendarMonths, availableFromRangeMessage } from "@/lib/available-from";
import { wibDate } from "@/lib/server/day";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FieldValue } from "firebase-admin/firestore";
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
// catalog-reach R2: setRoomStatus also writes availableFrom.
const CHANGED_FIELDS = new Set(["status", "statusUpdatedAt", "updatedAt", "isActive", "availableFrom"]);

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
    // catalog-reach R2.9: a status other than occupied always clears the date.
    expect(after.availableFrom).toBeNull();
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

// catalog-reach R2.1-R2.10, R3.2-R3.3, R3.5 (task 3): the optional date of an
// occupied room. Dates are relative to today's WIB date, so the test holds on
// any day.
function addDays(date: string, days: number): string {
  const time = new Date(`${date}T00:00:00.000Z`);
  time.setUTCDate(time.getUTCDate() + days);
  return time.toISOString().slice(0, 10);
}

describe("setRoomStatus with availableFrom (catalog-reach R2)", () => {
  const today = wibDate(new Date());
  const inRange = addCalendarMonths(today, 1);

  it("writes the date with occupied and shows it in the public read", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied", inRange);
    expect((await stored(code)).availableFrom).toBe(inRange);
    expect(await getPublicRoom(code)).toMatchObject({ status: "occupied", availableFrom: inRange });
  });

  it("accepts both ends of the range", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied", today);
    expect((await stored(code)).availableFrom).toBe(today);
    await setRoomStatus(code, "occupied", addCalendarMonths(today, 6));
    expect((await stored(code)).availableFrom).toBe(addCalendarMonths(today, 6));
  });

  it("clears the date when occupied is saved without one, and when the status changes", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied", inRange);
    await setRoomStatus(code, "occupied");
    expect((await stored(code)).availableFrom).toBeNull();

    await setRoomStatus(code, "occupied", inRange);
    await setRoomStatus(code, "available");
    expect((await stored(code)).availableFrom).toBeNull();
    expect((await getPublicRoom(code))!.availableFrom).toBeNull();
  });

  it.each([
    ["yesterday", () => addDays(today, -1)],
    ["past six months", () => addDays(addCalendarMonths(today, 6), 1)],
  ])("refuses a date %s with the range message and changes nothing", async (_, date) => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied", inRange);
    const before = await stored(code);
    const error = await rejection(setRoomStatus(code, "occupied", date()));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details).toEqual([{ field: "availableFrom", message: availableFromRangeMessage(today) }]);
    expect(await stored(code)).toEqual(before);
  });

  it.each([
    ["with another status", "available", inRange, "Tanggal tersedia hanya boleh diisi untuk kamar berstatus terisi."],
    ["that is not a date", "occupied", "2027-02-30", "Tanggal tersedia harus berupa tanggal yang sah (tahun-bulan-tanggal)."],
    ["as a number", "occupied", 20270112, "Tanggal tersedia harus berupa tanggal yang sah (tahun-bulan-tanggal)."],
  ])("refuses a date %s and changes nothing", async (_, status, date, message) => {
    const code = await addPublicRoom();
    const before = await stored(code);
    const error = await rejection(setRoomStatus(code, status, date));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details).toEqual([{ field: "availableFrom", message }]);
    expect(await stored(code)).toEqual(before);
  });

  it("hides a passed date in the public read and keeps the status (R3.3, R3.5)", async () => {
    const code = await addPublicRoom();
    await setRoomStatus(code, "occupied", inRange);
    await roomDoc(code).update({ availableFrom: addDays(today, -1) });
    expect(await getPublicRoom(code)).toMatchObject({ status: "occupied", availableFrom: null });
    expect((await stored(code)).status).toBe("occupied");
  });

  it("reads an old document without the field as no date (R2.10)", async () => {
    const code = await addPublicRoom();
    await roomDoc(code).update({ status: "occupied", availableFrom: FieldValue.delete() });
    expect((await stored(code)).availableFrom).toBeUndefined();
    expect((await getPublicRoom(code))!.availableFrom).toBeNull();
  });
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
