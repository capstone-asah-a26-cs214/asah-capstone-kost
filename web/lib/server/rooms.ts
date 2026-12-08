import "server-only";

import { availableFromRangeMessage, effectiveAvailableFrom, isCalendarDate, isInAvailableFromRange } from "@/lib/available-from";
import { toFieldErrors } from "@/lib/schemas/errors";
import { type FacilityKey, toAdminFacilities, toPublicFacilities } from "@/lib/schemas/facilities";
import { MAX_PHOTOS_PER_ROOM, photoAltTextSchema, photoEntrySchema } from "@/lib/schemas/photo";
import {
  availableFromSchema,
  checkAvailableFromStatus,
  type HouseLocation,
  ROOM_CONTENT_FIELDS,
  ROOM_STATUSES,
  type RoomSource,
  roomCodeSchema,
  roomCreateSchema,
  roomStateSchema,
  roomStatusSchema,
  roomUpdateSchema,
  type RoomStatus,
  type VerificationStatus,
} from "@/lib/schemas/room";
import { z } from "zod";
import { AppError, isFirestoreAlreadyExists } from "./errors";
import { wibDate } from "./day";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";
import { writeRoomStatusEvent } from "./room-status-events";

// The room repository. It is the only code that writes `rooms/{code}`, and it
// validates every write with the schema the admin form uses (6.19). Every
// Firestore call goes through firestoreRead or firestoreWrite (6.21).
// It offers no way to change a room's code or to delete a room (6.15), with
// one narrow exception: deleteNonCatalogRoom, for the owner's one-off cleanup
// of rooms that are not in the catalogue (room-management R13, 8 December
// 2026). It refuses a public room and is only called by that script.

export const ROOMS_COLLECTION = "rooms";

export const INVALID_ROOM_MESSAGE =
  "Data kamar belum lengkap atau tidak sah. Perbaiki kolom yang ditandai.";

export function duplicateRoomCodeMessage(code: string): string {
  return `Kode kamar ${code} sudah dipakai. Pakai kode lain.`;
}

export function roomNotFoundMessage(code: string): string {
  return `Kamar dengan kode ${code} tidak ditemukan.`;
}

function roomRef(code: string) {
  return getDb().collection(ROOMS_COLLECTION).doc(code);
}

// Creates a draft room (6.1). The document ID is the tidied code. create()
// fails when the document already exists, so two requests with the same code
// and different request IDs, even at the same moment, give exactly one room
// (6.4, 6.5).
//
// Saving is safe to repeat (6.22): when the code already exists and the room
// was created with the same request ID, the earlier save went through, for
// example after a deadline cut off the wait, and this one is answered as a
// success without changing the room.
export async function createRoom(input: unknown): Promise<{ code: string }> {
  const parsed = roomCreateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_ROOM_MESSAGE, toFieldErrors(parsed.error));
  }
  const { code, requestId, ...content } = parsed.data;
  const ref = roomRef(code);

  try {
    await firestoreWrite(() =>
      getDb().runTransaction(async (transaction) => {
        const now = serverTimestamp();
        transaction.create(ref, {
          ...content,
          status: "unconfirmed",
          verificationStatus: "draft",
          isActive: true,
          photos: [],
          createRequestId: requestId,
          // Server time, never the browser's (5.7).
          createdAt: now,
          updatedAt: now,
          statusUpdatedAt: now,
        });
        writeRoomStatusEvent(transaction, {
          roomCode: code,
          kind: "created",
          from: null,
          to: "unconfirmed",
          at: now,
          isSimulated: content.dataSource === "simulated" || content.statusSource === "simulated",
        });
      }),
    );
  } catch (error) {
    if (!isFirestoreAlreadyExists(error)) throw error;
    const existing = await firestoreRead(() => ref.get());
    if (existing.get("createRequestId") === requestId) return { code };
    throw new AppError("DUPLICATE_ROOM_CODE", duplicateRoomCodeMessage(code));
  }
  return { code };
}

