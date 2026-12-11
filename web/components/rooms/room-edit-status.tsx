"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { fieldHintClass, fieldLabelClass, secondaryButtonClass, textFieldClass } from "@/components/ui/form-styles";
import { callAction } from "@/lib/action-client";
import {
  AVAILABLE_FROM_FIELD_HINT,
  AVAILABLE_FROM_FIELD_LABEL,
  availableFromText,
  savedAvailableFromText,
} from "@/lib/available-from";
import type { RoomStatus } from "@/lib/schemas/room";
import { Notice } from "./notice";
import { RoomStatusSegment } from "./room-status-segment";
import { useRoomStatusSave } from "./use-room-status-save";

// The "Status kamar" card of the edit page (room-management R4; catalog-reach
// R2; panel-figma-v4 R13.2 to R13.4, R13.13, K15, Q4; [turunan PF25]; Figma
// 28:438).
// - The segment of the room list, saved on tap through the same hook, with
//   the layout's notice and "Urungkan". The chosen status sends nothing.
// - "Status masih benar" saves the stored status again, so its time is
//   renewed (R4.3), with the notice and no "Urungkan".
// - Only while the stored status is "Terisi": the date "Tersedia mulai"
//   between `minDate` and `maxDate` (computed on the server), saved with its
//   own outlined button "Simpan tanggal" (Q4). Its result shows in this card.
// Before hydration every control is disabled.

export const STATUS_STILL_RIGHT_LABEL = "Status masih benar";
export const SAVE_DATE_LABEL = "Simpan tanggal";
export const DATE_CLEARED_MESSAGE = "Tanggal tersedia dikosongkan.";
export const STATUS_SAME_NOTE =
  "Menyimpan status yang sama tetap memperbarui waktunya, sebagai tanda status sudah dipastikan ulang.";

type Props = {
  code: string;
  status: RoomStatus;
  statusTime: string | null;
  availableFrom: string | null;
  minDate: string;
  maxDate: string;
};

export function RoomEditStatus({ code, status, statusTime, availableFrom, minDate, maxDate }: Props) {
  const { value, pending, ready, select, confirm } = useRoomStatusSave(code, status, availableFrom);
  return (
    <div className="space-y-3">
      <RoomStatusSegment code={code} value={value} pending={pending} onSelect={ready ? (next) => void select(next) : undefined} />
      <p data-testid="status-time" className="text-[13px] leading-[18px] text-ink-2">
        {statusTime ? `Diperbarui ${statusTime}` : "Waktu pembaruan status belum ada."}
      </p>
      <p className={fieldHintClass}>{STATUS_SAME_NOTE}</p>
      <button
        type="button"
        disabled={!ready || pending}
        onClick={() => void confirm()}
        className={`${secondaryButtonClass} w-full`}
      >
        {STATUS_STILL_RIGHT_LABEL}
      </button>
      {status === "occupied" && (
        <AvailableFromForm code={code} availableFrom={availableFrom} minDate={minDate} maxDate={maxDate} />
      )}
    </div>
  );
}

const subscribeNothing = () => () => {};

function AvailableFromForm({
  code,
  availableFrom,
  minDate,
  maxDate,
}: {
  code: string;
  availableFrom: string | null;
  minDate: string;
  maxDate: string;
}) {
  const router = useRouter();
  const id = useId();
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const [date, setDate] = useState(availableFrom ?? "");
  // A date stored from elsewhere (an undo) shows in the field.
  const [stored, setStored] = useState(availableFrom);
  if (stored !== availableFrom) {
    setStored(availableFrom);
    setDate(availableFrom ?? "");
  }
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [message, setMessage] = useState("");
  const saving = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setState("saving");
    setMessage("");
    const sent = date || null;
    const result = await callAction(setRoomStatusAction, { code, status: "occupied", availableFrom: sent });
    saving.current = false;
    if (result.ok) {
      setState("saved");
      setMessage(sent ? `Tanggal tersimpan: ${savedAvailableFromText(sent)}.` : DATE_CLEARED_MESSAGE);
      router.refresh();
      return;
    }
    // The typed date stays, with what to fix.
    setState("failed");
    const fieldMessage = result.error.details?.find((item) => item.field === "availableFrom")?.message;
    setMessage(fieldMessage ?? result.error.message);
  }

  const busy = state === "saving";
  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Tanggal tersedia"
      aria-busy={busy}
      className="space-y-2 border-t border-card-line pt-3"
    >
      {availableFrom && (
        <p data-testid="stored-available-from" className="text-[13px] leading-[18px] font-medium text-ink">
          {availableFromText(availableFrom)}
        </p>
      )}
      <label htmlFor={`${id}-date`} className={fieldLabelClass}>
        {AVAILABLE_FROM_FIELD_LABEL}
      </label>
      <input
        id={`${id}-date`}
        type="date"
        name="availableFrom"
        data-testid="available-from-input"
        value={date}
        min={minDate}
        max={maxDate}
        disabled={busy}
        onChange={(event) => setDate(event.target.value)}
        aria-describedby={`${id}-hint`}
        className={textFieldClass}
      />
      <p id={`${id}-hint`} className={fieldHintClass}>
        {AVAILABLE_FROM_FIELD_HINT}
      </p>
      {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
      <button type="submit" disabled={!ready || busy} className={`${secondaryButtonClass} w-full`}>
        {busy ? "Menyimpan…" : SAVE_DATE_LABEL}
      </button>
    </form>
  );
}
