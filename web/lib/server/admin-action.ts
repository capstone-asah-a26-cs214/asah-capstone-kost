import "server-only";

import { redirect, unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  checkSessionCookie,
  clearSessionCookie,
  getSession,
  SESSION_COOKIE_NAME,
  SIGNED_OUT_THIS_DEVICE_PATH,
  type Session,
} from "./auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE, type ErrorCode, type FieldError } from "./errors";
import { errorResponse, requestCookie } from "./http";

// Every Server Action of the manager panel is made with adminAction()
// (requirement 9, design "`adminAction()`"). The session is checked before
// anything else, so an action without a valid session never reads or writes
// data.

export type ActionError = { code: ErrorCode; message: string; details?: FieldError[] };

// One shape for every panel action (9.9): success with data, or failure with a
// code from docs/api-contract.md section 1.3 and an Indonesian message.
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: ActionError };

export const UNAUTHENTICATED_MESSAGE = "Sesi pengelola tidak sah atau sudah berakhir. Silakan masuk lagi.";
export const VALIDATION_MESSAGE = "Ada isian yang perlu diperbaiki.";
export const INTERNAL_ERROR_MESSAGE = "Terjadi kesalahan di server. Perubahan tidak disimpan. Coba lagi.";

function failure(code: ErrorCode, message: string, details?: FieldError[]): { ok: false; error: ActionError } {
  return { ok: false, error: details ? { code, message, details } : { code, message } };
}

export type AdminActionOptions = {
  // [turunan] Only for the sign-out action (8.17, 9.17, T25). When Firebase
  // Authentication cannot check the session, the handler does not run: the
  // cookie of this browser is removed and the manager goes to the sign-in
  // page with the "signed out on this device" notice. A session shown to be
  // not valid is refused as for every other action. The guard test of task
  // 30 fails if any other action sets it.
  signOutWhenAuthUnavailable?: boolean;
};

export type AdminActionSettings = Readonly<Required<AdminActionOptions>>;

// Every function adminAction() makes, with its settings. The guard test of
// task 30 reads it: a panel export missing here was not made by adminAction().
const made = new WeakMap<object, AdminActionSettings>();

export function adminActionOptions(action: unknown): AdminActionSettings | undefined {
  return typeof action === "function" ? made.get(action) : undefined;
}

// The function adminAction() returns (9.19). The input is checked by the
// schema at run time, so its type stays `unknown`. An action whose schema
// accepts undefined, such as signOut, can be called without an argument; an
// action whose schema needs input must be given one. tests/types/
// admin-action-calls.ts fails to compile when this rule breaks.
export type AdminActionFunction<S extends z.ZodType, T> = undefined extends z.input<S>
  ? (input?: unknown) => Promise<ActionResult<T>>
  : (input: unknown) => Promise<ActionResult<T>>;

