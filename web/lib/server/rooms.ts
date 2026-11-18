import "server-only";

import { toFieldErrors } from "@/lib/schemas/errors";
import {
  ROOM_CONTENT_FIELDS,
  roomCodeSchema,
  roomCreateSchema,
  roomStateSchema,
  roomUpdateSchema,
} from "@/lib/schemas/room";
import { AppError, isFirestoreAlreadyExists } from "./errors";
import { getDb, serverTimestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// The room repository. It is the only code that writes `rooms/{code}`, and it
// validates every write with the schema the admin form uses (6.19). Every
// Firestore call goes through firestoreRead or firestoreWrite (6.21).
// It offers no way to change a room's code or to delete a room (6.15).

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
  const now = serverTimestamp();

  try {
    await firestoreWrite(() =>
      ref.create({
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
      transaction.update(ref, { ...changes, updatedAt: serverTimestamp() });
    }),
  );
}
