import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";

// The test photo of room-management task 13, made while the test runs and
// never committed (owner, 23 November 2026). It is a real JPEG file:
// - shown upright it is 3000 x 4000 pixels, red in its top half and blue in
//   its bottom half, with seeded noise, so it is above the 5 MB upload limit
//   and the same on every run;
// - its pixels are stored on their side (4000 x 3000) with EXIF Orientation 6,
//   "turn 90 degrees clockwise to show", as a phone camera writes them;
// - its EXIF carries made-up GPS coordinates, 0°0'1" S and 0°0'1" E, a point in
//   the sea, not a place of anyone.
// sharp makes the JPEG without metadata; the EXIF block is written here by
// hand, after the start marker. tests/fixtures/exif-reader.ts, which reads
// it back, shares no code with this file.

export const PHOTO_SHOWN_WIDTH = 3000;
export const PHOTO_SHOWN_HEIGHT = 4000;
export const TOP_COLOUR = [200, 40, 40] as const;
export const BOTTOM_COLOUR = [40, 40, 200] as const;

// mulberry32, a small seeded generator: the same noise on every run.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shownPixels(): Buffer {
  const random = seeded(20261123);
  const pixels = Buffer.alloc(PHOTO_SHOWN_WIDTH * PHOTO_SHOWN_HEIGHT * 3);
  for (let y = 0; y < PHOTO_SHOWN_HEIGHT; y += 1) {
    const colour = y < PHOTO_SHOWN_HEIGHT / 2 ? TOP_COLOUR : BOTTOM_COLOUR;
    for (let x = 0; x < PHOTO_SHOWN_WIDTH; x += 1) {
      const at = (y * PHOTO_SHOWN_WIDTH + x) * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        const noise = Math.round((random() - 0.5) * 80);
        pixels[at + channel] = Math.max(0, Math.min(255, colour[channel] + noise));
      }
    }
  }
  return pixels;
}

// One TIFF IFD entry, little-endian: tag, type, count, value or offset.
function entry(tag: number, type: number, count: number, value: number): Buffer {
  const bytes = Buffer.alloc(12);
  bytes.writeUInt16LE(tag, 0);
  bytes.writeUInt16LE(type, 2);
  bytes.writeUInt32LE(count, 4);
  if (type === 3 && count === 1) bytes.writeUInt16LE(value, 8);
  else if (type === 2 && count <= 4) bytes.write(String.fromCharCode(value), 8, "latin1");
  else bytes.writeUInt32LE(value, 8);
  return bytes;
}

const SHORT = 3;
const LONG = 4;
const ASCII = 2;
const RATIONAL = 5;

// The APP1 segment: "Exif\0\0", then a little-endian TIFF block with IFD0
// (Orientation and the pointer to the GPS IFD) and the GPS IFD (latitude
// and longitude with their references), followed by the six rationals of
// the two coordinates.
function exifSegment(options: { gps: boolean }): Buffer {
  const header = Buffer.from("II*\0\x08\0\0\0", "latin1");
  const ifd0Count = options.gps ? 2 : 1;
  const ifd0Size = 2 + ifd0Count * 12 + 4;
  const gpsOffset = 8 + ifd0Size;
  const gpsSize = 2 + 4 * 12 + 4;
  const rationalsOffset = gpsOffset + gpsSize;
  const ifd0 = Buffer.concat([
    Buffer.from([ifd0Count, 0]),
    entry(0x0112, SHORT, 1, 6),
    ...(options.gps ? [entry(0x8825, LONG, 1, gpsOffset)] : []),
    Buffer.alloc(4),
  ]);
  const parts = [header, ifd0];
  if (options.gps) {
    const gps = Buffer.concat([
      Buffer.from([4, 0]),
      entry(0x0001, ASCII, 2, "S".charCodeAt(0)),
      entry(0x0002, RATIONAL, 3, rationalsOffset),
      entry(0x0003, ASCII, 2, "E".charCodeAt(0)),
      entry(0x0004, RATIONAL, 3, rationalsOffset + 24),
      Buffer.alloc(4),
    ]);
    // 0/1 degrees, 0/1 minutes, 1/1 seconds, for each coordinate.
    const rationals = Buffer.alloc(48);
    for (const [index, value] of [0, 0, 1, 0, 0, 1].entries()) {
      rationals.writeUInt32LE(value, index * 8);
      rationals.writeUInt32LE(1, index * 8 + 4);
    }
    parts.push(gps, rationals);
  }
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), ...parts]);
  const segment = Buffer.alloc(4);
  segment.writeUInt16BE(0xffe1, 0);
  segment.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([segment, body]);
}

export type ExifPhoto = { path: string; bytes: Buffer };

// Writes the photo to a new folder under the system's temp folder.
export async function makeExifPhoto(options: { gps: boolean } = { gps: true }): Promise<ExifPhoto> {
  const jpeg = await sharp(shownPixels(), {
    raw: { width: PHOTO_SHOWN_WIDTH, height: PHOTO_SHOWN_HEIGHT, channels: 3 },
  })
    // Stored on its side: turned back by 90 degrees, so that Orientation 6
    // turns it upright again.
    .rotate(270)
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4" })
    .toBuffer();
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("sharp did not write a JPEG.");
  const bytes = Buffer.concat([jpeg.subarray(0, 2), exifSegment(options), jpeg.subarray(2)]);
  const file = path.join(mkdtempSync(path.join(tmpdir(), "kost-web-foto-uji-")), "foto-uji-exif.jpg");
  writeFileSync(file, bytes);
  return { path: file, bytes };
}
