import "server-only";

import { AppError, type ErrorCode } from "./errors";
import { addRoomPhoto } from "./rooms";
import {
  newPhotoId,
  PHOTO_FILES,
  photoObjectPath,
  photoUrlPath,
  type PhotoFileName,
} from "./photo-files";
import { processPhoto } from "./photos";
import { deleteObject, saveObject } from "./storage";

// Stores one checked room photo (requirements 11.1, 11.10 to 11.15; task 39):
//
// 1. processPhoto makes the three derivatives in memory, EXIF removed. A file
//    that looked like a photo but cannot be read is UNSUPPORTED_MEDIA_TYPE.
// 2. The derivatives are saved to the bucket under a new photo ID.
// 3. The entry is added to the room document by addRoomPhoto, whose
//    transaction checks the limit of 8 again (11.6, 11.12).
//
// When a step fails (11.14, 11.15; T53, owner decision of 22 November 2026):
// - Saving fails part-way (UPSTREAM_ERROR): no entry was written, so every
//   object of this photo ID is removed again. Removing all three, not only
//   those known to be saved, covers a save that went through after its
//   deadline passed [turunan].
// - addRoomPhoto fails for sure without writing (NOT_FOUND, PHOTO_LIMIT_REACHED
//   when another upload took the last place, VALIDATION_ERROR): the objects
//   are removed too.
// - The result of addRoomPhoto is not sure (SERVICE_UNAVAILABLE from the
//   deadline, Firestore out of reach, or ABORTED; any error that is not an
//   AppError): the transaction may still commit later, so the objects stay
//   and the answer is 503 with PHOTO_UPLOAD_UNCERTAIN_MESSAGE. An object
//   without an entry is never served, since /foto serves only listed photos.
// A removal that fails, and objects kept, are logged without data; neither
// changes the answer.

const FILE_NAMES = Object.keys(PHOTO_FILES) as PhotoFileName[];

// Failures of addRoomPhoto that are sure to have written nothing.
const SURE_FAILURES: readonly ErrorCode[] = ["NOT_FOUND", "PHOTO_LIMIT_REACHED", "VALIDATION_ERROR"];

// [turunan] wording (T53).
export const PHOTO_UPLOAD_UNCERTAIN_MESSAGE =
  "Layanan data sedang terganggu, jadi belum bisa dipastikan apakah foto ini sudah tersimpan. " +
  "Muat ulang daftar foto kamar ini dulu, lalu unggah ulang hanya bila foto itu belum ada, supaya tidak tercantum dua kali.";

export type StoredPhoto = {
  id: string;
  altText: string | null;
  width: number;
  height: number;
  createdAt: string;
  urls: { thumb: string; large: string; og: string };
};

async function removeObjects(code: string, photoId: string): Promise<void> {
  const results = await Promise.allSettled(
    FILE_NAMES.map((file) => deleteObject(photoObjectPath(code, photoId, file))),
  );
  const failed = results.filter((result) => result.status === "rejected").length;
  if (failed > 0) {
    console.error(`Photo upload: ${failed} stored object(s) could not be removed after a failed upload.`);
  }
}

// Deletes the three stored objects of one photo (room-management R8.1, K4).
// An object that is already gone counts as deleted, so a repeat is safe.
// When any deletion fails, the first failure is thrown after all three were
// tried; the caller decides what to do with it. Called after the entry has
// left the room document, so an object left behind is never served
// (project-foundation 12.4).
export async function deleteRoomPhotoFiles(code: string, photoId: string): Promise<void> {
  const results = await Promise.allSettled(
    FILE_NAMES.map((file) => deleteObject(photoObjectPath(code, photoId, file))),
  );
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}

export async function storeRoomPhoto(code: string, file: Buffer, altText: string | null): Promise<StoredPhoto> {
  const processed = await processPhoto(file);
  const id = newPhotoId();

  try {
    for (const name of FILE_NAMES) {
      await saveObject(photoObjectPath(code, id, name), processed.files[name], PHOTO_FILES[name]);
    }
  } catch (error) {
    await removeObjects(code, id);
    throw error;
  }

  let createdAt: string;
  try {
    ({ createdAt } = await addRoomPhoto(code, {
      id,
      altText,
      width: processed.width,
      height: processed.height,
    }));
  } catch (error) {
    if (error instanceof AppError && SURE_FAILURES.includes(error.code)) {
      await removeObjects(code, id);
      throw error;
    }
    console.error("Photo upload: the photo entry may or may not be written; the stored objects are kept.");
    throw new AppError("SERVICE_UNAVAILABLE", PHOTO_UPLOAD_UNCERTAIN_MESSAGE);
  }

  return {
    id,
    altText,
    width: processed.width,
    height: processed.height,
    createdAt,
    urls: {
      thumb: photoUrlPath(code, id, "thumb.webp"),
      large: photoUrlPath(code, id, "large.webp"),
      og: photoUrlPath(code, id, "og.jpg"),
    },
  };
}
