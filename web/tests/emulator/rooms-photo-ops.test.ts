import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/server/errors";
import { getAdminStorage, getDb } from "@/lib/server/firebase";
import { newPhotoId, PHOTO_FILES, photoObjectPath, type PhotoFileName } from "@/lib/server/photo-files";
import { deleteRoomPhotoFiles } from "@/lib/server/photo-store";
import {
  addRoomPhoto,
  createRoom,
  getPublicRoom,
  INVALID_PHOTO_MESSAGE,
  PHOTO_LIST_CHANGED_MESSAGE,
  PHOTO_NOT_FOUND_MESSAGE,
  removeRoomPhoto,
  reorderRoomPhotos,
  roomNotFoundMessage,
  setRoomPhotoAltText,
  updateRoom,
} from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { clearEmulatorBeforeEach, TEST_ENV } from "./helpers";

// room-management task 6: removing, reordering, and describing photos in
// the repository, and deleting their stored objects (R8.1, R8.3, R8.4,
// R8.7; design K3, K4, KP4), against the Firestore and Storage emulators.
// Rooms and prices are made up.

clearEmulatorBeforeEach();

const CODE = "F-01";
const FILE_NAMES = Object.keys(PHOTO_FILES) as PhotoFileName[];
const roomDoc = () => getDb().collection("rooms").doc(CODE);
const stored = async () => (await roomDoc().get()).data()!;
const photoIds = async () => ((await stored()).photos as Array<{ id: string }>).map((photo) => photo.id);
const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

