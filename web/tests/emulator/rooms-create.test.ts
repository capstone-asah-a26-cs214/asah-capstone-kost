import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { AppError } from "@/lib/server/errors";
import { createRoom, duplicateRoomCodeMessage, INVALID_ROOM_MESSAGE } from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 11: requirements 5.7, 6.1, 6.4, 6.5, 6.6, 6.19, 6.22, and 6.23 against
// the Firestore emulator. 6.18 and 6.21 are in rooms-unreachable.test.ts.
// Prices are made up for the tests and are not Kost Umik Susi rates.

clearEmulatorBeforeEach();

const baseRoom = {
  code: "B-01",
  name: null,
  roomType: "Standar",
  monthlyPrice: 750_000,
  facilities: ["wardrobe", "bed"],
  otherFacilities: [" Rak buku "],
  houseLocation: "back",
  hasAc: false,
  statusSource: "manager",
  dataSource: "interview",
};

// Each call stands for one opening of the add-room form.
const newRoom = (overrides: Record<string, unknown> = {}) => ({
  ...baseRoom,
  requestId: randomUUID(),
  ...overrides,
});

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const roomCount = async () => (await getDb().collection("rooms").get()).size;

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

describe("normal save (6.1, 5.7)", () => {
  it("writes rooms/{code} with the starting values, the request ID, and server times", async () => {
    const input = newRoom();
    const before = Date.now();
    await expect(createRoom(input)).resolves.toEqual({ code: "B-01" });
    const after = Date.now();

    const snapshot = await roomDoc("B-01").get();
    expect(snapshot.exists).toBe(true);
    const data = snapshot.data()!;
    expect(data).toEqual({
      name: null,
      roomType: "Standar",
      monthlyPrice: 750_000,
      roomLengthM: null,
      roomWidthM: null,
      // Keys in the order of the standard list, other facilities trimmed
      // (room-management R11.3).
      facilities: ["bed", "wardrobe"],
      otherFacilities: ["Rak buku"],
      houseLocation: "back",
      hasAc: false,
      statusSource: "manager",
      dataSource: "interview",
      status: "unconfirmed",
      verificationStatus: "draft",
      isActive: true,
      photos: [],
      createRequestId: input.requestId,
      createdAt: expect.any(Timestamp),
      updatedAt: expect.any(Timestamp),
      statusUpdatedAt: expect.any(Timestamp),
    });

    // One server timestamp fills all three fields. The emulator runs on this
    // machine, so its clock is the local clock.
    const created = (data.createdAt as Timestamp).toMillis();
    expect((data.updatedAt as Timestamp).toMillis()).toBe(created);
    expect((data.statusUpdatedAt as Timestamp).toMillis()).toBe(created);
    expect(created).toBeGreaterThanOrEqual(before - 2_000);
    expect(created).toBeLessThanOrEqual(after + 2_000);
  });

  it("uses the tidied code as the document ID (6.2)", async () => {
    await expect(createRoom(newRoom({ code: "  b-02 " }))).resolves.toEqual({ code: "B-02" });
    expect((await roomDoc("B-02").get()).exists).toBe(true);
    expect(await roomCount()).toBe(1);
  });

  it("stores a draft without a price as null (6.11, 6.12)", async () => {
    const input: Record<string, unknown> = newRoom();
    delete input.monthlyPrice;
    await createRoom(input);
    expect((await roomDoc("B-01").get()).get("monthlyPrice")).toBeNull();
  });

  it("does not accept time fields or a status from the caller (5.7)", async () => {
    const error = await rejection(
      createRoom(newRoom({ createdAt: new Date("2020-01-01"), status: "available" })),
    );
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details?.map(({ field }) => field).sort()).toEqual(["createdAt", "status"]);
    expect(await roomCount()).toBe(0);
  });
});

describe("saving again with the same request ID after the first save went through (6.22)", () => {
  it("answers success and leaves the room as the first save wrote it", async () => {
    const input = newRoom();
    await createRoom(input);
    const first = (await roomDoc("B-01").get()).data();

    await expect(createRoom(input)).resolves.toEqual({ code: "B-01" });
    await expect(createRoom({ ...input, code: " b-01" })).resolves.toEqual({ code: "B-01" });

    expect(await roomCount()).toBe(1);
    expect((await roomDoc("B-01").get()).data()).toEqual(first);
  });

  it("does not apply different content sent with the same request ID", async () => {
    const input = newRoom();
    await createRoom(input);
    const first = (await roomDoc("B-01").get()).data();

    await expect(
      createRoom({ ...input, roomType: "Besar", monthlyPrice: 900_000, hasAc: true }),
    ).resolves.toEqual({ code: "B-01" });
    expect((await roomDoc("B-01").get()).data()).toEqual(first);
  });

  it("gives one room for two simultaneous saves with the same request ID (double click)", async () => {
    const input = newRoom({ code: "K-01" });
    const results = await Promise.allSettled([createRoom(input), createRoom(input)]);
    expect(results.map(({ status }) => status)).toEqual(["fulfilled", "fulfilled"]);
    expect(await roomCount()).toBe(1);
  });
});

