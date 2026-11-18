import "server-only";

import sharp from "sharp";
import { AppError } from "./errors";

// Checks and processes one room photo (requirements 11.10, 11.11). Everything
// happens in memory: the photo arrives as a Buffer and the three derivatives
// leave as Buffers. Nothing is written to disk, and the original file is
// never kept. Storing the derivatives is the caller's job, through the
// storage adapter.
//
// sharp strips all metadata from its output unless told to keep it, so the
// derivatives carry no EXIF, including no GPS location. The orientation is
// applied to the pixels first, so a photo taken sideways stays upright.

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// The stored derivatives and the content type each is served with (design.md,
// "Foto").
export const PHOTO_FILES = {
  "thumb.webp": "image/webp",
  "large.webp": "image/webp",
  "og.jpg": "image/jpeg",
} as const;

export type PhotoFileName = keyof typeof PHOTO_FILES;
export type PhotoFormat = "jpeg" | "png" | "webp";

export const THUMB_MAX_WIDTH = 480;
export const LARGE_MAX_WIDTH = 1280;
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

// Used by the photo route (app/foto/[...path]/route.ts) for every 404.
export const PHOTO_NOT_FOUND_MESSAGE = "Foto tidak ditemukan.";

// Stored files never change; a new photo always gets a new photo ID
// (docs/api-contract.md 3.2), so a year-long, immutable cache is safe
// [turunan].
export const PUBLIC_PHOTO_CACHE_CONTROL = "public, max-age=31536000, immutable";

export const PHOTO_TOO_LARGE_MESSAGE = "Foto paling besar 5 MB. Perkecil foto, lalu unggah lagi.";
export const PHOTO_FORMAT_MESSAGE = "Format foto harus JPEG, PNG, atau WebP.";

export type ProcessedPhoto = {
  // Size of large.webp, stored with the photo entry so pages do not shift.
  width: number;
  height: number;
  files: Record<PhotoFileName, Buffer>;
};

export function isPhotoFileName(value: string): value is PhotoFileName {
  return Object.hasOwn(PHOTO_FILES, value);
}

// rooms/{code}/{photoId}/{file} in the photo bucket.
export function photoObjectPath(code: string, photoId: string, file: PhotoFileName): string {
  return `rooms/${code}/${photoId}/${file}`;
}

function startsWith(data: Buffer, bytes: number[], offset = 0): boolean {
  return data.length >= offset + bytes.length && bytes.every((byte, i) => data[offset + i] === byte);
}

// Recognises the format from the file's first bytes, never from its name or
// declared type (11.4).
export function detectPhotoFormat(data: Buffer): PhotoFormat | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  // "RIFF", four bytes of length, then "WEBP".
  if (startsWith(data, [0x52, 0x49, 0x46, 0x46]) && startsWith(data, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "webp";
  }
  return null;
}

// Size before format, the order of 11.2.
export function checkPhoto(data: Buffer): PhotoFormat {
  if (data.length > MAX_PHOTO_BYTES) {
    throw new AppError("PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);
  }
  const format = detectPhotoFormat(data);
  if (!format) throw new AppError("UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  return format;
}

export async function processPhoto(data: Buffer): Promise<ProcessedPhoto> {
  checkPhoto(data);
  // autoOrient turns the pixels by the EXIF Orientation tag. failOn
  // "warning" is sharp's default and its advice for untrusted input.
  const source = sharp(data, { autoOrient: true, failOn: "warning" });
  try {
    const [thumb, large, og] = await Promise.all([
      source
        .clone()
        .resize({ width: THUMB_MAX_WIDTH, withoutEnlargement: true })
        .webp()
        .toBuffer(),
      source
        .clone()
        .resize({ width: LARGE_MAX_WIDTH, withoutEnlargement: true })
        .webp()
        .toBuffer({ resolveWithObject: true }),
      source.clone().resize(OG_WIDTH, OG_HEIGHT, { fit: "cover" }).jpeg().toBuffer(),
    ]);
    return {
      width: large.info.width,
      height: large.info.height,
      files: { "thumb.webp": thumb, "large.webp": large.data, "og.jpg": og },
    };
  } catch {
    // The first bytes looked like a photo, but the file could not be read,
    // for example a damaged or cut-off file [turunan].
    throw new AppError("UNSUPPORTED_MEDIA_TYPE", PHOTO_FORMAT_MESSAGE);
  }
}
