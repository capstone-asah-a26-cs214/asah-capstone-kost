import "server-only";

import type { FieldError } from "@/lib/schemas/errors";

// Errors that server modules throw for callers to turn into the error shape of
// docs/api-contract.md section 1.3. The message is shown to the user, so it is
// Indonesian and never holds tokens, cookies, or personal data.

export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "DUPLICATE_ROOM_CODE"
  | "PHOTO_LIMIT_REACHED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "VALIDATION_ERROR"
  | "RATE_LIMITED"
  | "CHAT_DAILY_LIMIT_REACHED"
  | "INTERNAL_ERROR"
  | "UPSTREAM_ERROR"
  | "SERVICE_UNAVAILABLE"
  | "UPSTREAM_TIMEOUT";

export type { FieldError };

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details?: FieldError[];

  constructor(code: ErrorCode, message: string, details?: FieldError[]) {
    super(message);
    this.name = "AppError";
    this.code = code;
    if (details) this.details = details;
  }
}

export const FIRESTORE_UNAVAILABLE_MESSAGE =
  "Layanan data sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.";

export const STORAGE_UNAVAILABLE_MESSAGE =
  "Penyimpanan foto sedang tidak bisa dihubungi. Coba lagi beberapa saat lagi.";

export const AUTH_UNAVAILABLE_MESSAGE =
  "Layanan masuk sedang tidak bisa dihubungi, jadi sesi Anda belum bisa diperiksa. Coba lagi beberapa saat lagi.";

// gRPC status codes used by the Firestore client.
const GRPC_DEADLINE_EXCEEDED = 4;
const GRPC_NOT_FOUND = 5;
const GRPC_ALREADY_EXISTS = 6;
const GRPC_RESOURCE_EXHAUSTED = 8;
const GRPC_ABORTED = 10;
const GRPC_UNAVAILABLE = 14;

function grpcCode(error: unknown): unknown {
  return typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
}

// Firestore cannot serve the call now: out of reach, no answer in time, or
// a quota used up (RESOURCE_EXHAUSTED, [turunan] T54). For reads and writes.
export function isFirestoreUnavailable(error: unknown): boolean {
  const code = grpcCode(error);
  return code === GRPC_UNAVAILABLE || code === GRPC_DEADLINE_EXCEEDED || code === GRPC_RESOURCE_EXHAUSTED;
}

// A write or transaction that lost against other transactions on the same
// documents, after the client's own retries ([turunan] T54).
export function isFirestoreAborted(error: unknown): boolean {
  return grpcCode(error) === GRPC_ABORTED;
}

export function isFirestoreAlreadyExists(error: unknown): boolean {
  return grpcCode(error) === GRPC_ALREADY_EXISTS;
}

export function isFirestoreNotFound(error: unknown): boolean {
  return grpcCode(error) === GRPC_NOT_FOUND;
}
