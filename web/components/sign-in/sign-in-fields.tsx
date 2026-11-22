"use client";

import { useId, type FormEvent } from "react";
import { PasswordField } from "./password-field";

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
        <label htmlFor={emailId} className="block text-sm font-medium">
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
          className="mt-1 min-h-11 w-full rounded border border-neutral-400 px-3 text-base disabled:bg-neutral-100"
        />
        {fieldErrors.email ? (
          <p id={emailErrorId} className="mt-1 text-sm text-red-700">
            {fieldErrors.email}
          </p>
        ) : null}
      </div>
      <PasswordField value={password} onChange={onPasswordChange} disabled={disabled} error={fieldErrors.password ?? null} />
      {message ? (
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={disabled}
        className="min-h-11 w-full rounded bg-neutral-900 px-4 text-base font-medium text-white disabled:bg-neutral-400"
      >
        {busy ? SIGN_IN_BUSY_LABEL : SIGN_IN_BUTTON_LABEL}
      </button>
    </form>
  );
}
