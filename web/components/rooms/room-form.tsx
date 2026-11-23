"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createRoomAction } from "@/app/pengelola/(panel)/actions";
import { callAction } from "@/lib/action-client";
import { createInput, EMPTY_ROOM_FORM, fieldMessages, newRequestId, type RoomFormValues } from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import { createRoomActionSchema } from "@/lib/schemas/room";
import { FacilityFields } from "./facility-fields";
import { NEW_ROOM_SOURCE_TEXT } from "./source-note";

// The add-room form (room-management R2). It checks the input with the same
// schema as the action and the repository before sending (R2.4), shows each
// message at its field, from the browser or from the server (R2.5, R2.6),
// and keeps every value after a failure. One request ID is made when the
// form opens and sent with every save from it, so saving again after a lost
// answer never makes a second room (R2.1, R2.9; project-foundation 6.22).
// After a success the browser moves to the edit page (R2.8): the action
// itself never redirects (project-foundation 9.11).

// [turunan] K13: the add-room form's own wording when the answer of a save
// did not arrive. The same request ID makes saving again safe.
export const CREATE_CONNECTION_LOST_MESSAGE =
  "Permintaan tidak sampai ke server atau jawabannya terputus, jadi belum pasti kamar ini tersimpan. " +
  "Periksa sambungan, lalu tekan Simpan kamar lagi. Kamar tidak akan tersimpan dua kali.";

type Status = "idle" | "saving" | "saved" | "failed";

const input = "mt-1 min-h-11 w-full rounded border border-neutral-400 px-3 text-base disabled:bg-neutral-100";

export function RoomForm() {
  const router = useRouter();
  const [requestId] = useState(newRequestId);
  const [values, setValues] = useState<RoomFormValues>(EMPTY_ROOM_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  // A second press while a save runs sends nothing (R2.10).
  const saving = useRef(false);

  const change = (update: Partial<RoomFormValues>) => setValues((current) => ({ ...current, ...update }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const payload = createInput(values, requestId);
    const checked = createRoomActionSchema.safeParse(payload);
    if (!checked.success) {
      setErrors(fieldMessages(toFieldErrors(checked.error)));
      setStatus("failed");
      setMessage("Ada isian yang perlu diperbaiki. Lihat pesan di setiap kolom.");
      return;
    }
    saving.current = true;
    setStatus("saving");
    setMessage("");
    setErrors({});
    const result = await callAction(createRoomAction, payload, CREATE_CONNECTION_LOST_MESSAGE);
    if (result.ok) {
      setStatus("saved");
      setMessage(`Kamar ${result.data.code} tersimpan sebagai draf. Membuka halaman kamar…`);
      router.push(`/pengelola/kamar/${result.data.code}`);
      return;
    }
    saving.current = false;
    setStatus("failed");
    const messages = fieldMessages(result.error.details);
    if (result.error.code === "DUPLICATE_ROOM_CODE") messages.code = result.error.message;
    setErrors(messages);
    setMessage(result.error.message);
  }

  const busy = status === "saving" || status === "saved";
  return (
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-5">
      <TextField
        label="Kode kamar"
        hint="Huruf A-Z, angka, dan tanda hubung. Kode tidak bisa diubah setelah kamar dibuat."
        name="code"
        value={values.code}
        error={errors.code}
        disabled={busy}
        autoCapitalize="characters"
        onChange={(code) => change({ code })}
      />
      <TextField
        label="Nama kamar (opsional)"
        name="name"
        value={values.name}
        error={errors.name}
        disabled={busy}
        onChange={(name) => change({ name })}
      />
      <TextField
        label="Tipe kamar"
        hint="Tipe boleh sama untuk beberapa kamar."
        name="roomType"
        value={values.roomType}
        error={errors.roomType}
        disabled={busy}
        onChange={(roomType) => change({ roomType })}
      />
      <TextField
        label="Harga per bulan (rupiah)"
        hint="Angka saja, boleh dengan titik ribuan. Boleh dikosongkan selama kamar masih draf."
        name="monthlyPrice"
        value={values.monthlyPrice}
        error={errors.monthlyPrice}
        disabled={busy}
        inputMode="numeric"
        onChange={(monthlyPrice) => change({ monthlyPrice })}
      />

      <fieldset className="space-y-2" disabled={busy}>
        <legend className="text-base font-semibold">Letak kamar</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["front", "Rumah depan"],
              ["back", "Rumah belakang"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-11 items-center gap-3 rounded border border-neutral-300 px-3 text-base has-[:checked]:border-neutral-900"
            >
              <input
                type="radio"
                name="houseLocation"
                value={value}
                checked={values.houseLocation === value}
                onChange={() => change({ houseLocation: value })}
                className="size-5"
              />
              {label}
            </label>
          ))}
        </div>
        {errors.houseLocation && (
          <p data-field-error="houseLocation" className="text-sm text-red-700">
            {errors.houseLocation}
          </p>
        )}
      </fieldset>

      <FacilityFields values={values} errors={errors} disabled={busy} onChange={change} />

      <p className="text-sm text-neutral-700">{NEW_ROOM_SOURCE_TEXT}</p>

      {message && (
        <Notice tone={status === "failed" ? "error" : "success"}>{message}</Notice>
      )}

      <button
        type="submit"
        disabled={busy}
        className="min-h-11 w-full rounded bg-neutral-900 px-4 text-base font-medium text-white disabled:bg-neutral-400"
      >
        {status === "saving" ? "Menyimpan…" : "Simpan kamar"}
      </button>
    </form>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
      {children}
    </p>
  ) : (
    <p role="status" className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900">
      {children}
    </p>
  );
}

type TextFieldProps = {
  label: string;
  hint?: string;
  name: string;
  value: string;
  error?: string;
  disabled: boolean;
  inputMode?: "numeric";
  autoCapitalize?: "characters";
  onChange: (value: string) => void;
};

function TextField({ label, hint, name, value, error, disabled, inputMode, autoCapitalize, onChange }: TextFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-neutral-600">
          {hint}
        </p>
      )}
      <input
        id={id}
        name={name}
        type="text"
        value={value}
        disabled={disabled}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        autoComplete="off"
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={input}
      />
      {error && (
        <p id={`${id}-error`} data-field-error={name} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
