import "server-only";

import { toFieldErrors } from "@/lib/schemas/errors";
import { roomCreateSchema } from "@/lib/schemas/room";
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
