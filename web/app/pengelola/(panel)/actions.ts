"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { adminAction } from "@/lib/server/admin-action";
import { destroySession, SIGN_IN_PATH, SIGNED_OUT_THIS_DEVICE_PATH } from "@/lib/server/auth";

// Server Actions of the manager panel (9.1). Every export is made with
// adminAction(); the guard test of task 30 calls each one without a valid
// session and fails for an export that adminAction() did not make.

// Nothing in the catalogue changes when signing out.
const nothingToRevalidate = () => {};

// Sign-out (8.6, 8.17, T24, T25). Revokes every session of the account,
// removes the cookie of this browser, and goes to the sign-in page. When
// revoking fails, or Authentication cannot check the session at all, only
// this device is signed out and the sign-in page says so. The input is
// ignored: a form sends FormData, a button sends nothing.
export const signOut = adminAction(
  z.unknown(),
  async (_input, session) => {
    const { revoked } = await destroySession(session.uid);
    redirect(revoked ? SIGN_IN_PATH : SIGNED_OUT_THIS_DEVICE_PATH);
  },
  nothingToRevalidate,
  { signOutWhenAuthUnavailable: true },
);