// Changes fields other than `status`, including `verificationStatus` (6.14).
// Only the fields sent are changed. `updatedAt` gets the server time and
// `statusUpdatedAt` is left alone, because the status does not change here.
//
// The check and the write happen in one transaction, inside the write
// deadline (6.21), so the price rule (6.10) is checked against the room as it
// is when the change is written. Sending the same change again leaves the room
// in the same state, so a change cut off by the deadline is safe to repeat.
export async function updateRoom(code: unknown, patch: unknown): Promise<void> {
  // A code that does not fit the pattern cannot be a document ID, so it is
  // answered like an unknown code, without a Firestore call (6.17).
  const parsedCode = roomCodeSchema.safeParse(code);
  if (!parsedCode.success) {
    throw new AppError("NOT_FOUND", roomNotFoundMessage(String(code)));
  }
  const parsedPatch = roomUpdateSchema.safeParse(patch);
  if (!parsedPatch.success) {
    throw new AppError(
      "VALIDATION_ERROR",
      INVALID_ROOM_MESSAGE,
      toFieldErrors(parsedPatch.error),
    );
  }
  const roomCode = parsedCode.data;
  const changes = Object.fromEntries(
    Object.entries(parsedPatch.data).filter(([, value]) => value !== undefined),
  );
  const ref = roomRef(roomCode);

  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      // Nothing is written for an unknown code (6.17).
      if (!snapshot.exists) {
        throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      }
      const stored = snapshot.data() ?? {};
      const current = Object.fromEntries(
        [...ROOM_CONTENT_FIELDS, "verificationStatus"].map((field) => [field, stored[field]]),
      );
      const state = roomStateSchema.safeParse({ ...current, ...changes });
      if (!state.success) {
        throw new AppError("VALIDATION_ERROR", INVALID_ROOM_MESSAGE, toFieldErrors(state.error));
      }
      const now = serverTimestamp();
      transaction.update(ref, { ...changes, updatedAt: now });
      if (
        typeof changes.verificationStatus === "string" &&
        changes.verificationStatus !== stored.verificationStatus
      ) {
        writeRoomStatusEvent(transaction, {
          roomCode,
          kind: "verified",
          from: typeof stored.verificationStatus === "string" ? stored.verificationStatus : null,
          to: changes.verificationStatus,
          at: now,
          isSimulated: isStoredRoomSimulated(stored),
        });
      }
    }),
  );
}

function isStoredRoomSimulated(data: RoomData): boolean {
  return data.dataSource === "simulated" || data.statusSource === "simulated";
}

function parseExistingCode(code: unknown): string {
  // A code that does not fit the pattern cannot be a document ID, so it is
  // answered like an unknown code, without a Firestore call (6.17).
  const parsed = roomCodeSchema.safeParse(code);
  if (!parsed.success) throw new AppError("NOT_FOUND", roomNotFoundMessage(String(code)));
  return parsed.data;
}

// The status source written with a status change (room-management R4.7,
// R4.8, K2): the manager has confirmed the status, so it becomes "manager",
// except for a room with simulated data or a simulated status, whose two
// sources are never changed, so its simulation labels stay.
function statusSourceChange(stored: RoomData): { statusSource?: "manager" } {
  if (stored.dataSource === "simulated" || stored.statusSource === "simulated") return {};
  return { statusSource: "manager" };
}

// Changes the status of a room (6.13, T33, room-management K2). In one
// transaction inside the write deadline (6.21): the room is read, then
// `status`, `statusUpdatedAt`, and `updatedAt` are written with one server
// time, with the status source of statusSourceChange(). An unknown code
// writes nothing (6.17). Setting the status the room already has is
// accepted and renews `statusUpdatedAt`: the manager has confirmed it is
// still right (T34). Writing the same status again leaves the room in the
// same state, so a change cut off by the deadline is safe to repeat.
//
// catalog-reach R2: `availableFrom` is written in the same transaction: the
// date for an occupied room, within today (WIB) and six calendar months
// (R2.7), or null for every other status and for no date (R2.4). A date
// with another status, a wrong date, or one out of range writes nothing
// (R2.6 to R2.8).
export async function setRoomStatus(code: unknown, status: unknown, availableFrom: unknown = null): Promise<void> {
  const roomCode = parseExistingCode(code);
  const parsedStatus = z
    .object({ status: roomStatusSchema, availableFrom: availableFromSchema })
    .superRefine((input, context) => {
      for (const { field, message } of checkAvailableFromStatus(input)) {
        context.addIssue({ code: "custom", path: [field], message });
      }
    })
    .safeParse({ status, availableFrom });
  if (!parsedStatus.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_ROOM_MESSAGE, toFieldErrors(parsedStatus.error));
  }
  const date = parsedStatus.data.status === "occupied" ? parsedStatus.data.availableFrom : null;
  const today = wibDate(new Date());
  if (date !== null && !isInAvailableFromRange(date, today)) {
    throw new AppError("VALIDATION_ERROR", INVALID_ROOM_MESSAGE, [
      { field: "availableFrom", message: availableFromRangeMessage(today) },
    ]);
  }
  const ref = roomRef(roomCode);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const stored = snapshot.data() ?? {};
      const now = serverTimestamp();
      transaction.update(ref, {
        status: parsedStatus.data.status,
        availableFrom: date,
        statusUpdatedAt: now,
        updatedAt: now,
        ...statusSourceChange(stored),
      });
      writeRoomStatusEvent(transaction, {
        roomCode,
        kind: "status",
        from: typeof stored.status === "string" ? stored.status : null,
        to: parsedStatus.data.status,
        at: now,
        isSimulated: isStoredRoomSimulated(stored),
      });
    }),
  );
}

