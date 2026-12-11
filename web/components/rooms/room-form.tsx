"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { createRoomAction, updateRoomAction } from "@/app/pengelola/(panel)/actions";
import { callAction } from "@/lib/action-client";
import {
  changedFields,
  createInput,
  EMPTY_ROOM_FORM,
  fieldMessages,
  isStoredFacilityProblem,
  newRequestId,
  OLD_FACILITIES_MESSAGE,
  type RoomFormValues,
} from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import { createRoomActionSchema, NO_CHANGE_MESSAGE, roomManagerUpdateSchema } from "@/lib/schemas/room";
import { FacilityFields } from "./facility-fields";
import { Notice } from "./notice";
import { NEW_ROOM_SOURCE_TEXT } from "./source-note";

// The room form (room-management R2, R3). The add-room form and the change
// form share their fields. Both check the input with the same schema as the
// action and the repository before sending (R2.4), show each message at its
// field, from the browser or from the server (R2.5, R3.4), and keep every
// value after a failure. Neither action redirects (project-foundation 9.11):
// the add-room form moves to the edit page itself (R2.8), and the change form
// refreshes the page it is on.

// [turunan] K13: the add-room form's own wording when the answer of a save
// did not arrive. The same request ID makes saving again safe.
export const CREATE_CONNECTION_LOST_MESSAGE =
  "Permintaan tidak sampai ke server atau jawabannya terputus, jadi belum pasti kamar ini tersimpan. " +
  "Periksa sambungan, lalu tekan Simpan kamar lagi. Kamar tidak akan tersimpan dua kali.";

const FIX_FIELDS_MESSAGE = "Ada isian yang perlu diperbaiki. Lihat pesan di setiap kolom.";

type Status = "idle" | "saving" | "saved" | "failed";

const inputClass = "mt-1 min-h-12 w-full min-w-0 rounded-xl border border-control-line bg-surface px-3.5 text-base text-ink disabled:bg-page disabled:text-ink-3";

// The add-room form. One request ID is made when the form opens and sent
// with every save from it, so saving again after a lost answer never makes a
// second room (R2.1, R2.9; project-foundation 6.22). Both sources are sent as
// "manager" (R2.12).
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
      setMessage(FIX_FIELDS_MESSAGE);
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
      <RoomFields values={values} errors={errors} disabled={busy} onChange={change} />
      <p className="text-sm text-ink-2">{NEW_ROOM_SOURCE_TEXT}</p>
      {message && <Notice tone={status === "failed" ? "error" : "success"}>{message}</Notice>}
      <SubmitButton saving={status === "saving"} disabled={busy} label="Simpan kamar" />
    </form>
  );
}

