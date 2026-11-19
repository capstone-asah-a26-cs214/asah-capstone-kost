import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SIGN_OUT_NOTICE_PARAM, SIGNED_OUT_THIS_DEVICE } from "@/lib/sign-out-notice";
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

export const SIGN_IN_PATH = "/pengelola/masuk";
// Where sign-out goes when only this device was signed out (8.17, T26).
export const SIGNED_OUT_THIS_DEVICE_PATH = `${SIGN_IN_PATH}?${SIGN_OUT_NOTICE_PARAM}=${SIGNED_OUT_THIS_DEVICE}`;
// Where the token exchange sends the manager once the cookie is set (8.1).
export const PANEL_PATH = "/pengelola";
// [turunan] T27: the longest input the token exchange passes on to
// Firebase Authentication. ID tokens are about a kilobyte.
export const ID_TOKEN_MAX_LENGTH = 8_192;
export const SIGN_IN_ERROR_MESSAGE = "Terjadi kesalahan di server saat masuk. Silakan coba lagi.";

// The three outcomes of a session check (8.8). `clearCookie` is true only when
// a cookie was sent and the server is sure it is not valid: broken or for
// another project, expired, revoked, the account disabled or gone, or no admin
// claim (T23). When Authentication cannot be reached the outcome is
// "unavailable" and the cookie is left alone.
export type SessionCheck =
  | { status: "valid"; uid: string }
  | { status: "none"; clearCookie: boolean }
  | { status: "unavailable" };

export type Session = Extract<SessionCheck, { status: "valid" }>;

export async function checkSessionCookie(value: string | undefined): Promise<SessionCheck> {
  if (!value) return { status: "none", clearCookie: false };
  let decoded: DecodedIdToken;
  try {
    decoded = await authCall(() => getAdminAuth().verifySessionCookie(value, true));
  } catch (error) {
    if (isInvalidAuthError(error)) return { status: "none", clearCookie: true };
    return { status: "unavailable" };
  }
  if (decoded.admin !== true) return { status: "none", clearCookie: true };
  return { status: "valid", uid: decoded.uid };
}

// The session of the current request, from its __session cookie.
export async function getSession(): Promise<SessionCheck> {
  const store = await cookies();
  return checkSessionCookie(store.get(SESSION_COOKIE_NAME)?.value);
}

// Removes the __session cookie from the browser. Only Server Actions and route
// handlers may change cookies; a page cannot.
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

// For panel pages (8.5, 8.9): a page without a valid session goes to the
// sign-in page; a session that cannot be checked is an error, not a redirect,
// and the cookie is kept. How the page answers 503 is shown in task 32.
export async function requireAdmin(): Promise<Session> {
  const session = await getSession();
  if (session.status === "valid") return session;
  if (session.status === "none") redirect(SIGN_IN_PATH);
  throw new AppError("SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE);
}

// Logout (8.6, 8.17, T24). Revokes every session of the account, then removes
// the cookie of this browser, even when revoking fails or times out, so that
// pressing "keluar" always signs this device out. `revoked: false` tells the
// page to say that only this device was signed out. The log holds the error
// code only, never the uid, email, or cookie.
export async function destroySession(uid: string): Promise<{ revoked: boolean }> {
  let revoked = true;
  try {
    await authCall(() => getAdminAuth().revokeRefreshTokens(uid));
  } catch (error) {
    revoked = false;
    const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
    console.error(`Logout: revoking the session tokens failed (${typeof code === "string" ? code : "unknown"}).`);
  }
  await clearSessionCookie();
  return { revoked };
}
