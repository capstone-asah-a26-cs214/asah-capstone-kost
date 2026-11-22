import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/rooms/[code]/photos/route";
import { GET } from "@/app/foto/[...path]/route";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE, STORAGE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getAdminStorage, getDb, Timestamp } from "@/lib/server/firebase";
import { JSON_CONTENT_TYPE } from "@/lib/server/http";
import { PHOTO_UPLOAD_UNCERTAIN_MESSAGE } from "@/lib/server/photo-store";
import { createRoom, getAdminRoom, PHOTO_LIMIT_MESSAGE, updateRoom } from "@/lib/server/rooms";
import { webRoot } from "../helpers/repo-files";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, emulatorContents, TEST_ENV } from "./helpers";

// Task 39: storing an upload (11.1, 11.6, 11.12 to 11.16) against the
// Firestore, Storage, and Authentication emulators. The photos are made with
// sharp while the test runs; none is a real photo.

const state = vi.hoisted(() => ({
  // Fail the save of this object (1-based count of saves in the test).
  failSaveAt: null as number | null,
  saves: 0,
  addPhotoError: null as Error | null,
  // Write the entry, then fail anyway: a transaction that committed after
  // the deadline had already answered (T53).
  addPhotoErrorAfterWrite: null as Error | null,
  revalidated: [] as unknown[],
}));

vi.mock("@/lib/server/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/storage")>();
  return {
    ...actual,
    saveObject: async (...args: Parameters<typeof actual.saveObject>) => {
      state.saves += 1;
      if (state.saves === state.failSaveAt) {
        throw new AppError("UPSTREAM_ERROR", STORAGE_UNAVAILABLE_MESSAGE);
      }
      return actual.saveObject(...args);
    },
  };
});

vi.mock("@/lib/server/rooms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/rooms")>();
  return {
    ...actual,
    addRoomPhoto: async (code: unknown, photo: unknown) => {
      if (state.addPhotoError) throw state.addPhotoError;
      const result = await actual.addRoomPhoto(code, photo);
      if (state.addPhotoErrorAfterWrite) throw state.addPhotoErrorAfterWrite;
      return result;
    },
  };
});

// revalidatePath needs a Next.js request; the call itself is what 11.16 asks.
vi.mock("@/lib/server/revalidate", () => ({
  revalidateRoomPages: (code: unknown) => {
    state.revalidated.push(code);
  },
}));

// The Storage emulator is not cleared between tests, so every test that
// lists the objects of a room uses a room code of its own.
clearEmulatorBeforeEach();

const ORIGIN = "http://localhost";
let sessionCookie = "";

beforeEach(async () => {
  state.failSaveAt = null;
  state.saves = 0;
  state.addPhotoError = null;
  state.addPhotoErrorAfterWrite = null;
  state.revalidated = [];
  sessionCookie = await sessionCookieFor(await createTestAccount({ admin: true }));
});

async function photoBytes(width = 1600, height = 1200): Promise<Uint8Array<ArrayBuffer>> {
  const data = await sharp({ create: { width, height, channels: 3, background: { r: 40, g: 120, b: 200 } } })
    .jpeg()
    .toBuffer();
  return new Uint8Array(data);
}

async function upload(code: string, altText?: string): Promise<Response> {
  const form = new FormData();
  form.append("file", new File([await photoBytes()], "foto.jpg", { type: "image/jpeg" }));
  if (altText !== undefined) form.append("alt_text", altText);
  const request = new Request(`${ORIGIN}/api/admin/rooms/${encodeURIComponent(code)}/photos`, {
    method: "POST",
    headers: { origin: ORIGIN, cookie: `__session=${sessionCookie}` },
    body: form,
  });
  const response = await POST(request, { params: Promise.resolve({ code }) });
  // The temporary 501 of task 38 is gone (owner decision, 21 November 2026).
  expect(response.status).not.toBe(501);
  return response;
}

async function addRoom(code: string, options: { photos?: number; verified?: boolean } = {}) {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 700_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
  if (options.verified) await updateRoom(code, { verificationStatus: "verified" });
  if (options.photos) {
    const photos = Array.from({ length: options.photos }, () => ({
      id: randomUUID(),
      altText: null,
      width: 1280,
      height: 960,
      createdAt: Timestamp.now(),
    }));
    await getDb().collection("rooms").doc(code).update({ photos });
  }
}

async function objectsOf(code: string): Promise<string[]> {
  const [files] = await getAdminStorage().bucket(TEST_ENV.STORAGE_BUCKET).getFiles({ prefix: `rooms/${code}/` });
  return files.map((file) => file.name).sort();
}

async function storedPhotos(code: string): Promise<Array<Record<string, unknown>>> {
  const snapshot = await getDb().collection("rooms").doc(code).get();
  return (snapshot.data()?.photos ?? []) as Array<Record<string, unknown>>;
}

