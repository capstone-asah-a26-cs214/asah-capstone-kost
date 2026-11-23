"use client";

import { useActionState } from "react";
import { signOut } from "@/app/pengelola/(panel)/actions";

// The "Keluar" button of every panel page (spec admin-auth R4, design
// "Keluar dan kepala panel"). It calls the existing signOut action. On
// success the action sends the browser to /pengelola/masuk, with
// ?keluar=perangkat-ini when only this device was signed out (R4.3). While
// it runs the button is disabled and says "Keluar…", so a second press does
// nothing (R4.2). A failure result shows its message, and the button can be
// pressed again (R4.5).

export const SIGN_OUT_LABEL = "Keluar";
export const SIGN_OUT_BUSY_LABEL = "Keluar…";

type SignOutState = Awaited<ReturnType<typeof signOut>> | null;

// The action is given to the form as it is, so Next.js runs its redirect;
// it ignores its input (design T24).
export function SignOutButton() {
  const [state, action, pending] = useActionState<SignOutState>(signOut, null);
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-xl border border-panel-ink px-4 text-sm font-semibold text-panel-ink disabled:border-panel-label disabled:text-panel-label"
      >
        {pending ? SIGN_OUT_BUSY_LABEL : SIGN_OUT_LABEL}
      </button>
      {state && !state.ok && !pending ? (
        <p role="alert" className="max-w-full text-right text-sm text-panel-ink">
          {state.error.message}
        </p>
      ) : null}
    </form>
  );
}