// Makes an inactive room active again (room-management R6.4 to R6.7). In
// one transaction: `isActive` becomes true and the status starts again as
// unconfirmed, with `statusUpdatedAt` and `updatedAt` at one server time and
// the status source of statusSourceChange(). The verification status, the
// other data, and the photos are left as they are, so a verified room is
// back in the catalogue as unconfirmed and a draft stays hidden (R6.6). A
// room that is already active is not written at all, so a repeat after a
// deadline does not undo a status set since (R6.5, KP3). An unknown code
// writes nothing (R6.7).
export async function reactivateRoom(code: unknown): Promise<void> {
  const roomCode = parseExistingCode(code);
  const ref = roomRef(roomCode);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const stored = snapshot.data() ?? {};
      if (stored.isActive === true) return;
      const now = serverTimestamp();
      transaction.update(ref, {
        isActive: true,
        status: "unconfirmed",
        // catalog-reach R2.5: the date of an occupied room does not survive.
        availableFrom: null,
        statusUpdatedAt: now,
        updatedAt: now,
        ...statusSourceChange(stored),
      });
      writeRoomStatusEvent(transaction, {
        roomCode,
        kind: "active",
        from: "inactive",
        to: "active",
        at: now,
        isSimulated: isStoredRoomSimulated(stored),
      });
    }),
  );
}

// Deactivates a room (6.16). The document stays; it only leaves the public
// reads (7.1, 7.3). Deactivating a room that is already inactive succeeds,
// so a repeat after a deadline is safe (T35). reactivateRoom() makes it
// active again (room-management R6.4).
export async function deactivateRoom(code: unknown): Promise<void> {
  const roomCode = parseExistingCode(code);
  const ref = roomRef(roomCode);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const stored = snapshot.data() ?? {};
      const now = serverTimestamp();
      transaction.update(ref, { isActive: false, updatedAt: now });
      if (stored.isActive !== false) {
        writeRoomStatusEvent(transaction, {
          roomCode,
          kind: "active",
          from: "active",
          to: "inactive",
          at: now,
          isSimulated: isStoredRoomSimulated(stored),
        });
      }
    }),
  );
}

export const INVALID_PHOTO_MESSAGE = "Data foto tidak sah. Perbaiki kolom yang ditandai.";

// [turunan] Wording of the photo limit message (11.5).
export const PHOTO_LIMIT_MESSAGE = `Satu kamar paling banyak punya ${MAX_PHOTOS_PER_ROOM} foto.`;

