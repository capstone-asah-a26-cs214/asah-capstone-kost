"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionError } from "@/lib/server/admin-action";
import {
  createSession,
  ID_TOKEN_MAX_LENGTH,
  INVALID_LOGIN_MESSAGE,
  PANEL_PATH,
  SIGN_IN_ERROR_MESSAGE,
  type SessionCookie,
} from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";

// The token exchange of the sign-in page (8.1 to 8.4, 8.16, design T27). It
// is the only Server Action outside adminAction(), because it runs before
// there is a session (9.2). The page and its form belong to spec admin-auth.
//
// A rejection returns the failure shape of panel actions and sets no cookie.
// On success the cookie is set and the manager goes to the panel; redirect()
// ends the action, so nothing is returned then.

const idTokenSchema = z.string().min(1).max(ID_TOKEN_MAX_LENGTH);

export async function exchangeIdToken(idToken: unknown): Promise<{ ok: false; error: ActionError }> {
  const parsed = idTokenSchema.safeParse(idToken);
  if (!parsed.success) {
    // Treated like a token that is not valid; Authentication is not asked.
    return { ok: false, error: { code: "UNAUTHENTICATED", message: INVALID_LOGIN_MESSAGE } };
  }

  let session: SessionCookie;
  try {
    session = await createSession(parsed.data);
  } catch (error) {
    if (error instanceof AppError) return { ok: false, error: { code: error.code, message: error.message } };
    // Neither the message nor the stack goes out or into the log: either
    // may hold the token.
    console.error(`Sign-in failed (${error instanceof Error ? error.name : typeof error}).`);
    return { ok: false, error: { code: "INTERNAL_ERROR", message: SIGN_IN_ERROR_MESSAGE } };
  }

  (await cookies()).set(session.name, session.value, session.options);
  redirect(PANEL_PATH);
}
