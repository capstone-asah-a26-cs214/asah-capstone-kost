import "server-only";

// Names, types, and object paths of stored photo derivatives (design.md,
// "Foto"). Kept apart from photos.ts so the photo route, which only serves
// stored files, never loads the native image library (sharp).

export const PHOTO_FILES = {
  "thumb.webp": "image/webp",
  "large.webp": "image/webp",
  "og.jpg": "image/jpeg",
} as const;

export type PhotoFileName = keyof typeof PHOTO_FILES;

export function isPhotoFileName(value: string): value is PhotoFileName {
  return Object.hasOwn(PHOTO_FILES, value);
}

// rooms/{code}/{photoId}/{file} in the photo bucket.
export function photoObjectPath(code: string, photoId: string, file: PhotoFileName): string {
  return `rooms/${code}/${photoId}/${file}`;
}

// Used by the photo route (app/foto/[...path]/route.ts) for every 404.
export const PHOTO_NOT_FOUND_MESSAGE = "Foto tidak ditemukan.";

// Stored files never change; a new photo always gets a new photo ID
// (docs/api-contract.md 3.2), so a year-long, immutable cache is safe
// [turunan].
export const PUBLIC_PHOTO_CACHE_CONTROL = "public, max-age=31536000, immutable";