// Adds a photo entry to a room (11.12). The derivatives are already stored
// under photo.id. The limit is checked in the same transaction as the write,
// inside the write deadline (6.21), so two additions at the same moment to a
// room with 7 photos leave at most 8 (11.6).
//
// Adding an entry whose ID is already there changes nothing and is answered
// as a success [turunan], so an addition cut off by the deadline is safe to
// repeat. createdAt is the server's clock at the time of the transaction:
// Firestore does not accept serverTimestamp() inside an array.
// Gives back the time stored as the entry's createdAt, in ISO 8601 UTC, so
// the upload route answers with the same value (docs/api-contract.md 3.1,
// [turunan] task 39). For an entry already there, it is that entry's time.
export async function addRoomPhoto(code: unknown, photo: unknown): Promise<{ createdAt: string }> {
  const parsedCode = roomCodeSchema.safeParse(code);
  if (!parsedCode.success) {
    throw new AppError("NOT_FOUND", roomNotFoundMessage(String(code)));
  }
  const parsedPhoto = photoEntrySchema.safeParse(photo);
  if (!parsedPhoto.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_PHOTO_MESSAGE, toFieldErrors(parsedPhoto.error));
  }
  const roomCode = parsedCode.data;
  const entry = parsedPhoto.data;
  const ref = roomRef(roomCode);

  return firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) {
        throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      }
      const stored = snapshot.data()?.photos;
      const photos: Array<{ id?: unknown; createdAt?: unknown }> = Array.isArray(stored) ? stored : [];
      const existing = photos.find((item) => item?.id === entry.id);
      if (existing) {
        return { createdAt: toIsoString(existing.createdAt) ?? new Date(0).toISOString() };
      }
      if (photos.length >= MAX_PHOTOS_PER_ROOM) {
        throw new AppError("PHOTO_LIMIT_REACHED", PHOTO_LIMIT_MESSAGE);
      }
      const createdAt = Timestamp.now();
      transaction.update(ref, {
        photos: [...photos, { ...entry, createdAt }],
        updatedAt: serverTimestamp(),
      });
      return { createdAt: createdAt.toDate().toISOString() };
    }),
  );
}

// [turunan] K3, R8.4: wording of the photo list messages.
export const PHOTO_LIST_CHANGED_MESSAGE =
  "Daftar foto sudah berubah. Muat ulang daftar foto, lalu atur urutannya lagi.";
export const PHOTO_NOT_FOUND_MESSAGE = "Foto tidak ditemukan. Muat ulang daftar foto.";

const photoIdsSchema = z.array(z.string());

type StoredPhotoEntry = { id?: unknown } & Record<string, unknown>;

function storedPhotos(data: RoomData | undefined): StoredPhotoEntry[] {
  const photos = data?.photos;
  return Array.isArray(photos) ? (photos as StoredPhotoEntry[]) : [];
}

function photoListChanged(): AppError {
  return new AppError("VALIDATION_ERROR", PHOTO_LIST_CHANGED_MESSAGE, [
    { field: "photoIds", message: PHOTO_LIST_CHANGED_MESSAGE },
  ]);
}

// Removes one photo entry from a room (room-management R8.1, R8.3, K4). In
// one transaction: `photos` is written again without the entry, with
// `updatedAt`. An ID that is not listed writes nothing and gives
// { removed: false }, so a repeat after a deadline is safe; the caller then
// leaves the stored objects alone. An unknown room is NOT_FOUND.
export async function removeRoomPhoto(code: unknown, photoId: unknown): Promise<{ removed: boolean }> {
  const roomCode = parseExistingCode(code);
  const ref = roomRef(roomCode);
  return firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const photos = storedPhotos(snapshot.data());
      const kept = photos.filter((photo) => photo.id !== photoId);
      if (kept.length === photos.length) return { removed: false };
      transaction.update(ref, { photos: kept, updatedAt: serverTimestamp() });
      return { removed: true };
    }),
  );
}

// Puts the photos of a room in a new order (room-management R8.4 to R8.6,
// KP4). `photoIds` must hold exactly the IDs of the stored photos, each
// once; otherwise the list has changed since the page was loaded, and the
// answer is VALIDATION_ERROR without a write. The order already stored
// succeeds without a write. The first photo is the cover of the catalogue
// and the link preview.
export async function reorderRoomPhotos(code: unknown, photoIds: unknown): Promise<void> {
  const roomCode = parseExistingCode(code);
  const parsed = photoIdsSchema.safeParse(photoIds);
  if (!parsed.success) throw photoListChanged();
  const order = parsed.data;
  const ref = roomRef(roomCode);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const photos = storedPhotos(snapshot.data());
      const storedIds = new Set(photos.map((photo) => photo.id));
      const isPermutation =
        order.length === photos.length && new Set(order).size === order.length && order.every((id) => storedIds.has(id));
      if (!isPermutation) throw photoListChanged();
      if (order.every((id, index) => photos[index].id === id)) return;
      // A plain lookup by ID rather than a Map, since the static check of
      // 6.21 in tests/firestore-call.test.ts counts every get call in this
      // file as a Firestore call.
      const reordered = order.map((id) => photos.find((photo) => photo.id === id));
      transaction.update(ref, { photos: reordered, updatedAt: serverTimestamp() });
    }),
  );
}