describe("same code with a different request ID (6.4)", () => {
  it("rejects with DUPLICATE_ROOM_CODE naming the code, and keeps the first room", async () => {
    await createRoom(newRoom());
    const first = (await roomDoc("B-01").get()).data();

    const error = await rejection(
      createRoom(newRoom({ code: "b-01", roomType: "Besar", monthlyPrice: 900_000, hasAc: true })),
    );
    expect(error.code).toBe("DUPLICATE_ROOM_CODE");
    expect(error.message).toBe(duplicateRoomCodeMessage("B-01"));
    expect(error.message).toContain("B-01");

    expect((await roomDoc("B-01").get()).data()).toEqual(first);
    expect(await roomCount()).toBe(1);
  });

  it("rejects when the existing room has no request ID", async () => {
    // Written straight through the Admin SDK, as an older room without the field.
    const { code: _code, ...content } = baseRoom;
    void _code;
    await roomDoc("B-01").set({ ...content, roomType: "Lama", status: "available" });
    const before = (await roomDoc("B-01").get()).data();
    expect(before?.createRequestId).toBeUndefined();

    const error = await rejection(createRoom(newRoom()));
    expect(error.code).toBe("DUPLICATE_ROOM_CODE");
    expect((await roomDoc("B-01").get()).data()).toEqual(before);
  });
});

describe("simultaneous requests for one code with different request IDs (6.5)", () => {
  it("creates exactly one room out of ten requests", async () => {
    const variants = ["C-07", "c-07", " C-07", "c-07 ", "C-07"];
    const inputs = Array.from({ length: 10 }, (_, index) =>
      newRoom({ code: variants[index % variants.length], roomType: `Tipe ${index}` }),
    );
    const results = await Promise.allSettled(inputs.map((input) => createRoom(input)));

    const fulfilled = results.flatMap((result, index) =>
      result.status === "fulfilled" ? [index] : [],
    );
    const rejected = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(9);
    for (const { reason } of rejected) {
      expect(reason).toBeInstanceOf(AppError);
      expect((reason as AppError).code).toBe("DUPLICATE_ROOM_CODE");
    }

    expect(await roomCount()).toBe(1);
    // The stored room is the one whose request was answered with success.
    const stored = (await roomDoc("C-07").get()).data()!;
    expect(stored.createRequestId).toBe(inputs[fulfilled[0]].requestId);
    expect(stored.roomType).toBe(`Tipe ${fulfilled[0]}`);
  });
});

describe("the same room type with different codes (6.6)", () => {
  it("accepts both rooms", async () => {
    await createRoom(newRoom({ code: "D-01" }));
    await createRoom(newRoom({ code: "D-02" }));
    const types = (await getDb().collection("rooms").get()).docs.map((doc) => doc.get("roomType"));
    expect(types).toEqual(["Standar", "Standar"]);
  });
});

describe("invalid data (6.19, 6.23)", () => {
  it.each([
    [{ code: "B/01" }, ["code"]],
    [{ monthlyPrice: -1 }, ["monthlyPrice"]],
    [{ roomType: "  " }, ["roomType"]],
    [{ requestId: undefined }, ["requestId"]],
    [{ requestId: "bukan-uuid" }, ["requestId"]],
  ])("rejects %j before writing anything", async (overrides, fields) => {
    const error = await rejection(createRoom(newRoom(overrides)));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(INVALID_ROOM_MESSAGE);
    expect(error.details!.map(({ field }) => field).sort()).toEqual(fields);
    expect(await roomCount()).toBe(0);
  });

  it("names every missing field of an almost empty room", async () => {
    const error = await rejection(createRoom({ code: "E-01", requestId: randomUUID() }));
    expect(error.details!.map(({ field }) => field).sort()).toEqual([
      "dataSource",
      "facilities",
      "hasAc",
      "houseLocation",
      "otherFacilities",
      "roomType",
      "statusSource",
    ]);
    expect(await roomCount()).toBe(0);
  });

  it("never writes a path outside rooms for a code with a slash", async () => {
    await rejection(createRoom(newRoom({ code: "B-01/notes/x" })));
    expect((await getDb().doc("rooms/B-01/notes/x").get()).exists).toBe(false);
  });
});