export function adminAction<S extends z.ZodType, T>(
  schema: S,
  handler: (input: z.output<S>, session: Session) => Promise<T>,
  // Refreshes the pages the change affects (9.7). Panel actions pass the
  // function of lib/server/revalidate.ts (task 36). It is not called when the
  // handler redirects (9.18, T28), which is why only signOut may redirect
  // from its handler; the guard test of task 30 enforces it.
  revalidate: (input: z.output<S>, data: T) => void | Promise<void>,
  options: AdminActionOptions = {},
): AdminActionFunction<S, T> {
  const settings: AdminActionSettings = Object.freeze({
    signOutWhenAuthUnavailable: options.signOutWhenAuthUnavailable === true,
  });
  const action = async (input?: unknown): Promise<ActionResult<T>> => {
    const session = await getSession();
    if (session.status === "unavailable") {
      if (settings.signOutWhenAuthUnavailable) {
        // Sign-out removes the cookie even now (T25); nothing is revoked,
        // since the account is not known.
        await clearSessionCookie();
        console.error("Logout: the session could not be checked; the cookie of this browser was removed.");
        redirect(SIGNED_OUT_THIS_DEVICE_PATH);
      }
      // The cookie is kept: the session may well be valid (9.15, T23).
      return failure("SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE);
    }
    if (session.status === "none") {
      if (session.clearCookie) await clearSessionCookie();
      return failure("UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    }

    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return failure("VALIDATION_ERROR", VALIDATION_MESSAGE, toFieldErrors(parsed.error));
    }

    let data: T;
    try {
      data = await handler(parsed.data, session);
    } catch (error) {
      // A redirect() or notFound() from the handler is Next.js control flow,
      // not a failure, and goes on to Next.js (9.18, T28).
      unstable_rethrow(error);
      if (error instanceof AppError) return failure(error.code, error.message, error.details);
      // Neither the message nor the stack goes out or into the log: either
      // may hold a token, a cookie, or personal data (9.8).
      console.error(`Panel action failed (${error instanceof Error ? error.name : typeof error}).`);
      return failure("INTERNAL_ERROR", INTERNAL_ERROR_MESSAGE);
    }

    await revalidate(parsed.data, data);
    return { ok: true, data };
  };
  made.set(action, settings);
  // The function takes its input as optional at run time either way; the
  // type decides whether a caller may leave it out.
  return action as AdminActionFunction<S, T>;
}

export const FORBIDDEN_ORIGIN_MESSAGE =
  "Permintaan ditolak karena tidak berasal dari halaman pengelola. Muat ulang halaman, lalu coba lagi.";

// Removes the session cookie from the browser that sent the request (T23).
export const CLEAR_SESSION_COOKIE = `${SESSION_COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

// [turunan] The host the Origin must match is the Host header of the
// request, which Cloud Run passes on as the browser sent it; request.url is
// the fallback when the header is missing. "null" and a value that is not a
// URL never match. Also used by POST /api/whatsapp-clicks, which accepts a
// request without an Origin header (15.6).
export function originMatchesHost(origin: string, request: Request): boolean {
  if (origin === "null") return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return false;
  }
  const host = request.headers.get("host") ?? new URL(request.url).host;
  return originHost.toLowerCase() === host.toLowerCase();
}

// Panel route handlers refuse a request without an Origin header (9.13).
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !!origin && originMatchesHost(origin, request);
}

// [turunan BI6] For safe GET/HEAD panel download routes where browsers omit
// Origin on same-origin link clicks: still refuses any foreign/null Origin or
// cross-site Sec-Fetch-Site before checking the session cookie.
function sameOriginOrSafeGet(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin !== null) return originMatchesHost(origin, request);
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && fetchSite !== "same-origin" && fetchSite !== "none") return false;
  return request.method === "GET" || request.method === "HEAD";
}

// The __session cookie of a request, for route handlers that read it without
// requireAdminRequest, such as the photo route (task 40).
export function sessionCookieOf(request: Request): string | undefined {
  return requestCookie(request, SESSION_COOKIE_NAME);
}

export type RequireAdminRequestOptions = {
  // Allows same-origin GET/HEAD requests without an Origin header (for browser
  // download links like GET /pengelola/indikator/unduh; BI6). Defaults to false
  // so mutating panel route handlers always require Origin.
  allowMissingOriginOnGet?: boolean;
};

// For route handlers of the panel (9.13, 9.14, 9.16). Route handlers do not
// get the Origin check Next.js gives Server Actions, so the Origin is checked
// first, before the session is looked at. A refusal is a ready response in
// the error shape of docs/api-contract.md section 1.3.
export async function requireAdminRequest(
  request: Request,
  options: RequireAdminRequestOptions = {},
): Promise<{ ok: true; session: Session } | { ok: false; response: Response }> {
  const originAllowed = options.allowMissingOriginOnGet
    ? sameOriginOrSafeGet(request)
    : sameOrigin(request);
  if (!originAllowed) {
    return { ok: false, response: errorResponse(403, "FORBIDDEN", FORBIDDEN_ORIGIN_MESSAGE) };
  }
  const session = await checkSessionCookie(sessionCookieOf(request));
  if (session.status === "valid") return { ok: true, session };
  if (session.status === "unavailable") {
    // The cookie is kept (9.16, T23).
    return { ok: false, response: errorResponse(503, "SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE) };
  }
  const response = errorResponse(401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
  if (session.clearCookie) response.headers.append("Set-Cookie", CLEAR_SESSION_COOKIE);
  return { ok: false, response };
}
