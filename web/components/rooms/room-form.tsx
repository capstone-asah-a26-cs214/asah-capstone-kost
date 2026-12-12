"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createRoomAction, updateRoomAction } from "@/app/pengelola/(panel)/actions";
import { BanknoteIcon, LockIcon } from "@/components/ui/icons";
import { chipClass } from "@/components/ui/chip-class";
import { RoomCode, TextWithRoomCode } from "@/components/ui/room-code";
import {
  fieldErrorClass,
  fieldHintClass,
  fieldLabelClass,
  primaryButtonClass,
  textFieldClass,
} from "@/components/ui/form-styles";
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
import { EditCard, editHeadingId } from "./edit-card";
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
//
// panel-figma-v4 R12 ([turunan PF24]; Figma 82:496, 86:1160): white cards
// "Data kamar", "Fasilitas kamar", and "Sumber data", two columns from
// 1024 px, the house and the cooling as chips over native radios, a banknote
// icon at the price (K14), and the save button in a bar that sticks to the
// bottom of the screen inside the same <form>.

// [turunan] K13: the add-room form's own wording when the answer of a save
// did not arrive. The same request ID makes saving again safe.
export const CREATE_CONNECTION_LOST_MESSAGE =
  "Permintaan tidak sampai ke server atau jawabannya terputus, jadi belum pasti kamar ini tersimpan. " +
  "Periksa sambungan, lalu tekan Simpan kamar lagi. Kamar tidak akan tersimpan dua kali.";

export const NEW_ROOM_BAR_NOTE = "Kamar baru tersimpan sebagai draf. Foto ditambahkan sesudah kamar tersimpan.";

const FIX_FIELDS_MESSAGE = "Ada isian yang perlu diperbaiki. Lihat pesan di setiap kolom.";

type Status = "idle" | "saving" | "saved" | "failed";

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
  const facilitiesHeading = useId();

  const change = (update: Partial<RoomFormValues>) => setValues((current) => ({ ...current, ...update }));
  // As the schema stores it, so the messages that name it keep it on one line
  // (panel-figma-v4 R16.6).
  const typedCode = values.code.trim().toUpperCase();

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
    <form onSubmit={submit} noValidate aria-busy={busy} className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <FormCard title="Data kamar" section="data">
          <TextField
            label="Kode kamar"
            hint="Huruf A-Z, angka, dan tanda hubung. Kode tidak bisa diubah setelah kamar dibuat."
            name="code"
            value={values.code}
            error={errors.code && <TextWithRoomCode text={errors.code} code={typedCode} />}
            disabled={busy}
            autoCapitalize="characters"
            onChange={(code) => change({ code })}
          />
          <RoomDataFields values={values} errors={errors} disabled={busy} onChange={change} />
        </FormCard>
        <div className="space-y-4">
          <FormCard title="Fasilitas kamar" section="facilities" headingId={facilitiesHeading}>
            <FacilityFields
              labelledBy={facilitiesHeading}
              values={values}
              errors={errors}
              disabled={busy}
              onChange={change}
            />
          </FormCard>
          <FormCard title="Sumber data" section="source">
            <p className="text-[14px] leading-5 text-ink-2">{NEW_ROOM_SOURCE_TEXT}</p>
          </FormCard>
        </div>
      </div>
      <SaveBar
        message={message && <TextWithRoomCode text={message} code={typedCode} />}
        tone={status === "failed" ? "error" : "success"}
        note={NEW_ROOM_BAR_NOTE}
        button={<SubmitButton saving={status === "saving"} disabled={busy} label="Simpan kamar" />}
      />
    </form>
  );
}

// The change form of the edit page (R3). The code is not a field (R3.1) and
// the sources cannot be sent (R3.7, K1). Only the fields that changed are
// sent; with none, the schema's message shows and nothing is sent (R3.3).
//
// panel-figma-v4 R13.5, R13.9, R13.10 ([turunan PF25]): the cards "Data
// kamar" and "Fasilitas kamar" with the sticky bar, "Simpan perubahan" for
// these two only, and the time of the last save (`savedTime`, from the
// server). The values live in this component's state, with no key, so a
// refresh after a status, verification, activity, or photo change keeps what
// was typed and not saved yet.
export function RoomEditForm({
  code,
  initial,
  savedTime,
}: {
  code: string;
  initial: RoomFormValues;
  savedTime: string | null;
}) {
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
    <form onSubmit={submit} noValidate aria-busy={busy} aria-label="Data kamar" className="space-y-4">
      <EditCard section="data" title="Data kamar">
        <LockedCode code={code} />
        <RoomDataFields values={values} errors={errors} disabled={busy} onChange={change} />
      </EditCard>
      <EditCard section="facilities" title="Fasilitas kamar">
        <FacilityFields
          labelledBy={editHeadingId("facilities")}
          values={values}
          errors={errors}
          disabled={busy}
          onChange={change}
        />
      </EditCard>
      <SaveBar
        message={message}
        tone={status === "failed" ? "error" : "success"}
        note={
          savedTime ? (
            <span data-testid="saved-time">Terakhir disimpan {savedTime}</span>
          ) : (
            "Belum ada waktu simpan."
          )
        }
        button={<SubmitButton saving={busy} disabled={busy} label="Simpan perubahan" />}
      />
    </form>
  );
}

// panel-figma-v4 R13.9 ([turunan PF25]; Figma 28:438): the code as a locked
// box, never a field and never a <label>, so it is not taken for something to
// fill in (room-management R3.1).
export const CODE_LOCKED_NOTE = "Kode tidak bisa diubah setelah kamar dibuat.";

