"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { requestPasswordReset, signInAndExchange } from "@/lib/firebase-client";
import { passwordResetSchema, signInSchema } from "@/lib/schemas/sign-in";
import type { SignInClientConfig } from "@/lib/server/sign-in-config";
import { RESET_FAILED_MESSAGE, SIGN_IN_FAILED_MESSAGE } from "@/lib/sign-in-messages";
import { textButtonClass } from "@/components/ui/form-styles";
import { PasswordResetFields } from "./password-reset-fields";
import { SignInFields, type SignInFieldErrors } from "./sign-in-fields";

// The sign-in form of /pengelola/masuk and its password reset form (spec
// admin-auth R2, R3, design "Komponen" and A8). The only module that imports
// lib/firebase-client, so the Firebase SDK is bundled for this page only
// (project-foundation 1.8, R1.9).
//
// Each form has the states idle, submitting, and failed (the reset form also
// succeeded). While submitting its button is disabled and a second submit is
// ignored (R2.2, R3.5). After a failed sign-in the email stays and the
// password is emptied (A7). Nothing the manager types is logged, put in a
// URL, or stored in the browser (R2.10, R2.11).

type SignInStatus = "idle" | "submitting" | "failed";
type ResetStatus = "idle" | "submitting" | "sent" | "failed";

const noSubscription = () => () => {};

// The text button under the form (design A14). Tests that look for
// "Lupa kata sandi" still find it, since Playwright matches part of a name.
export const FORGOT_PASSWORD_LABEL = "Lupa kata sandi?";

export function LoginForm({ config }: { config: SignInClientConfig }) {
  // false in the HTML from the server; true once React runs in the browser.
  const ready = useSyncExternalStore(noSubscription, () => true, () => false);
  const [mode, setMode] = useState<"sign-in" | "reset">("sign-in");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<SignInStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<SignInFieldErrors>({});
  const busyRef = useRef(false);

  const [resetEmail, setResetEmail] = useState("");
  const [resetStatus, setResetStatus] = useState<ResetStatus>("idle");
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetFieldError, setResetFieldError] = useState<string | null>(null);
  const resetBusyRef = useRef(false);

  async function submit() {
    if (busyRef.current) return;
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: SignInFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === "email" || field === "password") && !errors[field]) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      setMessage(null);
      setStatus("failed");
      return;
    }

    busyRef.current = true;
    setFieldErrors({});
    setMessage(null);
    setStatus("submitting");
    let failure: { message: string; field?: "email" | "password" } | null;
    try {
      const outcome = await signInAndExchange(config, parsed.data.email, parsed.data.password);
      failure = outcome.ok ? null : outcome;
    } catch {
      // For example kost-web itself could not be reached for the exchange.
      failure = { message: SIGN_IN_FAILED_MESSAGE };
    }
    if (failure === null) return; // The browser is on its way to the panel.

    busyRef.current = false;
    setPassword("");
    setStatus("failed");
    if (failure.field) setFieldErrors({ [failure.field]: failure.message });
    setMessage(failure.message);
  }

  async function submitReset() {
    if (resetBusyRef.current) return;
    const parsed = passwordResetSchema.safeParse({ email: resetEmail });
    if (!parsed.success) {
      setResetFieldError(parsed.error.issues[0]?.message ?? null);
      setResetMessage(null);
      setResetStatus("failed");
      return;
    }

    resetBusyRef.current = true;
    setResetFieldError(null);
    setResetMessage(null);
    setResetStatus("submitting");
    let outcome: { ok: boolean; message: string; field?: "email" | "password" };
    try {
      outcome = await requestPasswordReset(config, parsed.data.email);
    } catch {
      outcome = { ok: false, message: RESET_FAILED_MESSAGE };
    }
    resetBusyRef.current = false;
    setResetStatus(outcome.ok ? "sent" : "failed");
    if (outcome.field === "email") setResetFieldError(outcome.message);
    setResetMessage(outcome.message);
  }

  function openReset() {
    // The email typed for signing in is carried over, as a convenience.
    setResetEmail(email);
    setResetStatus("idle");
    setResetMessage(null);
    setResetFieldError(null);
    setMode("reset");
  }

  if (mode === "reset") {
    return (
      <PasswordResetFields
        ready={ready}
        busy={resetStatus === "submitting"}
        email={resetEmail}
        onEmailChange={setResetEmail}
        onSubmit={submitReset}
        onBack={() => setMode("sign-in")}
        fieldError={resetFieldError}
        success={resetStatus === "sent" ? resetMessage : null}
        failure={resetStatus === "failed" && !resetFieldError ? resetMessage : null}
      />
    );
  }

  return (
    <div className="space-y-4">
      <SignInFields
        ready={ready}
        busy={status === "submitting"}
        email={email}
        password={password}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={submit}
        fieldErrors={fieldErrors}
        message={message}
      />
      <button
        type="button"
        onClick={openReset}
        disabled={!ready || status === "submitting"}
        className={textButtonClass}
      >
        {FORGOT_PASSWORD_LABEL}
      </button>
    </div>
  );
}
