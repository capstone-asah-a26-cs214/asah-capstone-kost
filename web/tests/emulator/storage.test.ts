import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { deleteObject, openObjectStream, saveObject } from "@/lib/server/storage";
import { TEST_ENV } from "./helpers";

// Task 15: requirements 1.6 and 5.4 against the Storage emulator. The bucket
// is TEST_ENV.STORAGE_BUCKET, a demo name. Each test uses its own random
// object path, so no test sees another test's objects and the emulator does
// not have to be cleared.

const objectPath = (name: string) => `tests/${randomUUID()}/${name}`;

async function readAll(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk as Buffer));
  return Buffer.concat(chunks);
}

describe("storage adapter against the Storage emulator (5.4)", () => {
  it("uses the bucket from STORAGE_BUCKET", () => {
    expect(process.env.STORAGE_BUCKET).toBe(TEST_ENV.STORAGE_BUCKET);
  });

  it("saves an object and reads the same bytes and content type back", async () => {
    const path = objectPath("thumb.webp");
    // Arbitrary bytes, not a real photo.
    const data = Buffer.from(Array.from({ length: 3000 }, (_, index) => index % 251));
    await saveObject(path, data, "image/webp");

    const stored = await openObjectStream(path);
    expect(stored).not.toBeNull();
    expect(stored!.contentType).toBe("image/webp");
    expect(stored!.size).toBe(data.length);
    expect((await readAll(stored!.stream)).equals(data)).toBe(true);
  });

  it("writes to the Storage emulator, not to Google", async () => {
    const path = objectPath("check.webp");
    await saveObject(path, Buffer.from("photo"), "image/webp");
    // The emulator's Cloud Storage JSON API, with its admin token "owner".
    const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
    const url = `http://${host}/storage/v1/b/${TEST_ENV.STORAGE_BUCKET}/o/${encodeURIComponent(path)}`;
    const response = await fetch(url, { headers: { Authorization: "Bearer owner" } });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      name: path,
      bucket: TEST_ENV.STORAGE_BUCKET,
      contentType: "image/webp",
    });
  });

  it("replaces an object saved again at the same path", async () => {
    const path = objectPath("og.jpg");
    await saveObject(path, Buffer.from("first"), "image/jpeg");
    await saveObject(path, Buffer.from("second"), "image/jpeg");
    const stored = await openObjectStream(path);
    expect((await readAll(stored!.stream)).toString()).toBe("second");
  });

  it("deletes an object, after which it cannot be opened", async () => {
    const path = objectPath("large.webp");
    await saveObject(path, Buffer.from("photo"), "image/webp");
    await deleteObject(path);
    await expect(openObjectStream(path)).resolves.toBeNull();
  });

  it("gives null for an object that never existed", async () => {
    await expect(openObjectStream(objectPath("missing.webp"))).resolves.toBeNull();
  });

  it("does not fail when deleting an object that is already gone", async () => {
    const path = objectPath("gone.webp");
    await expect(deleteObject(path)).resolves.toBeUndefined();
    await saveObject(path, Buffer.from("photo"), "image/webp");
    await deleteObject(path);
    await expect(deleteObject(path)).resolves.toBeUndefined();
  });
});