function LockedCode({ code }: { code: string }) {
  return (
    <div className="space-y-1.5">
      <p className={fieldLabelClass}>Kode kamar</p>
      <p className="flex min-h-12 items-center gap-2 rounded-xl border border-card-line bg-primary-soft px-3.5 text-base font-semibold text-ink">
        <LockIcon className="h-5 w-5 shrink-0 text-primary-strong" />
        <span data-testid="room-code">
          <RoomCode code={code} longClass="max-sm:text-[14px]" />
        </span>
      </p>
      <p className={fieldHintClass}>{CODE_LOCKED_NOTE}</p>
    </div>
  );
}

// A white card of the room form with its heading (Figma 82:496). The card is
// not named by its heading: "Sumber data" would then be a labelled element,
// and the form has no field for the sources (room-management R2.12, K1).
export function FormCard({
  title,
  section,
  headingId,
  children,
}: {
  title: string;
  section: string;
  headingId?: string;
  children: ReactNode;
}) {
  const ownId = useId();
  const id = headingId ?? ownId;
  return (
    <section data-form-card={section} className="space-y-4 rounded-2xl border border-card-line bg-surface p-4 lg:p-5">
      <h2 id={id} className="text-[16px] leading-6 font-semibold text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

// The bar at the bottom of the room form ([turunan PF24]): it sticks to the
// bottom of the screen while the form is in view, and holds the form's
// message, its one filled button, and a note. globals.css keeps a focused
// field clear of it (scroll-padding-bottom).
export function SaveBar({
  message,
  tone,
  note,
  button,
}: {
  message: ReactNode;
  tone: "error" | "success";
  note: ReactNode;
  button: ReactNode;
}) {
  return (
    <div
      data-panel-save-bar=""
      className="sticky bottom-0 z-20 -mx-5 space-y-2 border-t border-card-line bg-surface px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] shadow-[0_-6px_16px_rgb(38_69_153/0.08)] lg:mx-0 lg:rounded-2xl lg:border lg:px-4 lg:pb-3"
    >
      {message && <Notice tone={tone}>{message}</Notice>}
      <div className="flex flex-col gap-2 lg:items-end">
        {button}
        <p className="text-center text-[12px] leading-4 text-ink-3 lg:text-right">{note}</p>
      </div>
    </div>
  );
}

type FieldsProps = {
  values: RoomFormValues;
  errors: Record<string, string>;
  disabled: boolean;
  onChange: (update: Partial<RoomFormValues>) => void;
};

const HOUSE_OPTIONS = [
  ["front", "Rumah depan"],
  ["back", "Rumah belakang"],
] as const;

const COOLING_OPTIONS = [
  ["yes", "Ada AC"],
  ["no", "Tanpa AC"],
] as const;

// The data fields both forms share (R2.2): no field for residents, and none
// for the sources. The AC choice is "Pendingin" here (Figma), bound to `hasAc`,
// which has no default value (room-management 6.12).
function RoomDataFields({ values, errors, disabled, onChange }: FieldsProps) {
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
        icon={<BanknoteIcon className="h-5 w-5" />}
        onChange={(monthlyPrice) => onChange({ monthlyPrice })}
      />

      <fieldset className="space-y-2" disabled={disabled}>
        <legend className={fieldLabelClass}>Ukuran kamar (meter, opsional)</legend>
        <p className={fieldHintClass}>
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

      <ChoiceChips
        legend="Letak kamar"
        name="houseLocation"
        options={HOUSE_OPTIONS}
        value={values.houseLocation}
        error={errors.houseLocation}
        disabled={disabled}
        onChange={(houseLocation) => onChange({ houseLocation })}
      />
      <ChoiceChips
        legend="Pendingin"
        name="hasAc"
        options={COOLING_OPTIONS}
        value={values.hasAc}
        error={errors.hasAc}
        disabled={disabled}
        onChange={(hasAc) => onChange({ hasAc })}
      />
    </>
  );
}

// panel-figma-v4 R12.2 ([turunan PF24]): native radios that look like chips.
// The radio is the chip's whole area (appearance none, absolute, inset 0), so
// it takes the tap and the root focus ring, and the label's text stays
// visible. The chosen chip is "Lembut" (chipClass, Q1). At least 44 px.
function ChoiceChips<T extends string>({
  legend,
  name,
  options,
  value,
  error,
  disabled,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly (readonly [T, string])[];
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className={fieldLabelClass}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, label]) => (
          <label key={option} data-choice-chip={name} className={`relative ${chipClass({ active: value === option })}`}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full disabled:cursor-not-allowed"
            />
            {label}
          </label>
        ))}
      </div>
      {error && (
        <p data-field-error={name} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

function SubmitButton({ saving, disabled, label }: { saving: boolean; disabled: boolean; label: string }) {
  return (
    <button type="submit" disabled={disabled} className={`${primaryButtonClass} lg:w-[260px]`}>
      {saving ? "Menyimpan…" : label}
    </button>
  );
}

type TextFieldProps = {
  label: string;
  hint?: string;
  name: string;
  value: string;
  error?: ReactNode;
  disabled: boolean;
  inputMode?: "numeric" | "decimal";
  autoCapitalize?: "characters";
  // A decorative icon at the left of the field (the banknote at the price, K14).
  icon?: ReactNode;
  onChange: (value: string) => void;
};

function TextField({ label, hint, name, value, error, disabled, inputMode, autoCapitalize, icon, onChange }: TextFieldProps) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={fieldLabelClass}>
        {label}
      </label>
      <div className="relative">
        {icon && (
          <span
            data-field-icon={name}
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-2"
          >
            {icon}
          </span>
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
          className={icon ? `${textFieldClass} pl-11` : textFieldClass}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className={fieldHintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} data-field-error={name} className={fieldErrorClass}>
          {error}
        </p>
      )}
    </div>
  );
}
