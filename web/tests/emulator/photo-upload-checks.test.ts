import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/admin/rooms/[code]/photos/route";
import { FORBIDDEN_ORIGIN_MESSAGE, UNAUTHENTICATED_MESSAGE } from "@/lib/server/admin-action";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { JSON_CONTENT_TYPE } from "@/lib/server/http";
import {
  FILE_NOT_A_FILE_MESSAGE,
  INVALID_UPLOAD_MESSAGE,
  MAX_UPLOAD_BODY_BYTES,
  MISSING_FILE_MESSAGE,
  NOT_MULTIPART_MESSAGE,
  ONE_FILE_MESSAGE,
  UNKNOWN_PART_MESSAGE,
  UPLOAD_ROOM_NOT_FOUND_MESSAGE,
} from "@/lib/server/photo-upload";
import { MAX_PHOTO_BYTES, PHOTO_FORMAT_MESSAGE, PHOTO_TOO_LARGE_MESSAGE } from "@/lib/server/photos";
import { createRoom, PHOTO_LIMIT_MESSAGE } from "@/lib/server/rooms";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";

// Task 38: the checks of POST /api/admin/rooms/{code}/photos and their error
// codes (11.2 to 11.5, 11.7 to 11.9, 11.13), against the Firestore, Storage,
// and Authentication emulators. The route handler is called with real
// Request objects, bodies of more than 5 MB included. Storing a real photo is
// tested in photo-upload-store.test.ts (task 39).
//
// The bytes are made up: a "JPEG" here is three marker bytes and zeros,
// enough for the format check, which reads only the first bytes. Past every
// check, such a file cannot be read as a photo and is refused with 415.

// Firestore failing on the room read is injected here; the deadline itself is
// tested in rooms-unreachable.test.ts.
const failure = vi.hoisted(() => ({ roomRead: null as Error | null }));
vi.mock("@/lib/server/rooms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/rooms")>();
  return {
    ...actual,
    getAdminRoom: (code: unknown) => (failure.roomRead ? Promise.reject(failure.roomRead) : actual.getAdminRoom(code)),
  };
});

clearEmulatorBeforeEach();

const ORIGIN = "http://localhost";
const MB = 1024 * 1024;
let sessionCookie = "";

beforeEach(async () => {
  failure.roomRead = null;
  sessionCookie = await sessionCookieFor(await createTestAccount({ admin: true }));
});

const jpegBytes = (size = 1024) => {
  const bytes = new Uint8Array(size);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes;
};
const textBytes = (size = 1024): Uint8Array<ArrayBuffer> => new TextEncoder().encode("bukan foto ".repeat(Math.ceil(size / 11)).slice(0, size));

function photoForm(parts: Array<[string, Uint8Array<ArrayBuffer> | string, string?]>): FormData {
  const form = new FormData();
  for (const [name, value, fileName] of parts) {
    if (typeof value === "string") form.append(name, value);
    else form.append(name, new File([value], fileName ?? "foto.jpg", { type: "image/jpeg" }));
  }
  return form;
}

type UploadOptions = {
  body?: BodyInit | ReadableStream<Uint8Array> | null;
  headers?: Record<string, string>;
  origin?: string | null;
  cookie?: string | null;
};

function upload(code: string, options: UploadOptions = {}): Promise<Response> {
  const headers = new Headers(options.headers);
  const origin = options.origin === undefined ? ORIGIN : options.origin;
  if (origin !== null) headers.set("origin", origin);
  const cookie = options.cookie === undefined ? sessionCookie : options.cookie;
  if (cookie !== null) headers.set("cookie", `__session=${cookie}`);
  const body = options.body === undefined ? photoForm([["file", jpegBytes()]]) : options.body;
  const request = new Request(`${ORIGIN}/api/admin/rooms/${encodeURIComponent(code)}/photos`, {
    method: "POST",
    headers,
    body,
    duplex: "half",
  } as RequestInit);
  return POST(request, { params: Promise.resolve({ code }) });
}

