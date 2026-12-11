"use client";

import { useId, type FormEvent } from "react";
import { buttonClass } from "@/components/ui/button-class";
import { errorBoxClass, fieldErrorClass, fieldLabelClass, textFieldClass } from "@/components/ui/form-styles";
import { PasswordField } from "./password-field";

// panel-figma-v4 R6.1 (design 6.6): "Masuk" and "Kirim tautan atur ulang"
// are the one filled button of their form, Biru Besar (48 px), as wide as
// the card. Grey while disabled, as before.
export const SIGN_IN_SUBMIT_CLASS = `${buttonClass({ variant: "primary", size: "lg" })} w-full disabled:bg-ink-3`;

// The sign-in form as shown (spec admin-auth R2.2, R2.4, R2.12, R2.13). It
// holds no state of its own and never talks to Firebase: login-form.tsx owns
// the state and the calls.
//
// Until the page has hydrated every control is disabled, and the <form> has
// no action or method, so a browser without JavaScript cannot send the email
// or the password anywhere, not even as a GET query to kost-web (R1.8, A2).

export const SIGN_IN_BUTTON_LABEL = "Masuk";
export const SIGN_IN_BUSY_LABEL = "Memproses…";

export type SignInFieldErrors = { email?: string; password?: string };

export function SignInFields({
  ready,
  busy,
  email,
  password,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  fieldErrors,
  message,
}: {
  ready: boolean;
  busy: boolean;
  email: string;
  password: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  fieldErrors: SignInFieldErrors;
  message: string | null;
}) {
  const id = useId();
  const emailId = `${id}-email`;
  const emailErrorId = `${id}-email-error`;
  const disabled = !ready || busy;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
      <div>
        <label htmlFor={emailId} className={fieldLabelClass}>
          Email
        </label>
        <input
          id={emailId}
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          disabled={disabled}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? emailErrorId : undefined}
          className={`mt-1 ${textFieldClass}`}
        />
        {fieldErrors.email ? (
          <p id={emailErrorId} className={fieldErrorClass}>
            {fieldErrors.email}
          </p>
        ) : null}
      </div>
      <PasswordField value={password} onChange={onPasswordChange} disabled={disabled} error={fieldErrors.password ?? null} />
      {message ? (
        <p role="alert" className={errorBoxClass}>
          {message}
        </p>
      ) : null}
      <button type="submit" disabled={disabled} className={SIGN_IN_SUBMIT_CLASS}>
        {busy ? SIGN_IN_BUSY_LABEL : SIGN_IN_BUTTON_LABEL}
      </button>
    </form>
  );
}
