"use client";

import { useId, type FormEvent } from "react";
import {
  errorBoxClass,
  fieldErrorClass,
  fieldLabelClass,
  successBoxClass,
  textButtonClass,
  textFieldClass,
} from "@/components/ui/form-styles";
import { SIGN_IN_SUBMIT_CLASS } from "./sign-in-fields";

// The password reset form as shown (spec admin-auth R3, design A8). One
// email field on the sign-in page itself, opened with "Lupa kata sandi"; no
// route of its own. Like the sign-in form it holds no state and never talks
// to Firebase, and it stays disabled until the page has hydrated (A2).

export const RESET_BUTTON_LABEL = "Kirim tautan atur ulang";
export const RESET_BUSY_LABEL = "Mengirim…";

export function PasswordResetFields({
  ready,
  busy,
  email,
  onEmailChange,
  onSubmit,
  onBack,
  fieldError,
  success,
  failure,
}: {
  ready: boolean;
  busy: boolean;
  email: string;
  onEmailChange: (value: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  fieldError: string | null;
  success: string | null;
  failure: string | null;
}) {
  const id = useId();
  const emailId = `${id}-reset-email`;
  const errorId = `${id}-reset-email-error`;
  const disabled = !ready || busy;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
      <h2 className="text-lg font-bold">Lupa kata sandi</h2>
      <p className="text-sm text-ink-2">
        Tulis email akun pengelola. Bila email itu terdaftar, tautan untuk mengatur ulang kata sandi dikirim ke sana.
      </p>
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
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? errorId : undefined}
          className={`mt-1 ${textFieldClass}`}
        />
        {fieldError ? (
          <p id={errorId} className={fieldErrorClass}>
            {fieldError}
          </p>
        ) : null}
      </div>
      {success ? (
        <p role="status" className={successBoxClass}>
          {success}
        </p>
      ) : null}
      {failure ? (
        <p role="alert" className={errorBoxClass}>
          {failure}
        </p>
      ) : null}
      <button type="submit" disabled={disabled} className={SIGN_IN_SUBMIT_CLASS}>
        {busy ? RESET_BUSY_LABEL : RESET_BUTTON_LABEL}
      </button>
      {/* panel-figma-v4 design 6.6: "Kembali ke masuk" is a blue text link
          of 44 px, as "Lupa kata sandi?" is. */}
      <button type="button" onClick={onBack} disabled={!ready} className={textButtonClass}>
        Kembali ke masuk
      </button>
    </form>
  );
}
