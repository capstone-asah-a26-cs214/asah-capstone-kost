import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PANEL_PATH, SESSION_COOKIE_NAME, SIGN_IN_PATH } from "@/lib/panel-routes";
import { SIGN_OUT_NOTICE_PARAM, SIGNED_OUT_THIS_DEVICE } from "@/lib/sign-out-notice";
import { AUTH_TIMEOUT_MS, authCall, isInvalidAuthError } from "./auth-call";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "./errors";
import { getAdminAuth, type DecodedIdToken } from "./firebase";

// Manager sessions (requirement 8, design "Alur login pengelola"). Firebase
// Authentication signs the session cookie, so there is no session secret to
// keep.

// Defined in lib/panel-routes.ts, which proxy.ts can import.
export { PANEL_PATH, SESSION_COOKIE_NAME, SIGN_IN_PATH };
export const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
// An ID token is exchanged for a cookie only when its sign-in is this recent.
export const RECENT_LOGIN_SECONDS = 5 * 60;
// One call to Firebase Authentication with its deadline lives in
// auth-call.ts, which the create-admin script can load outside Next.js.
export { AUTH_TIMEOUT_MS, authCall, isInvalidAuthError };

export const INVALID_LOGIN_MESSAGE = "Data masuk tidak sah atau sudah kedaluwarsa. Silakan masuk lagi.";
export const LOGIN_TOO_OLD_MESSAGE = "Waktu masuk sudah lebih dari 5 menit lalu. Silakan masuk lagi.";
export const NOT_ADMIN_MESSAGE = "Akun ini tidak punya akses pengelola.";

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

// Where sign-out goes when only this device was signed out (8.17, T26).
export const SIGNED_OUT_THIS_DEVICE_PATH = `${SIGN_IN_PATH}?${SIGN_OUT_NOTICE_PARAM}=${SIGNED_OUT_THIS_DEVICE}`;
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
