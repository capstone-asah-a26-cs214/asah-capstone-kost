import "server-only";

import type { Readable } from "node:stream";
import { getConfig } from "./config";
import { getAdminStorage } from "./firebase";

// The Cloud Storage adapter, and the only module that touches the photo bucket
// (1.6). The bucket name comes from STORAGE_BUCKET, read on every call. The
// bucket is private; objects are only ever served through kost-web.

export type StoredObject = {
  stream: Readable;
  contentType: string | null;
  size: number | null;
};

function bucket() {
  return getAdminStorage().bucket(getConfig().storageBucket);
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === 404
  );
}

// Writes one object in a single request, replacing an object at the same path.
export async function saveObject(path: string, data: Buffer, contentType: string): Promise<void> {
  await bucket().file(path).save(data, { contentType, resumable: false });
}

// Deletes one object. An object that is already gone is not an error
// [turunan], so a delete that is repeated, for example after a failure
// part-way through removing a photo, still succeeds.
export async function deleteObject(path: string): Promise<void> {
  await bucket().file(path).delete({ ignoreNotFound: true });
}

// Opens one object for reading, or gives null when there is no such object,
// so the photo route can answer 404 (task 17). The metadata is read first,
// so a missing object is known before any response starts.
export async function openObjectStream(path: string): Promise<StoredObject | null> {
  const file = bucket().file(path);
  let metadata: { contentType?: string; size?: string | number };
  try {
    [metadata] = await file.getMetadata();
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
  const size = metadata.size === undefined ? null : Number(metadata.size);
  return {
    stream: file.createReadStream(),
    contentType: metadata.contentType ?? null,
    size: Number.isFinite(size) ? size : null,
  };
}
