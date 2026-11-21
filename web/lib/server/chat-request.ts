import "server-only";

import { chatRequestSchema, type ChatRequest } from "@/lib/schemas/chat";
import { toFieldErrors } from "@/lib/schemas/errors";
import { AppError } from "./errors";
import { readLimitedBody } from "./upload-body";

// Reads and checks the body of POST /api/chat (13.1 to 13.3,
// docs/api-contract.md section 2.2).
//
// - A body that is not valid JSON in UTF-8, or an empty body: BAD_REQUEST
//   (13.1).
// - A body above MAX_CHAT_BODY_BYTES: PAYLOAD_TOO_LARGE, counted while it is
//   read, so a large body is never taken in whole ([turunan] T48).
// - A body the schema refuses: VALIDATION_ERROR with `details` (13.2, 13.3).
// The Content-Type is not checked, as in POST /api/whatsapp-clicks.

// [turunan] T48: the largest valid body is 3,500 characters (code points),
// and one code point written as a JSON escape takes up to 12 bytes
// (a surrogate pair, 😀), so 42,000 bytes plus the keys always fit.
export const MAX_CHAT_BODY_BYTES = 64 * 1024;

export const CHAT_BAD_REQUEST_MESSAGE = "Isi permintaan bukan JSON yang sah. Kirim ulang pertanyaannya.";
export const CHAT_TOO_LARGE_MESSAGE =
  "Isi permintaan terlalu besar. Persingkat pertanyaan atau riwayat percakapannya.";
export const CHAT_VALIDATION_MESSAGE = "Ada isian chat yang perlu diperbaiki.";

const tooLarge = () => new AppError("PAYLOAD_TOO_LARGE", CHAT_TOO_LARGE_MESSAGE);

export async function readChatRequest(request: Request): Promise<ChatRequest> {
  let body: Buffer;
  try {
    body = await readLimitedBody(request, MAX_CHAT_BODY_BYTES, tooLarge);
  } catch (error) {
    if (error instanceof AppError && error.code === "PAYLOAD_TOO_LARGE") throw error;
    throw new AppError("BAD_REQUEST", CHAT_BAD_REQUEST_MESSAGE);
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    throw new AppError("BAD_REQUEST", CHAT_BAD_REQUEST_MESSAGE);
  }
  const parsed = chatRequestSchema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", CHAT_VALIDATION_MESSAGE, toFieldErrors(parsed.error));
  }
  return parsed.data;
}
