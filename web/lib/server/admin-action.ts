import "server-only";

import type { z } from "zod";
import { toFieldErrors } from "@/lib/schemas/errors";
import { clearSessionCookie, getSession, type Session } from "./auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE, type ErrorCode, type FieldError } from "./errors";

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

export function adminAction<S extends z.ZodType, T>(
  schema: S,
  handler: (input: z.output<S>, session: Session) => Promise<T>,
  // Refreshes the pages the change affects (9.7). Panel actions pass the
  // function of lib/server/revalidate.ts (task 36).
  revalidate: (input: z.output<S>, data: T) => void | Promise<void>,
): (input: unknown) => Promise<ActionResult<T>> {
  return async (input: unknown) => {
    const session = await getSession();
    if (session.status === "unavailable") {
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
      if (error instanceof AppError) return failure(error.code, error.message, error.details);
      // Neither the message nor the stack goes out or into the log: either
      // may hold a token, a cookie, or personal data (9.8).
      console.error(`Panel action failed (${error instanceof Error ? error.name : typeof error}).`);
      return failure("INTERNAL_ERROR", INTERNAL_ERROR_MESSAGE);
    }

    await revalidate(parsed.data, data);
    return { ok: true, data };
  };
}
