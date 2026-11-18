import { Readable } from "node:stream";
import { ROOM_CODE_MAX_LENGTH, ROOM_CODE_PATTERN } from "@/lib/schemas/room";
import { AppError } from "@/lib/server/errors";
import { errorResponse } from "@/lib/server/http";
import {
  isPhotoFileName,
  PHOTO_FILES,
  PHOTO_NOT_FOUND_MESSAGE,
  photoObjectPath,
  PUBLIC_PHOTO_CACHE_CONTROL,
} from "@/lib/server/photo-files";
import { getPublicRoom } from "@/lib/server/rooms";
import { openObjectStream } from "@/lib/server/storage";

// GET /foto/{code}/{photoId}/{file} (docs/api-contract.md 3.2, requirement
// 12). Serves one photo derivative from the private bucket.
//
// - A public room (active and verified, 12.8) with that photo ID: 200 with a
//   long-lived public cache (12.1). No Firebase Authentication call (12.5).
// - Everything else: the same 404 (12.3, 12.4). For now a draft or inactive
//   room is always 404; the branch for a manager session comes with task 40.
// - Firestore out of reach: 503; Cloud Storage failing: 502 (12.7).

type Context = { params: Promise<{ path: string[] }> };

function notFound(): Response {
  return errorResponse(404, "NOT_FOUND", PHOTO_NOT_FOUND_MESSAGE);
}

// The code in a photo URL is always written the way the repository stores it,
// so only that exact form is served [turunan].
function isStoredCodeForm(code: string): boolean {
  return code.length > 0 && code.length <= ROOM_CODE_MAX_LENGTH && ROOM_CODE_PATTERN.test(code);
}

export async function GET(_request: Request, context: Context): Promise<Response> {
  const { path } = await context.params;
  if (path.length !== 3) return notFound();
  const [code, photoId, file] = path;
  if (!isStoredCodeForm(code) || !isPhotoFileName(file)) return notFound();

  try {
    const room = await getPublicRoom(code);
    if (!room || !room.photos.some((photo) => photo.id === photoId)) return notFound();

    const stored = await openObjectStream(photoObjectPath(code, photoId, file));
    // A listed photo whose object is gone is answered like any missing photo
    // [turunan].
    if (!stored) return notFound();

    const headers: Record<string, string> = {
      "Content-Type": PHOTO_FILES[file],
      "Cache-Control": PUBLIC_PHOTO_CACHE_CONTROL,
    };
    if (stored.size !== null) headers["Content-Length"] = String(stored.size);
    return new Response(Readable.toWeb(stored.stream) as ReadableStream<Uint8Array>, {
      status: 200,
      headers,
    });
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return errorResponse(503, "SERVICE_UNAVAILABLE", error.message);
    }
    if (error instanceof AppError && error.code === "UPSTREAM_ERROR") {
      return errorResponse(502, "UPSTREAM_ERROR", error.message);
    }
    throw error;
  }
}
