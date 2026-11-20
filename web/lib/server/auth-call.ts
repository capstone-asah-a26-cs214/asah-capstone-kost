import "server-only";

import { withDeadline } from "./deadline";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "./errors";

// One call to Firebase Authentication with its deadline (T22, T23). Kept
// apart from auth.ts, which uses next/headers and next/navigation, so that
// the create-admin script can use it outside Next.js (task 33). auth.ts
// re-exports everything here.

// [turunan] T22: every call to Firebase Authentication gets this deadline.
// The Admin SDK on its own waits 25 seconds per call and may retry.
export const AUTH_TIMEOUT_MS = 10_000;

// Error codes of the Admin SDK that mean the token or cookie itself is not
// valid: broken or for another project, expired, revoked, or the account is
// disabled or gone (T23). Any other failure, including a deadline, means the
// session could not be checked.
const INVALID_AUTH_CODES = new Set([
  "auth/argument-error",
  "auth/invalid-argument",
  "auth/invalid-id-token",
  "auth/id-token-expired",
  "auth/id-token-revoked",
  "auth/session-cookie-expired",
  "auth/session-cookie-revoked",
  "auth/user-disabled",
  "auth/user-not-found",
]);

export function isInvalidAuthError(error: unknown): boolean {
  const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
  return typeof code === "string" && INVALID_AUTH_CODES.has(code);
}

const unavailable = () => new AppError("SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE);

// Errors that say the token is not valid pass through unchanged; every other
// failure becomes SERVICE_UNAVAILABLE.
export function authCall<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, AUTH_TIMEOUT_MS, unavailable, (error) =>
    isInvalidAuthError(error) ? null : unavailable(),
  );
}