// A body stream that counts what the route pulls from it. highWaterMark 0
// means nothing is pulled before the route asks for it.
function countingStream(total: number, chunkSize = 64 * 1024, fill = 0) {
  const state = { pulled: 0, cancelled: false };
  const stream = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (state.pulled >= total) {
          controller.close();
          return;
        }
        const size = Math.min(chunkSize, total - state.pulled);
        state.pulled += size;
        controller.enqueue(new Uint8Array(size).fill(fill));
      },
      cancel() {
        state.cancelled = true;
      },
    },
    { highWaterMark: 0 },
  );
  return { stream, state };
}

async function addRoom(code: string, photoCount = 0) {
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
  if (photoCount > 0) {
    const photos = Array.from({ length: photoCount }, () => ({
      id: randomUUID(),
      altText: null,
      width: 1280,
      height: 960,
      createdAt: Timestamp.now(),
    }));
    await getDb().collection("rooms").doc(code).update({ photos });
  }
}

async function expectError(response: Response, status: number, code: string, message: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get("Content-Type")).toBe(JSON_CONTENT_TYPE);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const body = (await response.json()) as { error: { code: string; message: string; details?: unknown } };
  expect(body.error.code).toBe(code);
  expect(body.error.message).toBe(message);
  return body.error;
}

// 11.13: a refused upload leaves no new object in the bucket and no change in
// any document.
async function unchangedBy(call: () => Promise<Response>): Promise<Response> {
  const before = await emulatorContents();
  const response = await call();
  expect(await emulatorContents()).toEqual(before);
  return response;
}