async function errorOf(response: Response): Promise<{ code: string; message: string }> {
  expect(response.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
  return ((await response.json()) as { error: { code: string; message: string } }).error;
}

describe("a valid upload (11.1, 11.12, 11.16)", () => {
  it("answers 201 with the photo in the shape of the contract", async () => {
    await addRoom("S-01");
    const response = await upload("S-01", "  Tampak depan kamar  ");
    expect(response.status).toBe(201);
    expect(response.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const { data } = (await response.json()) as { data: Record<string, unknown> };
    expect(Object.keys(data).sort()).toEqual(["alt_text", "created_at", "height", "id", "urls", "width"]);
    const id = data.id as string;
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(data.alt_text).toBe("Tampak depan kamar");
    // Size of large.webp: 1600 x 1200 shrunk to 1280 wide.
    expect(data.width).toBe(1280);
    expect(data.height).toBe(960);
    expect(data.urls).toEqual({
      thumb: `/foto/S-01/${id}/thumb.webp`,
      large: `/foto/S-01/${id}/large.webp`,
      og: `/foto/S-01/${id}/og.jpg`,
    });

    const [entry] = await storedPhotos("S-01");
    expect(entry.id).toBe(id);
    expect(entry.altText).toBe("Tampak depan kamar");
    expect((entry.createdAt as Timestamp).toDate().toISOString()).toBe(data.created_at);
    expect(await objectsOf("S-01")).toEqual(
      [`rooms/S-01/${id}/large.webp`, `rooms/S-01/${id}/og.jpg`, `rooms/S-01/${id}/thumb.webp`],
    );
    expect(state.revalidated).toEqual(["S-01"]);
  });

  it("stores an empty alt_text as null, and a missing one as null", async () => {
    await addRoom("S-02");
    for (const altText of ["", undefined]) {
      const response = await upload("S-02", altText);
      expect(response.status).toBe(201);
      const { data } = (await response.json()) as { data: { alt_text: unknown } };
      expect(data.alt_text).toBeNull();
    }
    expect((await storedPhotos("S-02")).map((photo) => photo.altText)).toEqual([null, null]);
  });

  it("serves the stored files through /foto for a public room", async () => {
    await addRoom("S-03", { verified: true });
    const { data } = (await (await upload("S-03")).json()) as { data: { id: string } };
    const types = { "thumb.webp": "image/webp", "large.webp": "image/webp", "og.jpg": "image/jpeg" } as const;
    for (const [file, type] of Object.entries(types)) {
      const photoPath = ["S-03", data.id, file];
      const response = await GET(new Request(`${ORIGIN}/foto/${photoPath.join("/")}`), {
        params: Promise.resolve({ path: photoPath }),
      });
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe(type);
      const meta = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      expect(meta.format).toBe(type === "image/jpeg" ? "jpeg" : "webp");
    }
  });

  it("accepts a photo for a draft room that has 7 photos, making 8", async () => {
    await addRoom("S-07", { photos: 7 });
    const response = await upload("S-07");
    expect(response.status).toBe(201);
    expect(await storedPhotos("S-07")).toHaveLength(8);
  });
});

describe("two uploads at once for a room with 7 photos (11.6)", () => {
  it("stores one, refuses the other with 409, and leaves no objects of the refused one", async () => {
    await addRoom("S-17", { photos: 7 });
    const responses = await Promise.all([upload("S-17"), upload("S-17")]);
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409]);
    const refused = responses.find((response) => response.status === 409)!;
    const error = await errorOf(refused);
    expect(error).toEqual({ code: "PHOTO_LIMIT_REACHED", message: PHOTO_LIMIT_MESSAGE });
    const stored = responses.find((response) => response.status === 201)!;
    const { data } = (await stored.json()) as { data: { id: string } };

    expect(await storedPhotos("S-17")).toHaveLength(8);
    expect(await objectsOf("S-17")).toEqual(
      [`rooms/S-17/${data.id}/large.webp`, `rooms/S-17/${data.id}/og.jpg`, `rooms/S-17/${data.id}/thumb.webp`],
    );
  });
});

describe("a failure after the checks leaves nothing behind (11.13 to 11.15)", () => {
  it("Cloud Storage failing on the second object: 502, the first object removed, the room unchanged and still usable", async () => {
    await addRoom("S-01");
    const before = await emulatorContents();
    state.failSaveAt = 2;
    const response = await upload("S-01");
    expect(response.status).toBe(502);
    expect(await errorOf(response)).toEqual({ code: "UPSTREAM_ERROR", message: STORAGE_UNAVAILABLE_MESSAGE });
    expect(await emulatorContents()).toEqual(before);
    expect(state.revalidated).toEqual([]);

    // 11.15: the room can still be read and changed.
    await updateRoom("S-01", { name: "Kamar setelah gagal unggah" });
    expect((await getAdminRoom("S-01"))?.name).toBe("Kamar setelah gagal unggah");
  });

  it.each([
    ["PHOTO_LIMIT_REACHED", "S-33", 409, new AppError("PHOTO_LIMIT_REACHED", PHOTO_LIMIT_MESSAGE)],
    ["VALIDATION_ERROR", "S-34", 422, new AppError("VALIDATION_ERROR", "Data foto tidak sah.")],
  ] as const)(
    "a sure %s from the entry write: every object removed and the room unchanged (11.14, T53)",
    async (_name, code, status, error) => {
      await addRoom(code);
      const before = await emulatorContents();
      state.addPhotoError = error;
      const response = await upload(code);
      expect(response.status).toBe(status);
      expect((await errorOf(response)).code).toBe(error.code);
      expect(state.saves).toBe(3);
      expect(await objectsOf(code)).toEqual([]);
      expect(await emulatorContents()).toEqual(before);
      expect(state.revalidated).toEqual([]);
    },
  );

  it("the room gone while the photo was stored: the same 404 as an unknown code, and no objects left", async () => {
    await addRoom("S-21");
    state.addPhotoError = new AppError("NOT_FOUND", "Kamar S-21 tidak ditemukan.");
    const response = await upload("S-21");
    expect(response.status).toBe(404);
    const error = await errorOf(response);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).not.toContain("S-21");
    expect(await objectsOf("S-21")).toEqual([]);
  });
});