// A public room with `count` photo entries, in order.
async function roomWithPhotos(count: number): Promise<string[]> {
  await createRoom({
    code: CODE,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 705_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
  await updateRoom(CODE, { verificationStatus: "verified" });
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const id = newPhotoId();
    await addRoomPhoto(CODE, { id, altText: `Foto ${index + 1}`, width: 1280, height: 960 });
    ids.push(id);
  }
  return ids;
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

async function objectExists(photoId: string, file: PhotoFileName): Promise<boolean> {
  const [exists] = await getAdminStorage().bucket(TEST_ENV.STORAGE_BUCKET).file(photoObjectPath(CODE, photoId, file)).exists();
  return exists;
}

describe("removeRoomPhoto (R8.1, R8.3)", () => {
  it("writes the list again without the entry, with updatedAt, and says it removed it", async () => {
    const [first, second, third] = await roomWithPhotos(3);
    const before = await stored();
    await tick();
    expect(await removeRoomPhoto(CODE, second)).toEqual({ removed: true });
    const after = await stored();
    expect(await photoIds()).toEqual([first, third]);
    expect(after.photos[0]).toEqual(before.photos[0]);
    expect(after.updatedAt.toMillis()).toBeGreaterThan(before.updatedAt.toMillis());
  });

  it("changes the cover when the first photo goes", async () => {
    const [first, second] = await roomWithPhotos(2);
    await removeRoomPhoto(CODE, first);
    expect((await getPublicRoom(CODE))!.photos.map((photo) => photo.id)).toEqual([second]);
  });

  it("writes nothing for an ID that is not listed, so a repeat is safe", async () => {
    const [first] = await roomWithPhotos(2);
    await removeRoomPhoto(CODE, first);
    const before = await stored();
    for (const id of [first, newPhotoId(), "bukan-id", 7]) {
      expect(await removeRoomPhoto(CODE, id)).toEqual({ removed: false });
    }
    expect(await stored()).toEqual(before);
  });

  it("answers NOT_FOUND for an unknown room", async () => {
    const error = await rejection(removeRoomPhoto("TIDAK-ADA", newPhotoId()));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
  });
});

describe("reorderRoomPhotos (R8.4 to R8.6, KP4)", () => {
  it("stores the new order, keeping every entry as it was, and moves the cover", async () => {
    const [a, b, c] = await roomWithPhotos(3);
    const before = await stored();
    await tick();
    await reorderRoomPhotos(CODE, [c, a, b]);
    const after = await stored();
    expect(await photoIds()).toEqual([c, a, b]);
    const byId = (photos: Array<{ id: string }>) => Object.fromEntries(photos.map((photo) => [photo.id, photo]));
    expect(byId(after.photos)).toEqual(byId(before.photos));
    expect(after.updatedAt.toMillis()).toBeGreaterThan(before.updatedAt.toMillis());
    expect((await getPublicRoom(CODE))!.photos[0].id).toBe(c);
  });

  it("writes nothing for the order already stored", async () => {
    const ids = await roomWithPhotos(3);
    const before = await stored();
    await tick();
    await reorderRoomPhotos(CODE, ids);
    expect(await stored()).toEqual(before);
  });

  it.each([
    ["an ID missing", (ids: string[]) => ids.slice(0, 2)],
    ["an ID too many", (ids: string[]) => [...ids, newPhotoId()]],
    ["an unknown ID", (ids: string[]) => [ids[0], ids[1], newPhotoId()]],
    ["an ID twice", (ids: string[]) => [ids[0], ids[0], ids[1]]],
    ["an empty list", () => []],
    ["not a list", () => "semua"],
    ["a list that is not text", () => [1, 2, 3]],
  ])("answers VALIDATION_ERROR for a stale or broken order (%s) and writes nothing", async (_name, make) => {
    const ids = await roomWithPhotos(3);
    const before = await stored();
    const error = await rejection(reorderRoomPhotos(CODE, make(ids)));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(PHOTO_LIST_CHANGED_MESSAGE);
    expect(error.details).toEqual([{ field: "photoIds", message: PHOTO_LIST_CHANGED_MESSAGE }]);
    expect(await stored()).toEqual(before);
  });

  it("answers NOT_FOUND for an unknown room", async () => {
    expect((await rejection(reorderRoomPhotos("TIDAK-ADA", []))).code).toBe("NOT_FOUND");
  });
});

describe("setRoomPhotoAltText (R8.7, K3)", () => {
  it("stores the trimmed text on that entry only, with updatedAt", async () => {
    const [first, second] = await roomWithPhotos(2);
    const before = await stored();
    await tick();
    await setRoomPhotoAltText(CODE, second, "  Kamar dengan jendela besar  ");
    const after = await stored();
    expect(after.photos[1]).toEqual({ ...before.photos[1], altText: "Kamar dengan jendela besar" });
    expect(after.photos[0]).toEqual(before.photos[0]);
    expect(after.updatedAt.toMillis()).toBeGreaterThan(before.updatedAt.toMillis());
    expect(await photoIds()).toEqual([first, second]);
  });

  it.each([[""], ["   "], [null]])("stores %j as no text (null)", async (altText) => {
    const [first] = await roomWithPhotos(1);
    await setRoomPhotoAltText(CODE, first, altText);
    expect((await stored()).photos[0].altText).toBeNull();
  });

  it("accepts 150 characters and refuses 151 without a write", async () => {
    const [first] = await roomWithPhotos(1);
    await setRoomPhotoAltText(CODE, first, "a".repeat(150));
    const before = await stored();
    const error = await rejection(setRoomPhotoAltText(CODE, first, "a".repeat(151)));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.message).toBe(INVALID_PHOTO_MESSAGE);
    expect(error.details).toEqual([
      { field: "altText", message: "Teks alternatif foto paling panjang 150 karakter." },
    ]);
    expect(await stored()).toEqual(before);
  });

  it("refuses a text that is not text", async () => {
    const [first] = await roomWithPhotos(1);
    expect((await rejection(setRoomPhotoAltText(CODE, first, 5))).details!.map(({ field }) => field)).toEqual(["altText"]);
  });

  it("answers NOT_FOUND with a hint to reload for an ID that is not listed", async () => {
    await roomWithPhotos(1);
    const before = await stored();
    const error = await rejection(setRoomPhotoAltText(CODE, newPhotoId(), "Teks"));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(PHOTO_NOT_FOUND_MESSAGE);
    expect(await stored()).toEqual(before);
  });

  it("answers NOT_FOUND for an unknown room", async () => {
    const error = await rejection(setRoomPhotoAltText("TIDAK-ADA", newPhotoId(), "Teks"));
    expect(error.message).toBe(roomNotFoundMessage("TIDAK-ADA"));
  });
});

describe("deleteRoomPhotoFiles (R8.1, K4)", () => {
  it("deletes the three objects of the photo and leaves other photos alone", async () => {
    const [gone, kept] = [newPhotoId(), newPhotoId()];
    for (const id of [gone, kept]) {
      for (const file of FILE_NAMES) await saveObject(photoObjectPath(CODE, id, file), Buffer.from("x"), PHOTO_FILES[file]);
    }
    await deleteRoomPhotoFiles(CODE, gone);
    for (const file of FILE_NAMES) {
      expect(await objectExists(gone, file), file).toBe(false);
      expect(await objectExists(kept, file), file).toBe(true);
    }
  });

  it("counts objects that are already gone as deleted", async () => {
    const id = newPhotoId();
    await saveObject(photoObjectPath(CODE, id, "thumb.webp"), Buffer.from("x"), PHOTO_FILES["thumb.webp"]);
    await expect(deleteRoomPhotoFiles(CODE, id)).resolves.toBeUndefined();
    await expect(deleteRoomPhotoFiles(CODE, id)).resolves.toBeUndefined();
    expect(await objectExists(id, "thumb.webp")).toBe(false);
  });
});
