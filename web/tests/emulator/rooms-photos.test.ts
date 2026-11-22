import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MAX_PHOTOS_PER_ROOM } from "@/lib/schemas/photo";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { newPhotoId } from "@/lib/server/photo-files";
import {
  addRoomPhoto,
  createRoom,
  INVALID_PHOTO_MESSAGE,
  PHOTO_LIMIT_MESSAGE,
  roomNotFoundMessage,
} from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 37: requirements 11.6 and 11.12 against the Firestore emulator. 6.21
// for addRoomPhoto is in rooms-unreachable.test.ts.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

async function addRoom(code = "F-01"): Promise<string> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
  return code;
}

const entry = (overrides: Record<string, unknown> = {}) => ({
  id: newPhotoId(),
  altText: "Foto uji",
  width: 1280,
  height: 960,
  ...overrides,
});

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

const photosOf = async (code: string) =>
  ((await roomDoc(code).get()).get("photos") ?? []) as Array<Record<string, unknown>>;

describe("adding a photo entry (11.12)", () => {
  it("appends the entry with the server's time and changes updatedAt", async () => {
    const code = await addRoom();
    const before = (await roomDoc(code).get()).get("updatedAt") as Timestamp;
    const photo = entry();

    await new Promise((resolve) => setTimeout(resolve, 20));
    await addRoomPhoto(code, photo);

    const photos = await photosOf(code);
    expect(photos).toHaveLength(1);
    expect(photos[0]).toMatchObject(photo);
    expect(photos[0].createdAt).toBeInstanceOf(Timestamp);
    const after = (await roomDoc(code).get()).get("updatedAt") as Timestamp;
    expect(after.toMillis()).toBeGreaterThan(before.toMillis());
  });

  it("keeps the order of addition, so the first photo stays the cover", async () => {
    const code = await addRoom();
    const ids = [newPhotoId(), newPhotoId(), newPhotoId()];
    for (const id of ids) await addRoomPhoto(code, entry({ id }));
    expect((await photosOf(code)).map((photo) => photo.id)).toEqual(ids);
  });

  it("stores an empty alternative text as null", async () => {
    const code = await addRoom();
    await addRoomPhoto(code, entry({ altText: "   " }));
    expect((await photosOf(code))[0].altText).toBeNull();
  });

  it("treats the same photo ID again as done, without a second entry", async () => {
    const code = await addRoom();
    const photo = entry();
    await addRoomPhoto(code, photo);
    await addRoomPhoto(code, photo);
    expect(await photosOf(code)).toHaveLength(1);
  });

  it("makes a new ID each time", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newPhotoId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("the limit of 8 photos (11.5, 11.6)", () => {
  it(`rejects photo ${MAX_PHOTOS_PER_ROOM + 1} and leaves the room unchanged`, async () => {
    const code = await addRoom();
    for (let i = 0; i < MAX_PHOTOS_PER_ROOM; i += 1) await addRoomPhoto(code, entry());
    const before = (await roomDoc(code).get()).data();

    const error = await rejection(addRoomPhoto(code, entry()));
    expect(error.code).toBe("PHOTO_LIMIT_REACHED");
    expect(error.message).toBe(PHOTO_LIMIT_MESSAGE);
    expect(error.message).toContain("8 foto");
    expect((await roomDoc(code).get()).data()).toEqual(before);
  });

  it("keeps at most 8 when two additions to a room with 7 photos arrive together", async () => {
    const code = await addRoom();
    for (let i = 0; i < MAX_PHOTOS_PER_ROOM - 1; i += 1) await addRoomPhoto(code, entry());

    const results = await Promise.allSettled([
      addRoomPhoto(code, entry()),
      addRoomPhoto(code, entry()),
    ]);

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const failed = results.filter((result) => result.status === "rejected");
    expect(failed).toHaveLength(1);
    expect((failed[0] as PromiseRejectedResult).reason).toMatchObject({ code: "PHOTO_LIMIT_REACHED" });
    expect(await photosOf(code)).toHaveLength(MAX_PHOTOS_PER_ROOM);
  });
});

describe("rejected additions write nothing", () => {
  it("answers an unknown code with NOT_FOUND and creates no room", async () => {
    const error = await rejection(addRoomPhoto("Z-99", entry()));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("Z-99"));
    expect((await roomDoc("Z-99").get()).exists).toBe(false);
  });

  it("answers a code that cannot be a room code with NOT_FOUND", async () => {
    const error = await rejection(addRoomPhoto("bukan kode/!", entry()));
    expect(error.code).toBe("NOT_FOUND");
  });

  it.each([
    ["an ID that is not a UUID", { id: "foto-1" }, "id"],
    ["a too long alternative text", { altText: "a".repeat(151) }, "altText"],
    ["a width that is not a whole number", { width: 12.5 }, "width"],
    ["a missing height", { height: undefined }, "height"],
    ["an unknown field", { createdAt: "2026-11-18" }, "createdAt"],
  ])("rejects %s with VALIDATION_ERROR", async (_label, overrides, field) => {
    const code = await addRoom();
    const before = (await roomDoc(code).get()).data();
    const error = await rejection(addRoomPhoto(code, entry(overrides)));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(INVALID_PHOTO_MESSAGE);
    expect(error.details?.map((detail) => detail.field)).toContain(field);
    expect((await roomDoc(code).get()).data()).toEqual(before);
  });
});