describe("each check and its error code", () => {
  it("answers 403 without an Origin header and with another Origin, before the session (9.13)", async () => {
    await addRoom("C-01");
    for (const origin of [null, "https://lain.example.test"]) {
      const response = await unchangedBy(() => upload("C-01", { origin, cookie: null }));
      await expectError(response, 403, "FORBIDDEN", FORBIDDEN_ORIGIN_MESSAGE);
    }
  });

  it("answers 401 without a session cookie and with a cookie of an account without the admin claim", async () => {
    await addRoom("C-01");
    const notAdmin = await sessionCookieFor(await createTestAccount({ admin: false }));
    for (const cookie of [null, notAdmin]) {
      const response = await unchangedBy(() => upload("C-01", { cookie }));
      await expectError(response, 401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    }
  });

  it("answers 404 for an unknown code and for a code that cannot exist (11.9)", async () => {
    for (const code of ["TIDAK-ADA", "kode rusak!"]) {
      const response = await unchangedBy(() => upload(code));
      await expectError(response, 404, "NOT_FOUND", UPLOAD_ROOM_NOT_FOUND_MESSAGE);
    }
  });

  it("answers 503 when Firestore cannot be reached while the room is read", async () => {
    failure.roomRead = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    const response = await upload("C-01");
    await expectError(response, 503, "SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
  });

  it("answers 400 for a body that is not multipart, and for a broken multipart body (11.8)", async () => {
    await addRoom("C-01");
    const cases: UploadOptions[] = [
      { body: JSON.stringify({ file: "x" }), headers: { "content-type": "application/json" } },
      { body: "--x\r\nrusak", headers: { "content-type": "multipart/form-data; boundary=x" } },
      { body: "isi", headers: { "content-type": "multipart/form-data" } },
    ];
    for (const options of cases) {
      const response = await unchangedBy(() => upload("C-01", options));
      await expectError(response, 400, "BAD_REQUEST", NOT_MULTIPART_MESSAGE);
    }
  });

  it("answers 422 without a file part, with two files, and with the file sent as text (11.7)", async () => {
    await addRoom("C-01");
    const cases: Array<[FormData, string]> = [
      [photoForm([["alt_text", "Kamar depan"]]), MISSING_FILE_MESSAGE],
      [photoForm([["file", jpegBytes()], ["file", jpegBytes()]]), ONE_FILE_MESSAGE],
      [photoForm([["file", "bukan berkas"]]), FILE_NOT_A_FILE_MESSAGE],
    ];
    for (const [body, message] of cases) {
      const response = await unchangedBy(() => upload("C-01", { body }));
      const error = await expectError(response, 422, "VALIDATION_ERROR", INVALID_UPLOAD_MESSAGE);
      expect(error.details).toEqual([{ field: "file", message }]);
    }
  });

  it("answers 422 for alt_text over 150 characters and for an unknown part", async () => {
    await addRoom("C-01");
    const tooLong = await unchangedBy(() =>
      upload("C-01", { body: photoForm([["file", jpegBytes()], ["alt_text", "a".repeat(151)]]) }),
    );
    const error = await expectError(tooLong, 422, "VALIDATION_ERROR", INVALID_UPLOAD_MESSAGE);
    expect(error.details).toEqual([{ field: "alt_text", message: expect.stringContaining("150") }]);

    const unknown = await unchangedBy(() =>
      upload("C-01", { body: photoForm([["file", jpegBytes()], ["harga", "1"]]) }),
    );
    const unknownError = await expectError(unknown, 422, "VALIDATION_ERROR", INVALID_UPLOAD_MESSAGE);
    expect(unknownError.details).toEqual([{ field: "harga", message: UNKNOWN_PART_MESSAGE }]);
  });

  it("answers 415 for text named .jpg and sent as image/jpeg (11.4)", async () => {
    await addRoom("C-01");
    const response = await unchangedBy(() =>
      upload("C-01", { body: photoForm([["file", textBytes(), "kamar.jpg"]]) }),
    );
    await expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  });

  it("answers 409 for a room that already has 8 photos (11.5)", async () => {
    await addRoom("C-08", 8);
    const response = await unchangedBy(() => upload("C-08"));
    await expectError(response, 409, "PHOTO_LIMIT_REACHED", PHOTO_LIMIT_MESSAGE);
  });

  it("lets a draft room with 7 photos through every check, then refuses bytes that are no photo, storing nothing", async () => {
    await addRoom("C-07", 7);
    const response = await unchangedBy(() => upload("C-07"));
    await expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  });
});

describe("a body of more than 5 MB (11.3, T40)", () => {
  it("answers 413 from an honest Content-Length above the limit without reading the body", async () => {
    await addRoom("C-01");
    const { stream, state } = countingStream(6 * MB);
    const response = await unchangedBy(() =>
      upload("C-01", {
        body: stream,
        headers: { "content-type": "multipart/form-data; boundary=x", "content-length": String(6 * MB) },
      }),
    );
    await expectError(response, 413, "PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
    expect(state.pulled).toBe(0);
  });

  it("counts the bytes and stops reading when a Content-Length of 1000 lies", async () => {
    await addRoom("C-01");
    const chunk = 64 * 1024;
    const { stream, state } = countingStream(6 * MB, chunk);
    const response = await unchangedBy(() =>
      upload("C-01", {
        body: stream,
        headers: { "content-type": "multipart/form-data; boundary=x", "content-length": "1000" },
      }),
    );
    await expectError(response, 413, "PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
    console.info(`lying Content-Length: ${state.pulled} bytes pulled of ${6 * MB}, limit ${MAX_UPLOAD_BODY_BYTES}`);
    expect(state.pulled).toBeGreaterThan(MAX_UPLOAD_BODY_BYTES);
    expect(state.pulled).toBeLessThanOrEqual(MAX_UPLOAD_BODY_BYTES + 2 * chunk);
    await vi.waitFor(() => expect(state.cancelled).toBe(true));
  });

  it("counts the bytes and stops reading when there is no Content-Length", async () => {
    await addRoom("C-01");
    const chunk = 64 * 1024;
    const { stream, state } = countingStream(6 * MB, chunk);
    const response = await unchangedBy(() =>
      upload("C-01", { body: stream, headers: { "content-type": "multipart/form-data; boundary=x" } }),
    );
    await expectError(response, 413, "PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
    expect(state.pulled).toBeLessThanOrEqual(MAX_UPLOAD_BODY_BYTES + 2 * chunk);
    await vi.waitFor(() => expect(state.cancelled).toBe(true));
  });

  it("answers 413 for a file just above 5 MB inside a body below the limit", async () => {
    await addRoom("C-01");
    const response = await unchangedBy(() =>
      upload("C-01", { body: photoForm([["file", jpegBytes(MAX_PHOTO_BYTES + 1)]]) }),
    );
    await expectError(response, 413, "PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
  });

  it("lets a file of exactly 5 MB through the size check", async () => {
    await addRoom("C-01");
    const response = await unchangedBy(() =>
      upload("C-01", { body: photoForm([["file", jpegBytes(MAX_PHOTO_BYTES)]]) }),
    );
    // Past the size check; the made-up bytes are then no readable photo.
    await expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  });
});

describe("a request failing two checks gets the earliest error (11.2)", () => {
  it("no session and too large: 401, and the body is never read", async () => {
    await addRoom("C-01");
    const { stream, state } = countingStream(6 * MB);
    const response = await upload("C-01", {
      cookie: null,
      body: stream,
      headers: { "content-type": "multipart/form-data; boundary=x" },
    });
    await expectError(response, 401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    expect(state.pulled).toBe(0);
  });

  it("unknown code and too large: 404, and the body is never read", async () => {
    const { stream, state } = countingStream(6 * MB);
    const response = await upload("TIDAK-ADA", {
      body: stream,
      headers: { "content-type": "multipart/form-data; boundary=x" },
    });
    await expectError(response, 404, "NOT_FOUND", UPLOAD_ROOM_NOT_FOUND_MESSAGE);
    expect(state.pulled).toBe(0);
  });

  it("unknown code and wrong format: 404", async () => {
    const response = await upload("TIDAK-ADA", { body: photoForm([["file", textBytes()]]) });
    await expectError(response, 404, "NOT_FOUND", UPLOAD_ROOM_NOT_FOUND_MESSAGE);
  });

  it("too large and wrong format: 413", async () => {
    await addRoom("C-01");
    const response = await upload("C-01", { body: photoForm([["file", textBytes(MAX_PHOTO_BYTES + 1)]]) });
    await expectError(response, 413, "PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
  });

  it("wrong format and 8 photos: 415", async () => {
    await addRoom("C-08", 8);
    const response = await upload("C-08", { body: photoForm([["file", textBytes()]]) });
    await expectError(response, 415, "UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  });

  it("not multipart and 8 photos: 400; no file and 8 photos: 422", async () => {
    await addRoom("C-08", 8);
    const notMultipart = await upload("C-08", { body: "{}", headers: { "content-type": "application/json" } });
    await expectError(notMultipart, 400, "BAD_REQUEST", NOT_MULTIPART_MESSAGE);
    const noFile = await upload("C-08", { body: photoForm([["alt_text", "x"]]) });
    await expectError(noFile, 422, "VALIDATION_ERROR", INVALID_UPLOAD_MESSAGE);
  });
});

describe("a refusal before the body is read closes the connection (T42)", () => {
  const sixMegabytes = () => ({
    body: countingStream(6 * MB).stream,
    headers: { "content-type": "multipart/form-data; boundary=x", "content-length": String(6 * MB) },
  });

  it("sends Connection: close with 403, 401, 404, and 413 from the size check", async () => {
    await addRoom("C-01");
    const refusals = [
      { response: await upload("C-01", { ...sixMegabytes(), origin: null }), status: 403 },
      { response: await upload("C-01", { ...sixMegabytes(), cookie: null }), status: 401 },
      { response: await upload("TIDAK-ADA", sixMegabytes()), status: 404 },
      { response: await upload("C-01", sixMegabytes()), status: 413 },
    ];
    for (const { response, status } of refusals) {
      expect(response.status).toBe(status);
      expect(response.headers.get("Connection")).toBe("close");
    }
  });

  it("keeps the connection for refusals after the whole body was read", async () => {
    await addRoom("C-08", 8);
    const afterReading = [
      { response: await upload("C-08", { body: "{}", headers: { "content-type": "application/json" } }), status: 400 },
      { response: await upload("C-08", { body: photoForm([["alt_text", "x"]]) }), status: 422 },
      { response: await upload("C-08", { body: photoForm([["file", textBytes()]]) }), status: 415 },
      { response: await upload("C-08"), status: 409 },
    ];
    for (const { response, status } of afterReading) {
      expect(response.status).toBe(status);
      expect(response.headers.get("Connection")).toBeNull();
    }
  });
});
