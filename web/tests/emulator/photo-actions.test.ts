import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/foto/[...path]/route";
import { SESSION_COOKIE_NAME } from "@/lib/server/auth";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE, STORAGE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getAdminStorage, getDb } from "@/lib/server/firebase";
import { newPhotoId, PHOTO_FILES, photoObjectPath, type PhotoFileName } from "@/lib/server/photo-files";
import { addRoomPhoto, createRoom, PHOTO_LIST_CHANGED_MESSAGE, updateRoom } from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { TestCookieStore } from "../helpers/cookie-store";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, TEST_ENV } from "./helpers";

// room-management task 8: the photo actions with a valid admin session,
// against the Firestore, Storage, and Authentication emulators (R8.1 to
// R8.3, R8.8, R8.9, R9.2; K4, KP5). Without a session they are refused by
// the guard tests of project-foundation (9.10, 9.12). Rooms are made up;
// the Storage emulator is not cleared between tests, so each test uses a
// room code of its own.

const state = vi.hoisted(() => ({
  cookies: undefined as unknown,
  revalidated: [] as string[],
  failDeleteObject: false,
  failRemoveEntry: null as Error | null,
}));

vi.mock("next/headers", () => ({ cookies: async () => state.cookies }));

vi.mock("@/lib/server/revalidate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/revalidate")>();
  return {
    ...actual,
    revalidateAfterRoomChange: (_input: unknown, data: { code: string }) => {
      state.revalidated.push(data.code);
    },
  };
});

// Storage that fails to delete, after the entry is gone (K4).
vi.mock("@/lib/server/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/storage")>();
  return {
    ...actual,
    deleteObject: async (...args: Parameters<typeof actual.deleteObject>) => {
      if (state.failDeleteObject) throw new AppError("UPSTREAM_ERROR", STORAGE_UNAVAILABLE_MESSAGE);
      return actual.deleteObject(...args);
    },
  };
});

// Firestore out of reach at the first step: the repository gives
// SERVICE_UNAVAILABLE at its deadline (shown for removeRoomPhoto itself in
// rooms-unreachable.test.ts).
vi.mock("@/lib/server/rooms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/rooms")>();
  return {
    ...actual,
    removeRoomPhoto: async (...args: Parameters<typeof actual.removeRoomPhoto>) => {
      if (state.failRemoveEntry) throw state.failRemoveEntry;
      return actual.removeRoomPhoto(...args);
    },
  };
});

const actions = await import("@/app/pengelola/(panel)/actions");

clearEmulatorBeforeEach();

const FILE_NAMES = Object.keys(PHOTO_FILES) as PhotoFileName[];
const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const photoIds = async (code: string) =>
  (((await roomDoc(code).get()).data()?.photos ?? []) as Array<{ id: string }>).map((photo) => photo.id);

beforeEach(async () => {
  state.revalidated = [];
  state.failDeleteObject = false;
  state.failRemoveEntry = null;
  const account = await createTestAccount({ admin: true });
  state.cookies = new TestCookieStore({ [SESSION_COOKIE_NAME]: await sessionCookieFor(account) });
});

afterEach(() => {
  vi.restoreAllMocks();
});

// A public room with `count` photos, each with its three objects stored.
async function roomWithPhotos(code: string, count: number): Promise<string[]> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 735_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
  await updateRoom(code, { verificationStatus: "verified" });
  const ids: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const id = newPhotoId();
    for (const file of FILE_NAMES) await saveObject(photoObjectPath(code, id, file), Buffer.from(`foto ${index}`), PHOTO_FILES[file]);
    await addRoomPhoto(code, { id, altText: null, width: 1280, height: 960 });
    ids.push(id);
  }
  state.revalidated = [];
  return ids;
}

async function objectsOf(code: string, photoId: string): Promise<boolean[]> {
  const bucket = getAdminStorage().bucket(TEST_ENV.STORAGE_BUCKET);
  return Promise.all(FILE_NAMES.map(async (file) => (await bucket.file(photoObjectPath(code, photoId, file)).exists())[0]));
}

// The photo route as anyone without a session sees it.
async function servedStatus(code: string, photoId: string, file: PhotoFileName): Promise<number> {
  const path = [code, photoId, file];
  const response = await GET(new Request(`http://localhost/foto/${path.join("/")}`), { params: Promise.resolve({ path }) });
  return response.status;
}

async function call(action: (input: unknown) => Promise<unknown>, input: unknown): Promise<unknown> {
  try {
    return await action(input);
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    throw new Error(`The action threw${typeof digest === "string" ? ` (${digest})` : ""}.`);
  }
}

