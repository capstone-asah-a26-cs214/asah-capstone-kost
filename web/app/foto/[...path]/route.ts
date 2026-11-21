import { Readable } from "node:stream";
import { ROOM_CODE_MAX_LENGTH, ROOM_CODE_PATTERN } from "@/lib/schemas/room";
import { sessionCookieOf } from "@/lib/server/admin-action";
import { checkSessionCookie } from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { errorResponse } from "@/lib/server/http";
import {
  isPhotoFileName,
  PHOTO_FILES,
  PHOTO_NOT_FOUND_MESSAGE,
  photoObjectPath,
  PUBLIC_PHOTO_CACHE_CONTROL,
} from "@/lib/server/photo-files";
import { getAdminRoom } from "@/lib/server/rooms";
import { openObjectStream } from "@/lib/server/storage";

// GET /foto/{code}/{photoId}/{file} (docs/api-contract.md 2.5, requirement
// 12). Serves one photo derivative from the private bucket.
//
// - The room is read first, in one read that also covers drafts and inactive
//   rooms. An unknown room or a photo ID not listed in it: 404.
// - A public room (active and verified, 12.8): 200 with a long-lived public
//   cache (12.1), without any Firebase Authentication call (12.5).
// - A draft or inactive room (task 40): 200 with `private, no-store` only for
//   a valid manager session (12.2). Without the __session cookie, with a
//   session that is not valid, or when it cannot be checked, the same 404
//   (12.3, 12.9, T16). The cookie is never removed here [turunan], so every
//   404 stays alike.
// - Firestore out of reach: 503; Cloud Storage failing: 502 (12.7).

const MANAGER_PHOTO_CACHE_CONTROL = "private, no-store";

type Context = { params: Promise<{ path: string[] }> };

function notFound(): Response {
  return errorResponse(404, "NOT_FOUND", PHOTO_NOT_FOUND_MESSAGE);
}

// The code in a photo URL is always written the way the repository stores it,
// so only that exact form is served [turunan].
function isStoredCodeForm(code: string): boolean {
  return code.length > 0 && code.length <= ROOM_CODE_MAX_LENGTH && ROOM_CODE_PATTERN.test(code);
}

// Whether a draft or inactive room's photo may be served: only to a valid
// manager session. An empty or missing cookie is not looked up.
async function isManager(request: Request): Promise<boolean> {
  const cookie = sessionCookieOf(request);
  if (!cookie) return false;
  return (await checkSessionCookie(cookie)).status === "valid";
}

export async function GET(request: Request, context: Context): Promise<Response> {
  const { path } = await context.params;
  if (path.length !== 3) return notFound();
  const [code, photoId, file] = path;
  if (!isStoredCodeForm(code) || !isPhotoFileName(file)) return notFound();

  try {
    const room = await getAdminRoom(code);
    if (!room || !room.photos.some((photo) => photo.id === photoId)) return notFound();
    const isPublic = room.isActive && room.verificationStatus === "verified";
    if (!isPublic && !(await isManager(request))) return notFound();

    const stored = await openObjectStream(photoObjectPath(code, photoId, file));
    // A listed photo whose object is gone is answered like any missing photo
    // [turunan].
    if (!stored) return notFound();

    const headers: Record<string, string> = {
      "Content-Type": PHOTO_FILES[file],
      "Cache-Control": isPublic ? PUBLIC_PHOTO_CACHE_CONTROL : MANAGER_PHOTO_CACHE_CONTROL,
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
