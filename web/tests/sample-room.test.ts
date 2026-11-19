import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { roomCreateSchema } from "@/lib/schemas/room";
import { MAX_PHOTO_BYTES, checkPhoto, processPhoto } from "@/lib/server/photos";
import { webRoot } from "./helpers/repo-files";

// Task 21: data/simulated/sample-room.json (6.20, 22.9).

const sampleFile = path.join(webRoot, "..", "data", "simulated", "sample-room.json");
const sample = JSON.parse(readFileSync(sampleFile, "utf8"));

describe("simulated sample room", () => {
  it("is labelled as simulated data inside the file", () => {
    expect(sample.label).toMatch(/^DATA SIMULASI\. Bukan data Kost Umik Susi\./);
  });

  it("is room CONTOH-01 at Rp750.000 with simulated data and status (22.9)", () => {
    expect(sample.room).toMatchObject({
      code: "CONTOH-01",
      monthlyPrice: 750000,
      dataSource: "simulated",
      statusSource: "simulated",
    });
  });

  it("passes the schema the repository uses", () => {
    const result = roomCreateSchema.safeParse({ ...sample.room, requestId: randomUUID() });
    expect(result.success, result.success ? "" : result.error.message).toBe(true);
  });

  it("does not use Rp600 ribu, the interview example (6.20)", () => {
    for (const file of [sampleFile, path.join(webRoot, "scripts", "seed-sample-room.ts")]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/600[.,]?000|600 ?ribu|600rb/i);
    }
  });
});

// Task 23, Q5: the sample photo is a generated image, not a photo of a room.
describe("generated sample photo", () => {
  const photo = readFileSync(path.join(webRoot, "..", "data", "simulated", "foto-contoh.jpg"));

  it("is a 1600 x 1200 JPEG of at most 5 MB", async () => {
    expect(photo.length).toBeLessThanOrEqual(MAX_PHOTO_BYTES);
    expect(checkPhoto(photo)).toBe("jpeg");
    const metadata = await sharp(photo).metadata();
    expect([metadata.format, metadata.width, metadata.height]).toEqual(["jpeg", 1600, 1200]);
  });

  it("passes processPhoto and its derivatives carry no EXIF", async () => {
    const result = await processPhoto(photo);
    expect([result.width, result.height]).toEqual([1280, 960]);
    for (const [name, file] of Object.entries(result.files)) {
      expect((await sharp(file).metadata()).exif, name).toBeUndefined();
    }
  });
});
