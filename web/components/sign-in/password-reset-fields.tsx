"use client";

import { useId, type FormEvent } from "react";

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
      <h2 className="text-lg font-semibold">Lupa kata sandi</h2>
      <p className="text-sm text-neutral-600">
        Tulis email akun pengelola. Bila email itu terdaftar, tautan untuk mengatur ulang kata sandi dikirim ke sana.
      </p>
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
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? errorId : undefined}
          className="mt-1 min-h-11 w-full rounded border border-neutral-400 px-3 text-base disabled:bg-neutral-100"
        />
        {fieldError ? (
          <p id={errorId} className="mt-1 text-sm text-red-700">
            {fieldError}
          </p>
        ) : null}
      </div>
      {success ? (
        <p role="status" className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900">
          {success}
        </p>
      ) : null}
      {failure ? (
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          {failure}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={disabled}
        className="min-h-11 w-full rounded bg-neutral-900 px-4 text-base font-medium text-white disabled:bg-neutral-400"
      >
        {busy ? RESET_BUSY_LABEL : RESET_BUTTON_LABEL}
      </button>
      <button
        type="button"
        onClick={onBack}
        disabled={!ready}
        className="min-h-11 w-full rounded border border-neutral-400 px-4 text-base disabled:text-neutral-400"
      >
        Kembali ke masuk
      </button>
    </form>
  );
}
