import "server-only";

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
// If saving fails part-way (UPSTREAM_ERROR, 11.15) or the entry cannot be
// written (11.14: SERVICE_UNAVAILABLE, PHOTO_LIMIT_REACHED when another upload
// took the last place, NOT_FOUND), every object of this photo ID is removed
// again, then the error goes on to the route. Removing all three, not only
// those known to be saved, covers a save that went through after its deadline
// passed [turunan]. A removal that fails is logged without data and does not
// change the answer.

const FILE_NAMES = Object.keys(PHOTO_FILES) as PhotoFileName[];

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

export async function storeRoomPhoto(code: string, file: Buffer, altText: string | null): Promise<StoredPhoto> {
  const processed = await processPhoto(file);
  const id = newPhotoId();

  let createdAt: string;
  try {
    for (const name of FILE_NAMES) {
      await saveObject(photoObjectPath(code, id, name), processed.files[name], PHOTO_FILES[name]);
    }
    ({ createdAt } = await addRoomPhoto(code, {
      id,
      altText,
      width: processed.width,
      height: processed.height,
    }));
  } catch (error) {
    await removeObjects(code, id);
    throw error;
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
