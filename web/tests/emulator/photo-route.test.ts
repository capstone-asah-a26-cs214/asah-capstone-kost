import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/foto/[...path]/route";
import { getDb, Timestamp } from "@/lib/server/firebase";
import {
  PHOTO_NOT_FOUND_MESSAGE,
  photoObjectPath,
  PUBLIC_PHOTO_CACHE_CONTROL,
  type PhotoFileName,
} from "@/lib/server/photo-files";
import { createRoom, updateRoom } from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 17: requirements 12.1, 12.3 to 12.6, and 12.8 against the Firestore
// and Storage emulators. 12.7 is in photo-route-unreachable.test.ts.
// The stored bytes are made up; they are not real photos.

// 12.5: a public room's photo must not call Firebase Authentication. The
// Admin Auth getter is replaced by a spy that fails loudly if it is used.
const auth = vi.hoisted(() => ({ calls: 0 }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getAdminAuth: () => {
      auth.calls += 1;
      throw new Error("Firebase Authentication must not be called for a public photo.");
    },
  };
});

clearEmulatorBeforeEach();

const FILES: PhotoFileName[] = ["thumb.webp", "large.webp", "og.jpg"];
const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

function get(path: string[]): Promise<Response> {
  const url = `http://localhost/foto/${path.map(encodeURIComponent).join("/")}`;
  return GET(new Request(url), { params: Promise.resolve({ path }) });
}

// A room with one photo entry and its three objects. Object paths carry a
// random photo ID, so objects from earlier tests never match.
async function roomWithPhoto(code: string, options: { verified?: boolean } = {}) {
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
  if (options.verified ?? true) await updateRoom(code, { verificationStatus: "verified" });
  const photoId = randomUUID();
  await roomDoc(code).update({
    photos: [{ id: photoId, altText: null, width: 1280, height: 960, createdAt: Timestamp.now() }],
  });
  const bytes = {} as Record<PhotoFileName, Buffer>;
  for (const file of FILES) {
    bytes[file] = Buffer.from(`${code}/${photoId}/${file} isi uji`);
    await saveObject(photoObjectPath(code, photoId, file), bytes[file], "application/octet-stream");
  }
  return { photoId, bytes };
}

async function expectNotFound(response: Response) {
  expect(response.status).toBe(404);
  expect(response.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({
    error: { code: "NOT_FOUND", message: PHOTO_NOT_FOUND_MESSAGE },
  });
}

describe("photo of a public room (12.1, 12.5, 12.8)", () => {
  it("serves each of the three files with its type and a long public cache", async () => {
    const { photoId, bytes } = await roomWithPhoto("F-01");
    for (const file of FILES) {
      const response = await get(["F-01", photoId, file]);
      expect(response.status, file).toBe(200);
      expect(response.headers.get("Content-Type")).toBe(
        file === "og.jpg" ? "image/jpeg" : "image/webp",
      );
      expect(response.headers.get("Cache-Control")).toBe(PUBLIC_PHOTO_CACHE_CONTROL);
      expect(response.headers.get("Content-Length")).toBe(String(bytes[file].length));
      expect(Buffer.from(await response.arrayBuffer()).equals(bytes[file])).toBe(true);
    }
    expect(auth.calls).toBe(0);
  });
});

describe("everything else is the same 404 (12.3, 12.4)", () => {
  it("answers a path with the wrong number of parts", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    await expectNotFound(await get(["F-01", photoId]));
    await expectNotFound(await get(["F-01", photoId, "og.jpg", "x"]));
    await expectNotFound(await get([]));
  });

  it("answers a code that is not written in stored form, or cannot exist", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    await expectNotFound(await get(["f-01", photoId, "og.jpg"]));
    await expectNotFound(await get([" F-01", photoId, "og.jpg"]));
    await expectNotFound(await get(["F".repeat(21), photoId, "og.jpg"]));
  });

  it("answers an unknown code", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    await expectNotFound(await get(["F-99", photoId, "og.jpg"]));
  });

  it("answers a photo ID that is not listed for that room, even one of another room", async () => {
    await roomWithPhoto("F-01");
    const other = await roomWithPhoto("F-02");
    await expectNotFound(await get(["F-01", randomUUID(), "og.jpg"]));
    await expectNotFound(await get(["F-01", other.photoId, "og.jpg"]));
  });

  it("answers a photo removed from the room even while its objects are still in the bucket", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    expect((await get(["F-01", photoId, "og.jpg"])).status).toBe(200);
    // The entry is gone from the room, for example after a photo was removed
    // and deleting its objects failed part-way.
    await roomDoc("F-01").update({ photos: [] });
    await expectNotFound(await get(["F-01", photoId, "og.jpg"]));
  });

  it("answers a file name other than the three derivatives", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    for (const file of ["original.jpg", "og.png", "OG.JPG", "../og.jpg", "thumb.webp.bak", ""]) {
      await expectNotFound(await get(["F-01", photoId, file]));
    }
  });

  it("answers a draft room and an inactive room without sending the file", async () => {
    const draft = await roomWithPhoto("F-03", { verified: false });
    await expectNotFound(await get(["F-03", draft.photoId, "og.jpg"]));

    const inactive = await roomWithPhoto("F-04");
    await roomDoc("F-04").update({ isActive: false });
    await expectNotFound(await get(["F-04", inactive.photoId, "og.jpg"]));
  });

  it("answers a listed photo whose object is gone", async () => {
    await roomWithPhoto("F-01");
    const missingId = randomUUID();
    await roomDoc("F-01").update({
      photos: [{ id: missingId, altText: null, width: 10, height: 10, createdAt: Timestamp.now() }],
    });
    await expectNotFound(await get(["F-01", missingId, "og.jpg"]));
  });

  it("gives every 404 the same status, headers, and body", async () => {
    const { photoId } = await roomWithPhoto("F-01");
    const draft = await roomWithPhoto("F-03", { verified: false });
    const answers = await Promise.all([
      get(["F-01", photoId]),
      get(["F-99", photoId, "og.jpg"]),
      get(["F-01", randomUUID(), "og.jpg"]),
      get(["F-01", photoId, "original.jpg"]),
      get(["F-03", draft.photoId, "og.jpg"]),
    ]);
    const shapes = await Promise.all(
      answers.map(async (response) => ({
        status: response.status,
        headers: [...response.headers.entries()].sort(),
        body: await response.text(),
      })),
    );
    for (const shape of shapes) expect(shape).toEqual(shapes[0]);
    expect(auth.calls).toBe(0);
  });
});

describe("a room taken out of the catalog (12.6)", () => {
  it("answers 404 for the next request after the room becomes a draft or inactive", async () => {
    const { photoId } = await roomWithPhoto("F-05");
    expect((await get(["F-05", photoId, "thumb.webp"])).status).toBe(200);

    await updateRoom("F-05", { verificationStatus: "draft" });
    await expectNotFound(await get(["F-05", photoId, "thumb.webp"]));

    await updateRoom("F-05", { verificationStatus: "verified" });
    expect((await get(["F-05", photoId, "thumb.webp"])).status).toBe(200);
    await roomDoc("F-05").update({ isActive: false });
    await expectNotFound(await get(["F-05", photoId, "thumb.webp"]));
  });
});
