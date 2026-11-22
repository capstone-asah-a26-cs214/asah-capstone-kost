import { randomUUID } from "node:crypto";
import type { Auth } from "firebase-admin/auth";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/foto/[...path]/route";
import { getDb, Timestamp } from "@/lib/server/firebase";
import {
  PHOTO_NOT_FOUND_MESSAGE,
  photoObjectPath,
  PUBLIC_PHOTO_CACHE_CONTROL,
  type PhotoFileName,
} from "@/lib/server/photo-files";
import { createRoom, deactivateRoom, updateRoom } from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach } from "./helpers";
import { authAt, deleteAuthApps, findClosedPort } from "./unreachable-auth";

// Task 40: the manager-session branch of GET /foto/... (12.2, 12.3, 12.5,
// 12.9) against the Firestore, Storage, and Authentication emulators. The
// stored bytes are made up; they are not real photos.

// Every Admin Auth use is counted, and can be pointed at an Authentication
// that cannot be reached (closed port).
const auth = vi.hoisted(() => ({ calls: 0, override: null as Auth | null }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getAdminAuth: () => {
      auth.calls += 1;
      return auth.override ?? actual.getAdminAuth();
    },
  };
});

clearEmulatorBeforeEach();

let adminCookie = "";
let notAdminCookie = "";

beforeEach(async () => {
  auth.override = null;
  adminCookie = await sessionCookieFor(await createTestAccount({ admin: true }));
  notAdminCookie = await sessionCookieFor(await createTestAccount({ admin: false }));
  auth.calls = 0;
});

afterAll(async () => {
  await deleteAuthApps();
});

const FILE: PhotoFileName = "large.webp";

async function roomWithPhoto(code: string, state: "draft" | "inactive" | "public") {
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
  if (state !== "draft") await updateRoom(code, { verificationStatus: "verified" });
  if (state === "inactive") await deactivateRoom(code);
  const photoId = randomUUID();
  await getDb()
    .collection("rooms")
    .doc(code)
    .update({ photos: [{ id: photoId, altText: null, width: 1280, height: 960, createdAt: Timestamp.now() }] });
  const bytes = Buffer.from(`${code}/${photoId}/${FILE} isi uji`);
  await saveObject(photoObjectPath(code, photoId, FILE), bytes, "image/webp");
  auth.calls = 0;
  return { photoId, bytes };
}

function get(code: string, photoId: string, cookie?: string): Promise<Response> {
  const path = [code, photoId, FILE];
  const headers = cookie === undefined ? undefined : { cookie: `__session=${cookie}` };
  return GET(new Request(`http://localhost/foto/${path.join("/")}`, { headers }), {
    params: Promise.resolve({ path }),
  });
}

async function expectNotFound(response: Response) {
  expect(response.status).toBe(404);
  expect(response.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.get("Set-Cookie")).toBeNull();
  expect(await response.json()).toEqual({ error: { code: "NOT_FOUND", message: PHOTO_NOT_FOUND_MESSAGE } });
}

describe("a draft or inactive room with a valid manager session (12.2)", () => {
  it("serves a draft room's photo with private, no-store", async () => {
    const { photoId, bytes } = await roomWithPhoto("D-01", "draft");
    const response = await get("D-01", photoId, adminCookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
  });

  it("serves an inactive room's photo with private, no-store", async () => {
    const { photoId, bytes } = await roomWithPhoto("D-02", "inactive");
    const response = await get("D-02", photoId, adminCookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
  });

  it("still answers 404 for a photo ID that is not listed, even with a session", async () => {
    await roomWithPhoto("D-03", "draft");
    await expectNotFound(await get("D-03", randomUUID(), adminCookie));
    // An unlisted photo is refused before the session is looked at.
    expect(auth.calls).toBe(0);
  });
});

describe("a draft or inactive room without a valid manager session (12.3)", () => {
  it("answers the same 404 without a cookie, and does not call Firebase Authentication", async () => {
    const { photoId } = await roomWithPhoto("D-04", "draft");
    await expectNotFound(await get("D-04", photoId));
    await expectNotFound(await get("D-04", photoId, ""));
    expect(auth.calls).toBe(0);
  });

  it("answers the same 404 for a session without the admin claim and for a broken cookie", async () => {
    const { photoId } = await roomWithPhoto("D-05", "inactive");
    await expectNotFound(await get("D-05", photoId, notAdminCookie));
    await expectNotFound(await get("D-05", photoId, "bukan-cookie-sesi"));
  });
});

describe("a session that cannot be checked (12.9, T16)", () => {
  it("answers the same 404 for a draft room when Firebase Authentication cannot be reached", async () => {
    const { photoId } = await roomWithPhoto("D-06", "draft");
    auth.override = authAt(await findClosedPort());
    await expectNotFound(await get("D-06", photoId, adminCookie));
    expect(auth.calls).toBeGreaterThan(0);
  });

  it("still serves a public room's photo with a cookie, without calling Firebase Authentication (12.5)", async () => {
    const { photoId, bytes } = await roomWithPhoto("D-07", "public");
    auth.override = authAt(await findClosedPort());
    const response = await get("D-07", photoId, adminCookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe(PUBLIC_PHOTO_CACHE_CONTROL);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes);
    expect(auth.calls).toBe(0);
  });
});
