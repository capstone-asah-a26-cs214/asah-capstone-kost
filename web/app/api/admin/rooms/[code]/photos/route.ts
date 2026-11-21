import { MAX_PHOTOS_PER_ROOM } from "@/lib/schemas/photo";
import { requireAdminRequest } from "@/lib/server/admin-action";
import { AppError } from "@/lib/server/errors";
import { appErrorResponse, errorResponse, JSON_CONTENT_TYPE } from "@/lib/server/http";
import { storeRoomPhoto } from "@/lib/server/photo-store";
import { MAX_UPLOAD_BODY_BYTES, parsePhotoForm, UPLOAD_ROOM_NOT_FOUND_MESSAGE } from "@/lib/server/photo-upload";
import { checkPhoto, PHOTO_TOO_LARGE_MESSAGE } from "@/lib/server/photos";
import { revalidateRoomPages } from "@/lib/server/revalidate";
import { getAdminRoom, PHOTO_LIMIT_MESSAGE } from "@/lib/server/rooms";
import { readLimitedBody } from "@/lib/server/upload-body";

// POST /api/admin/rooms/{code}/photos (docs/api-contract.md 3.1,
// requirement 11). Uploads one room photo. A route handler, not a Server
// Action (11.17).
//
// The checks run in the order of 11.2, and a request that fails more than
// one gets the error of the earliest:
//   1. Origin, then session and admin claim (requireAdminRequest): 403, 401,
//      or 503 when the session cannot be checked;
//   2. the room exists, drafts and inactive rooms included (T41): 404, or
//      503 when Firestore cannot be reached;
//   3. size: Content-Length, then the bytes that really arrive (T40): 413;
//   4. the multipart body itself (T41): 400 or 422;
//   5. format, from the file's own bytes (11.4): 415, or 413 for a file
//      above 5 MB inside the body;
//   6. the number of photos (11.5): 409. The transaction of task 37 checks
//      it again when the entry is written.
//
// Nothing is stored or changed before every check has passed (11.13). Then
// storeRoomPhoto (task 39) makes and saves the three derivatives and adds the
// entry, removing the objects again if a later step fails (11.14, 11.15); the
// pages are refreshed with the same function as the panel actions (11.16);
// and the answer is 201 with the photo (docs/api-contract.md 3.1).
//
// [turunan] T42: a refusal sent before the whole body has been read (steps 1
// to 3) carries Connection: close. Without it, Node.js keeps the connection
// alive and reads the rest of the body after the answer, up to all of it
// (task 38, measured on the standalone build). With it, Node.js stops reading
// and closes the connection once the answer is sent.

type Context = { params: Promise<{ code: string }> };

const tooLarge = () => new AppError("PAYLOAD_TOO_LARGE", PHOTO_TOO_LARGE_MESSAGE);

function closeConnection(response: Response): Response {
  response.headers.set("Connection", "close");
  return response;
}

export async function POST(request: Request, context: Context): Promise<Response> {
  const admin = await requireAdminRequest(request);
  if (!admin.ok) return closeConnection(admin.response);

  const { code } = await context.params;
  let bodyRead = false;
  try {
    const room = await getAdminRoom(code);
    if (!room) return closeConnection(errorResponse(404, "NOT_FOUND", UPLOAD_ROOM_NOT_FOUND_MESSAGE));

    const body = await readLimitedBody(request, MAX_UPLOAD_BODY_BYTES, tooLarge);
    bodyRead = true;
    const form = await parsePhotoForm(body, request.headers.get("content-type"));
    checkPhoto(form.file);
    if (room.photos.length >= MAX_PHOTOS_PER_ROOM) {
      throw new AppError("PHOTO_LIMIT_REACHED", PHOTO_LIMIT_MESSAGE);
    }

    const photo = await storeRoomPhoto(room.code, form.file, form.altText);
    revalidateRoomPages(room.code);
    return Response.json(
      {
        data: {
          id: photo.id,
          alt_text: photo.altText,
          width: photo.width,
          height: photo.height,
          created_at: photo.createdAt,
          urls: photo.urls,
        },
      },
      { status: 201, headers: { "Content-Type": JSON_CONTENT_TYPE, "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AppError) {
      // A room that went away while the photo was stored: the same 404 as
      // step 2, without the code from the path (T41).
      const response =
        error.code === "NOT_FOUND"
          ? errorResponse(404, "NOT_FOUND", UPLOAD_ROOM_NOT_FOUND_MESSAGE)
          : appErrorResponse(error);
      return bodyRead ? response : closeConnection(response);
    }
    throw error;
  }
}
