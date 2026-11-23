"use client";

import { useId, useState } from "react";
import { fieldErrorClass, fieldLabelClass, textFieldClass } from "@/components/ui/form-styles";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";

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
      <label htmlFor={inputId} className={fieldLabelClass}>
        Kata sandi
      </label>
      {/* The eye button sits inside the field's box (design A14); the field
          keeps room for it on the right. */}
      <div className="relative mt-1">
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
          className={`${textFieldClass} pr-14`}
        />
        {/* An icon only, named by aria-label, which changes with its state
            (R2.14, A14); 44 x 44 px. */}
        <button
          type="button"
          onClick={() => setVisible((shown) => !shown)}
          disabled={disabled}
          aria-pressed={visible}
          aria-controls={inputId}
          aria-label={visible ? HIDE_PASSWORD_LABEL : SHOW_PASSWORD_LABEL}
          className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-ink-2 hover:text-ink disabled:text-ink-3"
        >
          {visible ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
        </button>
      </div>
      {error ? (
        <p id={errorId} className={fieldErrorClass}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