// The change form of the edit page (R3). The code is not a field (R3.1) and
// the sources cannot be sent (R3.7, K1). Only the fields that changed are
// sent; with none, the schema's message shows and nothing is sent (R3.3).
export function RoomEditForm({ code, initial }: { code: string; initial: RoomFormValues }) {
  const router = useRouter();
  // What the last save stored, so the next save sends only what changed
  // since then.
  const [baseline, setBaseline] = useState<RoomFormValues>(initial);
  const [values, setValues] = useState<RoomFormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  // [turunan] K15: set once the server says the stored facilities are in the
  // old shape; from then on both facility fields go with every save.
  const [sendFacilities, setSendFacilities] = useState(false);
  const saving = useRef(false);

  const change = (update: Partial<RoomFormValues>) => setValues((current) => ({ ...current, ...update }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    const patch = changedFields(baseline, values, { facilities: sendFacilities });
    if (Object.keys(patch).length === 0) {
      setErrors({});
      setStatus("failed");
      setMessage(NO_CHANGE_MESSAGE);
      return;
    }
    const checked = roomManagerUpdateSchema.safeParse(patch);
    if (!checked.success) {
      setErrors(fieldMessages(toFieldErrors(checked.error)));
      setStatus("failed");
      setMessage(FIX_FIELDS_MESSAGE);
      return;
    }
    saving.current = true;
    setStatus("saving");
    setMessage("");
    setErrors({});
    const result = await callAction(updateRoomAction, { code, patch });
    saving.current = false;
    if (result.ok) {
      setBaseline(values);
      setSendFacilities(false);
      setStatus("saved");
      setMessage("Perubahan tersimpan.");
      router.refresh();
      return;
    }
    setStatus("failed");
    const messages = fieldMessages(result.error.details);
    if (!("facilities" in patch) && isStoredFacilityProblem(result.error.details)) {
      messages.facilities = OLD_FACILITIES_MESSAGE;
      setSendFacilities(true);
    }
    setErrors(messages);
    setMessage(result.error.message);
  }

  const busy = status === "saving";
  return (
    <form onSubmit={submit} noValidate aria-busy={busy} aria-label="Data kamar" className="space-y-5">
      <RoomFields values={values} errors={errors} disabled={busy} onChange={change} />
      {message && <Notice tone={status === "failed" ? "error" : "success"}>{message}</Notice>}
      <SubmitButton saving={busy} disabled={busy} label="Simpan perubahan" />
    </form>
  );
}

type FieldsProps = {
  values: RoomFormValues;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (update: Partial<RoomFormValues>) => void;
};

// The fields both forms share (R2.2): no field for residents, and none for
// the sources.
function RoomFields({ values, errors, disabled, onChange }: FieldsProps) {
  return (
    <>
      <TextField
        label="Nama kamar (opsional)"
        name="name"
        value={values.name}
        error={errors.name}
        disabled={disabled}
        onChange={(name) => onChange({ name })}
      />
      <TextField
        label="Tipe kamar"
        hint="Tipe boleh sama untuk beberapa kamar."
        name="roomType"
        value={values.roomType}
        error={errors.roomType}
        disabled={disabled}
        onChange={(roomType) => onChange({ roomType })}
      />
      <TextField
        label="Harga per bulan (rupiah)"
        hint="Angka saja, boleh dengan titik ribuan. Boleh dikosongkan selama kamar masih draf."
        name="monthlyPrice"
        value={values.monthlyPrice}
        error={errors.monthlyPrice}
        disabled={disabled}
        inputMode="numeric"
        onChange={(monthlyPrice) => onChange({ monthlyPrice })}
      />

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-sm font-semibold text-ink">Ukuran kamar (meter, opsional)</legend>
        <p className="text-sm text-ink-2">
          Tampil di halaman kamar publik bila keduanya diisi, dan dipakai untuk perkiraan harga pasar.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Panjang (m)"
            name="roomLengthM"
            value={values.roomLengthM}
            error={errors.roomLengthM}
            disabled={disabled}
            inputMode="decimal"
            onChange={(roomLengthM) => onChange({ roomLengthM })}
          />
          <TextField
            label="Lebar (m)"
            name="roomWidthM"
            value={values.roomWidthM}
            error={errors.roomWidthM}
            disabled={disabled}
            inputMode="decimal"
            onChange={(roomWidthM) => onChange({ roomWidthM })}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-2" disabled={disabled}>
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
              className="flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-base accent-primary has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary"
            >
              <input
                type="radio"
                name="houseLocation"
                value={value}
                checked={values.houseLocation === value}
                onChange={() => onChange({ houseLocation: value })}
                className="size-5"
              />
              {label}
            </label>
          ))}
        </div>
        {errors.houseLocation && (
          <p data-field-error="houseLocation" className="text-sm text-error-ink">
            {errors.houseLocation}
          </p>
        )}
      </fieldset>

      <FacilityFields values={values} errors={errors} disabled={disabled} onChange={onChange} />
    </>
  );
}

function SubmitButton({ saving, disabled, label }: { saving: boolean; disabled: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong disabled:bg-ink-3"
    >
      {saving ? "Menyimpan…" : label}
    </button>
  );
}

type TextFieldProps = {
  label: string;
  hint?: string;
  name: string;
  value: string;
  error?: string;
  disabled: boolean;
  inputMode?: "numeric" | "decimal";
  autoCapitalize?: "characters";
  onChange: (value: string) => void;
};

function TextField({ label, hint, name, value, error, disabled, inputMode, autoCapitalize, onChange }: TextFieldProps) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-ink">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-ink-2">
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
        className={inputClass}
      />
      {error && (
        <p id={`${id}-error`} data-field-error={name} className="mt-1 text-sm text-error-ink">
          {error}
        </p>
      )}
    </div>
  );
}
