import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { VERIFIED_WITHOUT_PRICE_MESSAGE } from "@/lib/schemas/room";
import { UNKNOWN_FIELD_MESSAGE } from "@/lib/schemas/errors";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import {
  createRoom,
  INVALID_ROOM_MESSAGE,
  roomNotFoundMessage,
  updateRoom,
} from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 12: requirements 6.10, 6.11, 6.14, 6.17, and 6.19 against the Firestore
// emulator. 6.21 for updateRoom is in rooms-unreachable.test.ts. Prices are
// made up for the tests and are not Kost Umik Susi rates.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const roomCount = async () => (await getDb().collection("rooms").get()).size;

async function addRoom(overrides: Record<string, unknown> = {}): Promise<string> {
  const { code } = await createRoom({
    code: "B-02",
    requestId: randomUUID(),
    roomType: "Standar",
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
    ...overrides,
  });
  return code;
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

async function stored(code: string) {
  return (await roomDoc(code).get()).data()!;
}

// Lets the server clock move on, so a new server timestamp is later than the
// one written by createRoom.
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

describe("verification and price (6.10, 6.11)", () => {
  it("rejects marking a room without a price as verified, and leaves it unchanged", async () => {
    const code = await addRoom();
    const before = await stored(code);

    const error = await rejection(updateRoom(code, { verificationStatus: "verified" }));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(INVALID_ROOM_MESSAGE);
    expect(error.details).toEqual([
      { field: "monthlyPrice", message: VERIFIED_WITHOUT_PRICE_MESSAGE },
    ]);
    expect(await stored(code)).toEqual(before);
  });

  it("accepts a price and verification sent together", async () => {
    const code = await addRoom();
    await updateRoom(code, { monthlyPrice: 800_000, verificationStatus: "verified" });
    expect(await stored(code)).toMatchObject({
      monthlyPrice: 800_000,
      verificationStatus: "verified",
    });
  });

  it("accepts verifying a room that already has a price", async () => {
    const code = await addRoom({ monthlyPrice: 650_000 });
    await updateRoom(code, { verificationStatus: "verified" });
    expect((await stored(code)).verificationStatus).toBe("verified");
  });

  it("rejects removing the price of a verified room", async () => {
    const code = await addRoom({ monthlyPrice: 650_000 });
    await updateRoom(code, { verificationStatus: "verified" });

    const error = await rejection(updateRoom(code, { monthlyPrice: null }));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details).toEqual([
      { field: "monthlyPrice", message: VERIFIED_WITHOUT_PRICE_MESSAGE },
    ]);
    expect((await stored(code)).monthlyPrice).toBe(650_000);
  });

  it("accepts a draft without a price (6.11)", async () => {
    const code = await addRoom({ monthlyPrice: 650_000 });
    await updateRoom(code, { monthlyPrice: null, roomType: "Besar" });
    expect(await stored(code)).toMatchObject({
      monthlyPrice: null,
      roomType: "Besar",
      verificationStatus: "draft",
    });
  });

  it("accepts moving a verified room back to draft", async () => {
    const code = await addRoom({ monthlyPrice: 650_000 });
    await updateRoom(code, { verificationStatus: "verified" });
    await updateRoom(code, { verificationStatus: "draft" });
    expect((await stored(code)).verificationStatus).toBe("draft");
  });
});

describe("time fields (6.14)", () => {
  it("moves updatedAt forward and leaves statusUpdatedAt and createdAt alone", async () => {
    const code = await addRoom();
    const before = await stored(code);
    await tick();
    await updateRoom(code, { facilities: ["desk", "bed"], otherFacilities: ["Rak buku"], hasAc: true });

    const after = await stored(code);
    expect(after.facilities).toEqual(["bed", "desk"]);
    expect(after.otherFacilities).toEqual(["Rak buku"]);
    expect(after.hasAc).toBe(true);
    expect(after.updatedAt).toBeInstanceOf(Timestamp);
    expect((after.updatedAt as Timestamp).toMillis()).toBeGreaterThan(
      (before.updatedAt as Timestamp).toMillis(),
    );
    expect((after.statusUpdatedAt as Timestamp).isEqual(before.statusUpdatedAt as Timestamp)).toBe(true);
    expect((after.createdAt as Timestamp).isEqual(before.createdAt as Timestamp)).toBe(true);
  });

  it("changes only the fields sent", async () => {
    const code = await addRoom({ name: "Kamar pojok", monthlyPrice: 700_000 });
    const before = await stored(code);
    await updateRoom(code, { name: "" });

    const after = await stored(code);
    expect(after.name).toBeNull();
    const rest = (data: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(data).filter(([field]) => field !== "name" && field !== "updatedAt"),
      );
    expect(rest(after)).toEqual(rest(before));
  });
});

describe("unknown room (6.17)", () => {
  it("answers NOT_FOUND and creates no document", async () => {
    const error = await rejection(updateRoom("C-99", { roomType: "Besar" }));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("C-99"));
    expect((await roomDoc("C-99").get()).exists).toBe(false);
    expect(await roomCount()).toBe(0);
  });

  it("finds a room by its tidied code", async () => {
    const code = await addRoom();
    await updateRoom(" b-02 ", { roomType: "Besar" });
    expect((await stored(code)).roomType).toBe("Besar");
    expect(await roomCount()).toBe(1);
  });

  it("answers NOT_FOUND for a code that cannot exist, without writing", async () => {
    for (const code of ["", "B 02", "x".repeat(21), 42, null]) {
      const error = await rejection(updateRoom(code, { roomType: "Besar" }));
      expect(error.code).toBe("NOT_FOUND");
    }
    expect(await roomCount()).toBe(0);
  });
});

describe("validation with the shared schema (6.19)", () => {
  it("rejects fields that cannot be changed here, and leaves the room unchanged", async () => {
    const code = await addRoom();
    const before = await stored(code);
    for (const [field, value] of Object.entries({
      status: "available",
      code: "B-03",
      createRequestId: randomUUID(),
      statusUpdatedAt: "2026-11-18T00:00:00Z",
      isActive: false,
      photos: [],
      secretNote: "x",
    })) {
      const error = await rejection(updateRoom(code, { [field]: value }));
      expect(error.code).toBe("VALIDATION_ERROR");
      // A patch with only a forbidden field also counts as changing nothing,
      // which the schema reports on `input`.
      expect(error.details).toContainEqual({ field, message: UNKNOWN_FIELD_MESSAGE });
    }
    expect(await stored(code)).toEqual(before);
  });

  it("rejects an empty change, a negative price, and input that is not an object", async () => {
    const code = await addRoom();
    for (const patch of [{}, { monthlyPrice: -1 }, { roomType: " " }, null, "x"]) {
      const error = await rejection(updateRoom(code, patch));
      expect(error.code).toBe("VALIDATION_ERROR");
      expect(error.details?.length).toBeGreaterThan(0);
    }
  });
});
