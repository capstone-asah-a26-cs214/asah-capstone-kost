import "server-only";

import type { FieldError } from "@/lib/schemas/errors";
import { photoEntrySchema } from "@/lib/schemas/photo";
import { AppError } from "./errors";
import { MAX_PHOTO_BYTES } from "./photos";

// The multipart body of POST /api/admin/rooms/{code}/photos
// (docs/api-contract.md 3.1): one part `file` and an optional part
// `alt_text`.

// [turunan] T40: room for the part headers and alt_text next to a photo of
// the full 5 MB. A file above 5 MB inside a body below this limit is still
// refused by checkPhoto.
export const MULTIPART_OVERHEAD_BYTES = 16 * 1024;
export const MAX_UPLOAD_BODY_BYTES = MAX_PHOTO_BYTES + MULTIPART_OVERHEAD_BYTES;

export const NOT_MULTIPART_MESSAGE =
  "Foto harus dikirim sebagai multipart/form-data dengan bagian file.";
export const INVALID_UPLOAD_MESSAGE = "Data unggahan belum sesuai. Perbaiki bagian yang ditandai.";
export const MISSING_FILE_MESSAGE = "Pilih satu foto untuk diunggah.";
export const ONE_FILE_MESSAGE = "Kirim satu foto per unggahan.";
export const FILE_NOT_A_FILE_MESSAGE = "Bagian file harus berupa berkas foto.";
export const ONE_ALT_TEXT_MESSAGE = "Kirim teks alternatif satu kali saja.";
export const UNKNOWN_PART_MESSAGE = "Bagian ini tidak dikenal. Kirim hanya file dan alt_text.";
export const UPLOAD_ROOM_NOT_FOUND_MESSAGE = "Kamar tidak ditemukan. Periksa kode kamar.";
// Temporary answer of the upload route until task 39 stores the photo.
export const UPLOAD_NOT_READY_MESSAGE = "Penyimpanan foto belum tersedia.";

// A field name sent by the client is echoed back in `details`; it is cut so a
// long name does not fill the answer.
const MAX_ECHOED_FIELD_LENGTH = 50;

export type PhotoForm = { file: Buffer; altText: string | null };

function isMultipart(contentType: string | null): contentType is string {
  if (!contentType) return false;
  const [type, ...parameters] = contentType.split(";").map((part) => part.trim());
  return (
    type.toLowerCase() === "multipart/form-data" &&
    parameters.some((parameter) => /^boundary=.+/i.test(parameter))
  );
}

// [turunan] T41: parts other than file and alt_text, more than one file, a
// file sent as text, and alt_text sent twice or as a file are all 422
// (docs/api-contract.md 1.2: unknown fields are refused). An empty alt_text
// is stored as null.
export async function parsePhotoForm(body: Buffer, contentType: string | null): Promise<PhotoForm> {
  if (!isMultipart(contentType)) throw new AppError("BAD_REQUEST", NOT_MULTIPART_MESSAGE);
  let form: FormData;
  try {
    // The body is already in memory and within the limit; undici, which
    // Node.js uses for Request and Response, parses it.
    form = await new Response(new Uint8Array(body), { headers: { "content-type": contentType } }).formData();
  } catch {
    throw new AppError("BAD_REQUEST", NOT_MULTIPART_MESSAGE);
  }

  const details: FieldError[] = [];
  for (const name of new Set(form.keys())) {
    if (name !== "file" && name !== "alt_text") {
      details.push({ field: name.slice(0, MAX_ECHOED_FIELD_LENGTH), message: UNKNOWN_PART_MESSAGE });
    }
  }

  const files = form.getAll("file");
  let file: File | null = null;
  if (files.length === 0) details.push({ field: "file", message: MISSING_FILE_MESSAGE });
  else if (files.length > 1) details.push({ field: "file", message: ONE_FILE_MESSAGE });
  else if (typeof files[0] === "string") details.push({ field: "file", message: FILE_NOT_A_FILE_MESSAGE });
  else file = files[0];

  const altTexts = form.getAll("alt_text");
  let altText: string | null = null;
  if (altTexts.length > 1) {
    details.push({ field: "alt_text", message: ONE_ALT_TEXT_MESSAGE });
  } else if (altTexts.length === 1) {
    const parsed = photoEntrySchema.shape.altText.safeParse(altTexts[0]);
    if (parsed.success) altText = parsed.data;
    else details.push({ field: "alt_text", message: parsed.error.issues[0]?.message ?? INVALID_UPLOAD_MESSAGE });
  }

  if (details.length > 0 || !file) {
    throw new AppError("VALIDATION_ERROR", INVALID_UPLOAD_MESSAGE, details);
  }
  return { file: Buffer.from(await file.arrayBuffer()), altText };
}
