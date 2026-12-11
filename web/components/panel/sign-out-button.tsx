"use client";

import { useActionState } from "react";
import { signOut } from "@/app/pengelola/(panel)/actions";
import { buttonClass } from "@/components/ui/button-class";
import { LogOutIcon } from "@/components/ui/icons";

// The "Keluar" button of the panel (spec admin-auth R4, design "Keluar dan
// kepala panel"). It calls the existing signOut action. On success the
// action sends the browser to /pengelola/masuk, with ?keluar=perangkat-ini
// when only this device was signed out (R4.3). While it runs the button is
// disabled and says "Keluar…", so a second press does nothing (R4.2). A
// failure result shows its message, and the button can be pressed again
// (R4.5).
//
// panel-figma-v4 R5.11 (Q6): the same button and flow in three places, only
// the classes differ: "side" at the bottom of the side menu (>= 1024 px),
// "row" as the last row of /pengelola/lainnya and on the page whose session
// cannot be checked ([turunan PF14]), and "icon" in the blue header of the
// dashboard on a phone, 44 px, whose label is kept for screen readers so its
// accessible name is still "Keluar" or "Keluar…".

export const SIGN_OUT_LABEL = "Keluar";
export const SIGN_OUT_BUSY_LABEL = "Keluar…";

export type SignOutVariant = "side" | "row" | "icon";

type SignOutState = Awaited<ReturnType<typeof signOut>> | null;

const BUTTON_CLASS: Record<SignOutVariant, string> = {
  side: `${buttonClass({ variant: "outline", size: "md" })} w-full disabled:opacity-70`,
  row: "flex min-h-14 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] leading-6 font-medium text-error-ink hover:bg-error-bg disabled:opacity-70",
  icon: "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface/15 text-surface hover:bg-surface/25 disabled:opacity-70",
};

const ALERT_CLASS: Record<SignOutVariant, string> = {
  side: "text-sm text-error-ink",
  row: "px-3 text-sm text-error-ink",
  icon: "max-w-[220px] text-right text-sm text-surface",
};

// The action is given to the form as it is, so Next.js runs its redirect;
// it ignores its input (design T24).
export function SignOutButton({ variant = "side" }: { variant?: SignOutVariant }) {
  const [state, action, pending] = useActionState<SignOutState>(signOut, null);
  const label = pending ? SIGN_OUT_BUSY_LABEL : SIGN_OUT_LABEL;
  return (
    <form action={action} className={variant === "icon" ? "flex flex-col items-end gap-1" : "flex flex-col gap-1"}>
      <button type="submit" disabled={pending} className={BUTTON_CLASS[variant]}>
        {variant === "row" ? (
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error-bg text-error-ink"
          >
            <LogOutIcon className="h-5 w-5" />
          </span>
        ) : variant === "side" ? (
          <LogOutIcon className="h-4 w-4 shrink-0" />
        ) : null}
        {variant === "icon" ? (
          <>
            <LogOutIcon className="h-5 w-5" />
            <span className="sr-only">{label}</span>
          </>
        ) : (
          label
        )}
      </button>
      {state && !state.ok && !pending ? (
        <p role="alert" className={ALERT_CLASS[variant]}>
          {state.error.message}
        </p>
      ) : null}
    </form>
  );
}