// Changes the alternative text of one photo (room-management R8.7, K3). The
// text follows the rule of the upload route: trimmed, at most 150
// characters, and empty stored as null. A photo ID that is not listed is
// NOT_FOUND with a hint to reload the list.
export async function setRoomPhotoAltText(code: unknown, photoId: unknown, altText: unknown): Promise<void> {
  const roomCode = parseExistingCode(code);
  const parsed = photoAltTextSchema.safeParse({ altText });
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_PHOTO_MESSAGE, toFieldErrors(parsed.error));
  }
  const ref = roomRef(roomCode);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", roomNotFoundMessage(roomCode));
      const photos = storedPhotos(snapshot.data());
      if (!photos.some((photo) => photo.id === photoId)) {
        throw new AppError("NOT_FOUND", PHOTO_NOT_FOUND_MESSAGE);
      }
      transaction.update(ref, {
        photos: photos.map((photo) => (photo.id === photoId ? { ...photo, altText: parsed.data.altText } : photo)),
        updatedAt: serverTimestamp(),
      });
    }),
  );
}

// The public shape of a room (design.md, "Bentuk publik kamar"). It is built
// from an allow-list, so a field added to the room document later stays out
// until it is added here (7.2). createRequestId is never part of it (7.12).
export type PublicRoomPhoto = {
  id: string;
  altText: string | null;
  width: number;
  height: number;
};

export type PublicRoom = {
  code: string;
  name: string | null;
  roomType: string;
  monthlyPrice: number | null;
  facilities: string[];
  houseLocation: HouseLocation;
  hasAc: boolean;
  status: RoomStatus;
  // ISO 8601 in UTC, as in docs/api-contract.md section 1 [turunan].
  statusUpdatedAt: string | null;
  // Room length and width in meters, or null. Public since the owner's
  // decision of 4 December 2026 (public-catalog R2.12-R2.14); the page and
  // kost-ml treat a size as recorded only when both are present.
  roomLengthM: number | null;
  roomWidthM: number | null;
  // catalog-reach R3.3: the date an occupied room with a real status is
  // free again, YYYY-MM-DD, only while it is today (WIB) or later; null
  // otherwise. Computed at read time, so a past date never leaves the
  // repository and the public pages, kost-ml, and JSON-LD share one rule.
  availableFrom: string | null;
  photos: PublicRoomPhoto[];
  isDataSimulated: boolean;
  isStatusSimulated: boolean;
};

type RoomData = Record<string, unknown>;

// A public room is active and verified. Drafts and inactive rooms never leave
// the repository through the public functions (7.1).
function isPublicRoom(data: RoomData): boolean {
  return data.isActive === true && data.verificationStatus === "verified";
}