// T53 (owner decision, 22 November 2026): a deadline does not cancel the
// transaction of addRoomPhoto, so after a failure without a sure answer the
// entry may still be written. The objects stay, and the 503 says so.
describe("an entry write without a sure answer keeps the objects (11.14, T53)", () => {
  function logLines(): string[] {
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(" "));
      });
    }
    return lines;
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["SERVICE_UNAVAILABLE from the deadline or Firestore out of reach", "S-31", new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE)],
    ["an error that is not an AppError", "S-32", Object.assign(new Error("13 INTERNAL"), { code: 13 })],
  ] as const)("%s: 503 with the reload message, and the three objects kept", async (_name, code, error) => {
    await addRoom(code);
    const lines = logLines();
    state.addPhotoError = error;
    const response = await upload(code);
    expect(response.status).toBe(503);
    expect(await errorOf(response)).toEqual({ code: "SERVICE_UNAVAILABLE", message: PHOTO_UPLOAD_UNCERTAIN_MESSAGE });
    expect(PHOTO_UPLOAD_UNCERTAIN_MESSAGE).toMatch(/mungkin|belum bisa dipastikan/);
    expect(PHOTO_UPLOAD_UNCERTAIN_MESSAGE).toMatch(/[Mm]uat ulang daftar foto/);
    expect(state.saves).toBe(3);
    const objects = await objectsOf(code);
    expect(objects).toHaveLength(3);
    const photoId = objects[0].split("/")[2];
    expect(objects).toEqual([
      `rooms/${code}/${photoId}/large.webp`,
      `rooms/${code}/${photoId}/og.jpg`,
      `rooms/${code}/${photoId}/thumb.webp`,
    ]);
    expect(await storedPhotos(code)).toEqual([]);
    expect(state.revalidated).toEqual([]);
    // Logged without data: no room code and no photo ID.
    const log = lines.join("\n");
    expect(log).toContain("kept");
    expect(log).not.toContain(code);
    expect(log).not.toContain(photoId);
  });

  it("an entry committed after the 503 has every object, served by /foto with a manager session", async () => {
    await addRoom("S-35");
    logLines();
    state.addPhotoErrorAfterWrite = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    const response = await upload("S-35");
    expect(response.status).toBe(503);
    expect((await errorOf(response)).message).toBe(PHOTO_UPLOAD_UNCERTAIN_MESSAGE);

    const [entry, ...others] = await storedPhotos("S-35");
    expect(others).toEqual([]);
    const id = entry.id as string;
    expect(await objectsOf("S-35")).toEqual(
      [`rooms/S-35/${id}/large.webp`, `rooms/S-35/${id}/og.jpg`, `rooms/S-35/${id}/thumb.webp`],
    );
    // S-35 is a draft, so /foto serves it only with the manager's session.
    const types = { "thumb.webp": "image/webp", "large.webp": "image/webp", "og.jpg": "image/jpeg" } as const;
    for (const [file, type] of Object.entries(types)) {
      const photoPath = ["S-35", id, file];
      const served = await GET(
        new Request(`${ORIGIN}/foto/${photoPath.join("/")}`, { headers: { cookie: `__session=${sessionCookie}` } }),
        { params: Promise.resolve({ path: photoPath }) },
      );
      expect(served.status, file).toBe(200);
      expect(served.headers.get("Content-Type")).toBe(type);
      expect((await served.arrayBuffer()).byteLength).toBeGreaterThan(0);
    }
  });
});

describe("the temporary 501 of task 38 is gone (owner decision, 21 November 2026)", () => {
  it("is in neither the route nor the upload module", () => {
    for (const file of ["app/api/admin/rooms/[code]/photos/route.ts", "lib/server/photo-upload.ts", "lib/server/photo-store.ts"]) {
      const text = readFileSync(path.join(webRoot, file), "utf8");
      expect(text, file).not.toMatch(/\b501\b/);
      expect(text, file).not.toContain("UPLOAD_NOT_READY");
    }
  });
});