describe("deletePhotoAction (R8.1 to R8.3, K4)", () => {
  it("removes the entry, then the three objects, and revalidates", async () => {
    const [gone, kept] = await roomWithPhotos("D-01", 2);
    expect(await call(actions.deletePhotoAction, { code: "d-01", photoId: gone })).toEqual({ ok: true, data: { code: "D-01" } });
    expect(await photoIds("D-01")).toEqual([kept]);
    expect(await objectsOf("D-01", gone)).toEqual([false, false, false]);
    expect(await objectsOf("D-01", kept)).toEqual([true, true, true]);
    expect(state.revalidated).toEqual(["D-01"]);
    expect(await servedStatus("D-01", gone, "large.webp")).toBe(404);
  });

  it("still succeeds when Storage fails after the entry is gone, logs without the code or ID, and /foto answers 404 (KP5)", async () => {
    const [gone] = await roomWithPhotos("D-02", 1);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    state.failDeleteObject = true;
    expect(await call(actions.deletePhotoAction, { code: "D-02", photoId: gone })).toEqual({ ok: true, data: { code: "D-02" } });
    state.failDeleteObject = false;

    expect(await photoIds("D-02")).toEqual([]);
    expect(await objectsOf("D-02", gone)).toEqual([true, true, true]);
    const logged = errors.mock.calls.map((args) => args.join(" ")).join("\n");
    expect(logged).toContain("Photo delete:");
    expect(logged).not.toContain("D-02");
    expect(logged).not.toContain(gone);
    for (const file of FILE_NAMES) expect(await servedStatus("D-02", gone, file), file).toBe(404);
    expect(state.revalidated).toEqual(["D-02"]);
  });

  it("fails with SERVICE_UNAVAILABLE when Firestore is out of reach, and the photo stays (R8.9)", async () => {
    const [photo] = await roomWithPhotos("D-03", 1);
    state.failRemoveEntry = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    expect(await call(actions.deletePhotoAction, { code: "D-03", photoId: photo })).toEqual({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE", message: FIRESTORE_UNAVAILABLE_MESSAGE },
    });
    expect(await photoIds("D-03")).toEqual([photo]);
    expect(await objectsOf("D-03", photo)).toEqual([true, true, true]);
    expect(await servedStatus("D-03", photo, "large.webp")).toBe(200);
    expect(state.revalidated).toEqual([]);
  });

  it("succeeds again for a photo already deleted, without touching objects (R8.3)", async () => {
    const [photo] = await roomWithPhotos("D-04", 1);
    await call(actions.deletePhotoAction, { code: "D-04", photoId: photo });
    // An object under the same ID again, to show a repeat leaves it alone.
    await saveObject(photoObjectPath("D-04", photo, "thumb.webp"), Buffer.from("sisa"), PHOTO_FILES["thumb.webp"]);
    expect(await call(actions.deletePhotoAction, { code: "D-04", photoId: photo })).toEqual({ ok: true, data: { code: "D-04" } });
    expect((await objectsOf("D-04", photo))[0]).toBe(true);
  });

  it("answers NOT_FOUND for an unknown room", async () => {
    expect(await call(actions.deletePhotoAction, { code: "TIDAK-ADA", photoId: newPhotoId() })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(state.revalidated).toEqual([]);
  });
});

describe("reorderPhotosAction (R8.4 to R8.6)", () => {
  it("stores the new order, so the cover changes, and revalidates", async () => {
    const [a, b] = await roomWithPhotos("R-01", 2);
    expect(await call(actions.reorderPhotosAction, { code: "R-01", photoIds: [b, a] })).toEqual({ ok: true, data: { code: "R-01" } });
    expect(await photoIds("R-01")).toEqual([b, a]);
    expect(state.revalidated).toEqual(["R-01"]);
  });

  it("refuses a stale order with the message to reload, without revalidating", async () => {
    const [a] = await roomWithPhotos("R-02", 2);
    expect(await call(actions.reorderPhotosAction, { code: "R-02", photoIds: [a] })).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: PHOTO_LIST_CHANGED_MESSAGE,
        details: [{ field: "photoIds", message: PHOTO_LIST_CHANGED_MESSAGE }],
      },
    });
    expect(state.revalidated).toEqual([]);
  });
});

describe("setPhotoAltTextAction (R8.7)", () => {
  it("stores the text and revalidates", async () => {
    const [photo] = await roomWithPhotos("T-01", 1);
    expect(await call(actions.setPhotoAltTextAction, { code: "T-01", photoId: photo, altText: " Kamar terang " })).toEqual({
      ok: true,
      data: { code: "T-01" },
    });
    expect((await roomDoc("T-01").get()).data()!.photos[0].altText).toBe("Kamar terang");
    expect(state.revalidated).toEqual(["T-01"]);
  });

  it("refuses more than 150 characters on the altText field, without writing", async () => {
    const [photo] = await roomWithPhotos("T-02", 1);
    const result = await call(actions.setPhotoAltTextAction, { code: "T-02", photoId: photo, altText: "a".repeat(151) });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR", details: [{ field: "altText", message: "Teks alternatif foto paling panjang 150 karakter." }] },
    });
    expect((await roomDoc("T-02").get()).data()!.photos[0].altText).toBeNull();
    expect(state.revalidated).toEqual([]);
  });
});
