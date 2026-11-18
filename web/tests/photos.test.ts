import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/server/errors";
import {
  detectPhotoFormat,
  MAX_PHOTO_BYTES,
  PHOTO_FORMAT_MESSAGE,
  PHOTO_TOO_LARGE_MESSAGE,
  photoObjectPath,
  processPhoto,
} from "@/lib/server/photos";
import { webRoot } from "./helpers/repo-files";

// Task 16: requirements 11.10 and 11.11. Every photo here is made by the test
// with sharp. None is a real photo, and the GPS position is made up.

function plain(width: number, height: number) {
  return sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } },
  });
}

// A JPEG carrying camera EXIF and a made-up GPS position in IFD3.
function jpegWithGps(width: number, height: number): Promise<Buffer> {
  return plain(width, height)
    .withExif({
      IFD0: { Make: "UjiKamera", Model: "Model Uji" },
      IFD3: {
        GPSLatitudeRef: "S",
        GPSLatitude: "7/1 20/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "112/1 47/1 0/1",
      },
    })
    .jpeg()
    .toBuffer();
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

describe("derivatives (11.10)", () => {
  it("makes thumb.webp, large.webp, and og.jpg with the right sizes and formats", async () => {
    const result = await processPhoto(await jpegWithGps(2000, 1500));

    const thumb = await sharp(result.files["thumb.webp"]).metadata();
    const large = await sharp(result.files["large.webp"]).metadata();
    const og = await sharp(result.files["og.jpg"]).metadata();
    expect([thumb.format, thumb.width, thumb.height]).toEqual(["webp", 480, 360]);
    expect([large.format, large.width, large.height]).toEqual(["webp", 1280, 960]);
    expect([og.format, og.width, og.height]).toEqual(["jpeg", 1200, 630]);
    expect([result.width, result.height]).toEqual([1280, 960]);
  });

  it("does not enlarge a small photo, except og.jpg, which always has the preview size", async () => {
    const result = await processPhoto(await plain(300, 200).png().toBuffer());
    const thumb = await sharp(result.files["thumb.webp"]).metadata();
    const large = await sharp(result.files["large.webp"]).metadata();
    const og = await sharp(result.files["og.jpg"]).metadata();
    expect([thumb.width, thumb.height]).toEqual([300, 200]);
    expect([large.width, large.height]).toEqual([300, 200]);
    expect([og.width, og.height]).toEqual([1200, 630]);
  });

  it("accepts JPEG, PNG, and WebP", async () => {
    for (const input of [
      await plain(640, 480).jpeg().toBuffer(),
      await plain(640, 480).png().toBuffer(),
      await plain(640, 480).webp().toBuffer(),
    ]) {
      const result = await processPhoto(input);
      expect([result.width, result.height]).toEqual([640, 480]);
    }
  });
});

describe("EXIF and GPS location are removed (11.10)", () => {
  it("leaves no EXIF in any derivative of a photo that had camera and GPS EXIF", async () => {
    const input = await jpegWithGps(1600, 1200);
    const before = await sharp(input).metadata();
    // The test photo really carries EXIF with a GPS position.
    expect(before.exif).toBeInstanceOf(Buffer);
    expect(before.exif!.includes(Buffer.from("UjiKamera"))).toBe(true);

    const result = await processPhoto(input);
    for (const [name, file] of Object.entries(result.files)) {
      const after = await sharp(file).metadata();
      expect(after.exif, name).toBeUndefined();
      expect(after.orientation, name).toBeUndefined();
      // No EXIF block in the bytes either: no "Exif\0\0" header, no EXIF
      // chunk, and no camera name.
      expect(file.includes(Buffer.from("Exif\0\0")), name).toBe(false);
      expect(file.includes(Buffer.from("EXIF")), name).toBe(false);
      expect(file.includes(Buffer.from("UjiKamera")), name).toBe(false);
    }
  });
});

describe("orientation (11.10)", () => {
  it("turns a photo taken sideways upright and drops the orientation tag", async () => {
    // 400 x 200 pixels stored with orientation 6: shown turned 90 degrees.
    const input = await plain(400, 200).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect((await sharp(input).metadata()).orientation).toBe(6);

    const result = await processPhoto(input);
    expect([result.width, result.height]).toEqual([200, 400]);
    const large = await sharp(result.files["large.webp"]).metadata();
    expect([large.width, large.height]).toEqual([200, 400]);
    expect(large.orientation).toBeUndefined();
  });
});

describe("rejected files (11.3, 11.4)", () => {
  it("rejects a file over 5 MB before looking at its format", async () => {
    const tooLarge = Buffer.alloc(MAX_PHOTO_BYTES + 1, 0x41);
    const error = await rejection(processPhoto(tooLarge));
    expect(error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(error.message).toBe(PHOTO_TOO_LARGE_MESSAGE);
    expect(error.message).toContain("5 MB");
  });

  it("lets exactly 5 MB through the size check", async () => {
    const atLimit = Buffer.alloc(MAX_PHOTO_BYTES, 0x41);
    const error = await rejection(processPhoto(atLimit));
    expect(error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("rejects files that are not JPEG, PNG, or WebP, whatever they claim to be", async () => {
    const gif = await plain(20, 20).gif().toBuffer();
    for (const data of [
      Buffer.from("bukan gambar"),
      Buffer.from("%PDF-1.7\n%âã\n"),
      Buffer.from("GIF89a"),
      gif,
      Buffer.alloc(0),
    ]) {
      const error = await rejection(processPhoto(data));
      expect(error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
      expect(error.message).toBe(PHOTO_FORMAT_MESSAGE);
      expect(error.message).toMatch(/JPEG.*PNG.*WebP/);
    }
  });

  it("rejects a damaged file that only starts like a JPEG", async () => {
    const damaged = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 0x33)]);
    expect(detectPhotoFormat(damaged)).toBe("jpeg");
    const error = await rejection(processPhoto(damaged));
    expect(error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("recognises the formats from their first bytes", async () => {
    expect(detectPhotoFormat(await plain(8, 8).jpeg().toBuffer())).toBe("jpeg");
    expect(detectPhotoFormat(await plain(8, 8).png().toBuffer())).toBe("png");
    expect(detectPhotoFormat(await plain(8, 8).webp().toBuffer())).toBe("webp");
    expect(detectPhotoFormat(Buffer.from("RIFF\0\0\0\0WAVE"))).toBeNull();
  });
});

describe("in memory only, original not kept (11.11)", () => {
  it("returns the three derivatives as buffers and nothing else", async () => {
    const result = await processPhoto(await plain(800, 600).jpeg().toBuffer());
    expect(Object.keys(result.files).sort()).toEqual(["large.webp", "og.jpg", "thumb.webp"]);
    for (const file of Object.values(result.files)) expect(Buffer.isBuffer(file)).toBe(true);
  });

  it("never touches the file system in lib/server/photos.ts", () => {
    const source = readFileSync(path.join(webRoot, "lib", "server", "photos.ts"), "utf8");
    expect(source).not.toMatch(/["'](node:)?fs(\/promises)?["']/);
    expect(source).not.toMatch(/tmpdir|toFile\(|writeFile/);
  });

  it("builds object paths under rooms/{code}/{photoId}", () => {
    expect(photoObjectPath("B-01", "p1", "og.jpg")).toBe("rooms/B-01/p1/og.jpg");
  });
});
