"use client";

import { useId, useState } from "react";

// The password field of the sign-in form with its "Tampilkan kata sandi"
// button (spec admin-auth R2.12, R2.14). The button is type="button", so it
// never sends the form; aria-pressed and the label tell its state. Its touch
// target is at least 44 px high on a 360 px screen.

export const SHOW_PASSWORD_LABEL = "Tampilkan kata sandi";
export const HIDE_PASSWORD_LABEL = "Sembunyikan kata sandi";

export function PasswordField({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error: string | null;
}) {
  const id = useId();
  const inputId = `${id}-password`;
  const errorId = `${id}-password-error`;
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium">
        Kata sandi
      </label>
      <div className="mt-1 flex gap-2">
        <input
          id={inputId}
          name="password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="min-h-11 min-w-0 flex-1 rounded border border-neutral-400 px-3 text-base disabled:bg-neutral-100"
        />
        <button
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          disabled={disabled}
          aria-pressed={visible}
          aria-controls={inputId}
          className="min-h-11 shrink-0 rounded border border-neutral-400 px-3 text-sm disabled:text-neutral-400"
        >
          {visible ? HIDE_PASSWORD_LABEL : SHOW_PASSWORD_LABEL}
        </button>
      </div>
      {error ? (
        <p id={errorId} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
