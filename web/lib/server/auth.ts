import "server-only";

import { withDeadline } from "./deadline";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "./errors";
import { getAdminAuth, type DecodedIdToken } from "./firebase";

// Manager sessions (requirement 8, design "Alur login pengelola"). Firebase
// Authentication signs the session cookie, so there is no session secret to
// keep.

export const SESSION_COOKIE_NAME = "__session";
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
// An ID token is exchanged for a cookie only when its sign-in is this recent.
export const RECENT_LOGIN_SECONDS = 5 * 60;
// [turunan] T22: every call to Firebase Authentication gets this deadline.
// The Admin SDK on its own waits 25 seconds per call and may retry.
export const AUTH_TIMEOUT_MS = 10_000;

export const INVALID_LOGIN_MESSAGE = "Data masuk tidak sah atau sudah kedaluwarsa. Silakan masuk lagi.";
export const LOGIN_TOO_OLD_MESSAGE = "Waktu masuk sudah lebih dari 5 menit lalu. Silakan masuk lagi.";
export const NOT_ADMIN_MESSAGE = "Akun ini tidak punya akses pengelola.";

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

// One call to Firebase Authentication. Errors that say the token is not valid
// pass through unchanged; every other failure becomes SERVICE_UNAVAILABLE.
export function authCall<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, AUTH_TIMEOUT_MS, unavailable, (error) =>
    isInvalidAuthError(error) ? null : unavailable(),
  );
}

export type SessionCookieOptions = {
  httpOnly: true;
  secure: true;
  sameSite: "lax";
  path: "/";
  maxAge: number;
};

export type SessionCookie = {
  name: typeof SESSION_COOKIE_NAME;
  value: string;
  options: SessionCookieOptions;
};

export function sessionCookieOptions(): SessionCookieOptions {
  return { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: SESSION_MAX_AGE_SECONDS };
}

async function rejectingInvalid<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await authCall(operation);
  } catch (error) {
    if (isInvalidAuthError(error)) throw new AppError("UNAUTHENTICATED", INVALID_LOGIN_MESSAGE);
    throw error;
  }
}

// Exchanges an ID token for a session cookie (8.1 to 8.4, 8.16). The caller,
// the sign-in action of task 28, sets the cookie. Every rejection throws an
// AppError, so no cookie exists unless this returns.
export async function createSession(idToken: string): Promise<SessionCookie> {
  const decoded: DecodedIdToken = await rejectingInvalid(() =>
    getAdminAuth().verifyIdToken(idToken, true),
  );
  if (Date.now() / 1000 - decoded.auth_time > RECENT_LOGIN_SECONDS) {
    throw new AppError("UNAUTHENTICATED", LOGIN_TOO_OLD_MESSAGE);
  }
  if (decoded.admin !== true) {
    throw new AppError("UNAUTHENTICATED", NOT_ADMIN_MESSAGE);
  }
  const value = await rejectingInvalid(() =>
    getAdminAuth().createSessionCookie(idToken, { expiresIn: SESSION_MAX_AGE_SECONDS * 1000 }),
  );
  return { name: SESSION_COOKIE_NAME, value, options: sessionCookieOptions() };
}
