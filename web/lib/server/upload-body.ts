import "server-only";

import { AppError } from "./errors";

// Reads a request body with a byte limit of its own (11.3, T40).
//
// Next.js 16.4.6 puts no limit on the body of a route handler: the handler
// gets the request stream as it arrives. The 10 MB of
// experimental.proxyClientMaxBodySize only applies to requests proxy.ts runs
// on, and its matcher never covers /api (proxy.ts). So the limit is kept
// here, in two steps:
//
// 1. A Content-Length header above the limit is refused before a single byte
//    of the body is read.
// 2. The bytes that actually arrive are counted while they are read, and
//    reading stops the moment the count passes the limit, whatever the header
//    said. A header that claims less than is sent changes nothing.
//
// The body is never read with request.arrayBuffer() or request.formData(),
// which would take in all of it first.

export const UNREADABLE_BODY_MESSAGE = "Isi permintaan tidak terbaca. Unggah lagi.";

function declaredLength(request: Request): number | null {
  const header = request.headers.get("content-length");
  if (header === null) return null;
  const value = header.trim();
  return /^\d+$/.test(value) ? Number(value) : null;
}

export async function readLimitedBody(
  request: Request,
  limitBytes: number,
  tooLarge: () => AppError,
): Promise<Buffer> {
  const declared = declaredLength(request);
  if (declared !== null && declared > limitBytes) throw tooLarge();

  const body = request.body;
  if (!body) return Buffer.alloc(0);
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch {
      // The sender went away or the stream broke part-way through.
      throw new AppError("BAD_REQUEST", UNREADABLE_BODY_MESSAGE);
    }
    if (chunk.done) break;
    received += chunk.value.byteLength;
    if (received > limitBytes) {
      // Stop taking in the body. Cancelling is not awaited: the answer does
      // not depend on how the stream winds down.
      reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    chunks.push(chunk.value);
  }
  return Buffer.concat(chunks, received);
}