function toIsoString(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

// A stored availableFrom: a real calendar date, or null for a missing field
// (documents from before catalog-reach) or anything else.
function toStoredDate(value: unknown): string | null {
  return isCalendarDate(value) ? value : null;
}

function toPublicPhoto(value: unknown): PublicRoomPhoto {
  const photo = (typeof value === "object" && value !== null ? value : {}) as RoomData;
  return {
    id: photo.id as string,
    altText: (photo.altText as string | null | undefined) ?? null,
    width: photo.width as number,
    height: photo.height as number,
  };
}

function toPublicRoom(code: string, data: RoomData): PublicRoom {
  return {
    code,
    name: (data.name as string | null | undefined) ?? null,
    roomType: data.roomType as string,
    monthlyPrice: (data.monthlyPrice as number | null | undefined) ?? null,
    // Labels of the standard keys, then the other facilities, never "AC";
    // documents from before the change read too (room-management R11.4,
    // R11.8, R11.9).
    facilities: toPublicFacilities(data.facilities, data.otherFacilities),
    houseLocation: data.houseLocation as HouseLocation,
    hasAc: data.hasAc === true,
    // An unconfirmed room stays unconfirmed and is never shown as available
    // (7.4).
    status: data.status as RoomStatus,
    statusUpdatedAt: toIsoString(data.statusUpdatedAt),
    // Documents from before the fields existed read as null (R2.13).
    roomLengthM: toOptionalNumber(data.roomLengthM),
    roomWidthM: toOptionalNumber(data.roomWidthM),
    availableFrom: effectiveAvailableFrom(
      {
        status: String(data.status),
        statusSource: String(data.statusSource),
        availableFrom: toStoredDate(data.availableFrom),
      },
      wibDate(new Date()),
    ),
    photos: Array.isArray(data.photos) ? data.photos.map(toPublicPhoto) : [],
    // Simulated data and simulated status are marked separately (7.5).
    isDataSimulated: data.dataSource === "simulated",
    isStatusSimulated: data.statusSource === "simulated",
  };
}

// One public room, or null. An unknown code, a draft, and an inactive room
// give the same null, so the answer does not tell them apart (7.3). A code
// that does not fit the pattern cannot exist and is not looked up.
export async function getPublicRoom(code: unknown): Promise<PublicRoom | null> {
  const parsed = roomCodeSchema.safeParse(code);
  if (!parsed.success) return null;
  const ref = roomRef(parsed.data);
  const snapshot = await firestoreRead(() => ref.get());
  const data = snapshot.data();
  if (!snapshot.exists || !data || !isPublicRoom(data)) return null;
  return toPublicRoom(snapshot.id, data);
}

// Every public room, ordered by code [turunan]. The whole collection is read
// once and filtered on the server (design.md, "Cara baca"). No public room
// gives an empty list (7.6); Firestore out of reach fails with
// SERVICE_UNAVAILABLE instead of looking like an empty catalog (7.8).
export async function listPublicRooms(): Promise<PublicRoom[]> {
  const docs = await readRoomDocs();
  return docs.filter((doc) => isPublicRoom(doc.data)).map((doc) => toPublicRoom(doc.id, doc.data));
}

// The room pages of the sitemap (catalog-reach R6.1, R6.3): public rooms
// whose data is not simulated, with the code and the last update, nothing
// else. Firestore out of reach fails with SERVICE_UNAVAILABLE.
export type SitemapRoom = { code: string; updatedAt: string | null };

export async function listSitemapRooms(): Promise<SitemapRoom[]> {
  const docs = await readRoomDocs();
  return docs
    .filter((doc) => isPublicRoom(doc.data) && doc.data.dataSource !== "simulated")
    .map((doc) => ({ code: doc.id, updatedAt: toIsoString(doc.data.updatedAt) }));
}

// The one read of the whole collection, ordered by code [turunan]. The
// catalogue, the manager's list, and the dashboard summary all start from
// it, so their numbers always agree (7.7; design.md, "Cara baca").
async function readRoomDocs(): Promise<Array<{ id: string; data: RoomData }>> {
  const collection = getDb().collection(ROOMS_COLLECTION);
  const snapshot = await firestoreRead(() => collection.get());
  return snapshot.docs
    .map((doc) => ({ id: doc.id, data: doc.data() }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// The manager's shape of a room (T36). Built from an allow-list, like the
// public shape: a field added to the document later stays out until it is
// added here. createRequestId is left out, since no screen uses it.
export type AdminRoom = {
  code: string;
  name: string | null;
  roomType: string;
  monthlyPrice: number | null;
  // Optional room dimensions (meters), first added for the market price
  // estimate (price-prediction Tahap 2); also on PublicRoom since 4 December
  // 2026 (public-catalog R2.12).
  roomLengthM: number | null;
  roomWidthM: number | null;
  // Standard keys and other facilities, for the boxes and rows of the form
  // (room-management design, "Bentuk pengelola").
  facilities: FacilityKey[];
  otherFacilities: string[];
  houseLocation: HouseLocation;
  hasAc: boolean;
  status: RoomStatus;
  statusUpdatedAt: string | null;
  // catalog-reach R2: the stored date as it is, past dates included, so the
  // dashboard can remind the manager (R3.4). Null when there is none.
  availableFrom: string | null;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  dataSource: RoomSource;
  statusSource: RoomSource;
  photos: PublicRoomPhoto[];
  createdAt: string | null;
  updatedAt: string | null;
};

function toOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function toAdminRoom(code: string, data: RoomData): AdminRoom {
  return {
    code,
    name: (data.name as string | null | undefined) ?? null,
    roomType: data.roomType as string,
    monthlyPrice: (data.monthlyPrice as number | null | undefined) ?? null,
    roomLengthM: toOptionalNumber(data.roomLengthM),
    roomWidthM: toOptionalNumber(data.roomWidthM),
    // Documents from before the change read too (room-management K9).
    ...toAdminFacilities(data.facilities, data.otherFacilities),
    houseLocation: data.houseLocation as HouseLocation,
    hasAc: data.hasAc === true,
    status: data.status as RoomStatus,
    statusUpdatedAt: toIsoString(data.statusUpdatedAt),
    availableFrom: toStoredDate(data.availableFrom),
    verificationStatus: data.verificationStatus as VerificationStatus,
    isActive: data.isActive === true,
    dataSource: data.dataSource as RoomSource,
    statusSource: data.statusSource as RoomSource,
    photos: Array.isArray(data.photos) ? data.photos.map(toPublicPhoto) : [],
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

// Every room, drafts and inactive rooms included, ordered by code, for the
// manager's pages. Firestore out of reach fails with SERVICE_UNAVAILABLE
// (7.8).
export async function listAdminRooms(): Promise<AdminRoom[]> {
  const docs = await readRoomDocs();
  return docs.map((doc) => toAdminRoom(doc.id, doc.data));
}

// The stored facility fields of every room, as they are, ordered by code,
// for the migration script only (room-management R11.6, K12). The manager's
// shape already reads old documents and drops "AC", so the script could not
// see what it has to change through it.
export type RoomFacilityRecord = {
  code: string;
  facilities: unknown;
  otherFacilities: unknown;
  hasAc: unknown;
};

export async function listRoomFacilityRecords(): Promise<RoomFacilityRecord[]> {
  const docs = await readRoomDocs();
  return docs.map((doc) => ({
    code: doc.id,
    facilities: doc.data.facilities,
    otherFacilities: doc.data.otherFacilities,
    hasAc: doc.data.hasAc,
  }));
}

// Rewrites only the stored otherFacilities of one room, for the one-off
// script remove-shared-room-facilities (owner decision, 4 December 2026;
// chatbot-conversation design 12.7). The transaction reads the stored value
// again and hands it to `next`, so a room the manager changed in between is
// planned from its current state. By the owner's decision nothing else is
// written: not updatedAt, the status, or the price. Returns false when the
// room is gone or `next` returns null (nothing to change). Never called by
// the app itself.
export async function rewriteRoomOtherFacilities(
  code: string,
  next: (stored: unknown) => string[] | null,
): Promise<boolean> {
  const ref = roomRef(code);
  return firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) return false;
      const value = next(snapshot.data()?.otherFacilities);
      if (value === null) return false;
      transaction.update(ref, { otherFacilities: value });
      return true;
    }),
  );
}

// --- The one-off cleanup of non-catalogue rooms (room-management R13, K23;
// owner's explicit approval of deleting production data, 8 December 2026).
// Only scripts/delete-non-catalog-rooms.ts calls these two; the repository
// guard test checks that no other file names them. Never called by the app.

export type RoomBackupValue =
  | null
  | boolean
  | number
  | string
  | { __timestamp: string }
  | RoomBackupValue[]
  | { [key: string]: RoomBackupValue };

export type RoomDocumentBackup = { code: string; data: { [key: string]: RoomBackupValue } };

// Every stored field as JSON that can be read back: a Timestamp becomes
// { "__timestamp": "<ISO>" }, so its type is not lost.
function toBackupValue(value: unknown): RoomBackupValue {
  if (value instanceof Timestamp) return { __timestamp: value.toDate().toISOString() };
  if (Array.isArray(value)) return value.map(toBackupValue);
  if (value !== null && typeof value === "object") {
    const out: { [key: string]: RoomBackupValue } = {};
    for (const [key, item] of Object.entries(value)) out[key] = toBackupValue(item);
    return out;
  }
  if (typeof value === "boolean" || typeof value === "number" || typeof value === "string") return value;
  return null;
}

// The raw documents of every room, by code, for the backup of R13.7.
export async function listRoomDocumentsForBackup(): Promise<RoomDocumentBackup[]> {
  const docs = await readRoomDocs();
  return docs.map((doc) => {
    const data: { [key: string]: RoomBackupValue } = {};
    for (const [key, value] of Object.entries(doc.data)) data[key] = toBackupValue(value);
    return { code: doc.id, data };
  });
}

export type NonCatalogDeleteResult = "deleted" | "missing" | "refused-public";

// Deletes one room document that is not public, in a transaction that reads
// it first (R13.5, R13.9): a public room (active and verified) is refused and
// left as it is, so a room verified between the plan and the delete is safe;
// a room already gone answers "missing", so a repeat is safe (R13.11). It
// writes no status event: the history stays as it was. Photos in Storage are
// the script's job, after this.
export async function deleteNonCatalogRoom(code: string): Promise<NonCatalogDeleteResult> {
  if (typeof code !== "string" || code === "" || code.includes("/")) {
    throw new AppError("VALIDATION_ERROR", INVALID_ROOM_MESSAGE);
  }
  const ref = roomRef(code);
  return firestoreWrite(() =>
    getDb().runTransaction(async (transaction): Promise<NonCatalogDeleteResult> => {
      const snapshot = await transaction.get(ref);
      const data = snapshot.data();
      if (!snapshot.exists || !data) return "missing";
      if (isPublicRoom(data)) return "refused-public";
      transaction.delete(ref);
      return "deleted";
    }),
  );
}

// One room in the manager's shape, whatever its state, or null. A code that
// does not fit the pattern cannot exist and is not looked up. Used by the
// photo upload route, which accepts photos for drafts and inactive rooms too
// (T41), and by the photo route for a manager session (task 40).
export async function getAdminRoom(code: unknown): Promise<AdminRoom | null> {
  const parsed = roomCodeSchema.safeParse(code);
  if (!parsed.success) return null;
  const ref = roomRef(parsed.data);
  const snapshot = await firestoreRead(() => ref.get());
  const data = snapshot.data();
  if (!snapshot.exists || !data) return null;
  return toAdminRoom(snapshot.id, data);
}

// The dashboard summary (7.7, 7.10, T37). Only active rooms count, drafts
// included; `drafts` is the active rooms that are not verified, which is the
// public-room rule turned around, so total - drafts is the number of rooms in
// the catalogue.
export type RoomSummary = {
  total: number;
  byStatus: Record<RoomStatus, number>;
  drafts: number;
};

export function summarizeRooms(rooms: readonly AdminRoom[]): RoomSummary {
  const summary: RoomSummary = { total: 0, byStatus: { available: 0, occupied: 0, unconfirmed: 0 }, drafts: 0 };
  for (const room of rooms) {
    if (room.isActive !== true) continue;
    summary.total += 1;
    // A status outside the list cannot be written by the repository. Should
    // one appear, it counts as unconfirmed: never as available, and the
    // counts per status still add up to the total.
    const status: RoomStatus = (ROOM_STATUSES as readonly string[]).includes(room.status)
      ? room.status
      : "unconfirmed";
    summary.byStatus[status] += 1;
    if (room.verificationStatus !== "verified") summary.drafts += 1;
  }
  return summary;
}

// The count boxes of the manager's room list (room-management R1.11, K16;
// owner, 23 November 2026): only the rooms the catalogue shows, which are the
// active and verified ones (the rule of isPublicRoom), counted per status
// with summarizeRooms, so the three numbers equal the catalogue's. The
// active drafts are counted apart, for the line under the boxes. The
// dashboard summary above keeps counting drafts.
export type CatalogRoomCounts = {
  byStatus: Record<RoomStatus, number>;
  drafts: number;
};

export function summarizeCatalogRooms(rooms: readonly AdminRoom[]): CatalogRoomCounts {
  const shown = summarizeRooms(rooms.filter((room) => room.verificationStatus === "verified"));
  return { byStatus: shown.byStatus, drafts: summarizeRooms(rooms).drafts };
}

// From the same read and the same list as listAdminRooms.
export async function getRoomSummary(): Promise<RoomSummary> {
  return summarizeRooms(await listAdminRooms());
}
