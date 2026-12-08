import "server-only";

import type { Readable } from "node:stream";
import { getConfig } from "./config";
import { withDeadline } from "./deadline";
import { AppError, STORAGE_UNAVAILABLE_MESSAGE } from "./errors";
import { getAdminStorage } from "./firebase";

// The Cloud Storage adapter, and the only module that touches the photo bucket
// (1.6). The bucket name comes from STORAGE_BUCKET, read on every call. The
// bucket is private; objects are only ever served through kost-web.
//
// Every call has a deadline of its own (5.9, owner decision of 18 November
// 2026). When it passes, or Cloud Storage fails, the adapter fails with
// UPSTREAM_ERROR, which routes answer with 502 (11.15, 12.7). The library's
// retry settings are left as they are.
//
// [turunan] T21: not measured yet; to be tuned after measuring on Cloud Run.
export const STORAGE_READ_TIMEOUT_MS = 10_000;
export const STORAGE_WRITE_TIMEOUT_MS = 30_000;

export type StoredObject = {
  stream: Readable;
  contentType: string | null;
  size: number | null;
};

// A missing object, told apart from a failure while opening it.
const NOT_FOUND = Symbol("not found");

const unavailable = () => new AppError("UPSTREAM_ERROR", STORAGE_UNAVAILABLE_MESSAGE);

function isNotFound(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && (error as { code?: unknown }).code === 404
  );
}

function storageRead<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, STORAGE_READ_TIMEOUT_MS, unavailable, unavailable);
}

function storageWrite<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, STORAGE_WRITE_TIMEOUT_MS, unavailable, unavailable);
}

function bucket() {
  return getAdminStorage().bucket(getConfig().storageBucket);
}

// Writes one object in a single request, replacing an object at the same path.
export async function saveObject(path: string, data: Buffer, contentType: string): Promise<void> {
  const file = bucket().file(path);
  await storageWrite(() => file.save(data, { contentType, resumable: false }));
}

// Deletes one object. An object that is already gone is not an error (owner
// decision of 18 November 2026), so a delete that is repeated, for example
// after a failure part-way through removing a photo, still succeeds.
export async function deleteObject(path: string): Promise<void> {
  const file = bucket().file(path);
  await storageWrite(() => file.delete({ ignoreNotFound: true }));
}

// Opens one object for reading, or gives null when there is no such object,
// so the photo route can answer 404. The metadata is read first, within the
// read deadline, so a missing object or a failure is known before any
// response starts. The content stream itself has no deadline: once it flows,
// the response status has already been sent.
export async function openObjectStream(path: string): Promise<StoredObject | null> {
  const file = bucket().file(path);
  const metadata = await storageRead(async () => {
    try {
      const [found] = await file.getMetadata();
      return found;
    } catch (error) {
      if (isNotFound(error)) return NOT_FOUND;
      throw error;
    }
  });
  if (metadata === NOT_FOUND) return null;
  const size = metadata.size === undefined ? null : Number(metadata.size);
  return {
    stream: file.createReadStream(),
    contentType: metadata.contentType ?? null,
    size: Number.isFinite(size) ? size : null,
  };
}

// room-management R13 (K24; owner 8 December 2026), for the one-off script
// delete-non-catalog-rooms: every object under a prefix with its size and
// md5 (base64, as Cloud Storage gives it), ordered by path, and one object's
// whole content. Both read only.
export type ListedObject = { path: string; size: number; md5: string | null; contentType: string | null };

export async function listObjects(prefix: string): Promise<ListedObject[]> {
  const [files] = await storageRead(() => bucket().getFiles({ prefix }));
  return files
    .map((file) => {
      const size = Number(file.metadata.size);
      return {
        path: file.name,
        size: Number.isFinite(size) ? size : 0,
        md5: typeof file.metadata.md5Hash === "string" ? file.metadata.md5Hash : null,
        contentType: typeof file.metadata.contentType === "string" ? file.metadata.contentType : null,
      };
    })
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

export async function downloadObject(path: string): Promise<Buffer> {
  const file = bucket().file(path);
  const [content] = await storageRead(() => file.download());
  return content;
}
