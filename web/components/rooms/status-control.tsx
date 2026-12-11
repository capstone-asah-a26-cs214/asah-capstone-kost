"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { callAction } from "@/lib/action-client";
import {
  AVAILABLE_FROM_FIELD_HINT,
  AVAILABLE_FROM_FIELD_LABEL,
  availableFromText,
  savedAvailableFromText,
} from "@/lib/available-from";
import { ROOM_STATUS_LABELS } from "@/lib/room-format";
import { ROOM_STATUSES, type RoomStatus } from "@/lib/schemas/room";
import { Notice } from "./notice";
import { StatusPill } from "@/components/ui/status-pill";

// The status of a room on its edit page (room-management R4.1 to R4.6): the
// stored status with its time, and the three choices. Saving the same
// status again is allowed and renews the time (R4.3, T34). The status source
// rule is the repository's (R4.7, R4.8). After a failure the stored status
// still shows, and the choice goes back to it (R4.6).
//
// catalog-reach R2.2: with "Terisi" chosen, an optional date "Tersedia
// mulai" between `minDate` (today, WIB) and `maxDate` (six months ahead),
// both computed on the server. It is saved together with the status; any
// other status saves no date (R2.4).

type Props = {
  code: string;
  status: RoomStatus;
  statusTime: string | null;
  availableFrom: string | null;
  minDate: string;
  maxDate: string;
};

export function StatusControl({ code, status, statusTime, availableFrom, minDate, maxDate }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<RoomStatus>(status);
  const [date, setDate] = useState<string>(availableFrom ?? "");
  // When the stored status changes from elsewhere on the page (making the
  // room active again), the choice follows it.
  const [shown, setShown] = useState<{ status: RoomStatus; availableFrom: string | null }>({ status, availableFrom });
  if (shown.status !== status || shown.availableFrom !== availableFrom) {
    setShown({ status, availableFrom });
    setSelected(status);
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
    const sentDate = selected === "occupied" && date ? date : null;
    const result = await callAction(setRoomStatusAction, { code, status: selected, availableFrom: sentDate });
    saving.current = false;
    if (result.ok) {
      setState("saved");
      setMessage(
        sentDate
          ? `Status tersimpan: ${ROOM_STATUS_LABELS[selected]}, ${savedAvailableFromText(sentDate)}.`
          : `Status tersimpan: ${ROOM_STATUS_LABELS[selected]}.`,
      );
      router.refresh();
      return;
    }
    setSelected(status);
    setDate(availableFrom ?? "");
    setState("failed");
    const fieldMessage = result.error.details?.find((item) => item.field === "availableFrom")?.message;
    setMessage(fieldMessage ?? result.error.message);
  }

  const busy = state === "saving";
  return (
    <form onSubmit={submit} aria-label="Status kamar" aria-busy={busy} className="space-y-3">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        Status sekarang: <span data-testid="current-status"><StatusPill status={status} /></span>
      </p>
      <p data-testid="status-time" className="text-sm text-ink-2">
        {statusTime ? `Diperbarui ${statusTime}` : "Waktu pembaruan status belum ada."}
      </p>
      {status === "occupied" && availableFrom && (
        <p data-testid="stored-available-from" className="text-sm text-ink-2">
          {availableFromText(availableFrom)}
        </p>
      )}
      <fieldset disabled={busy} className="space-y-2">
        <legend className="text-sm font-medium">Ubah status</legend>
        {ROOM_STATUSES.map((value) => (
          <label
            key={value}
            className="flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-base accent-primary has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary"
          >
            <input
              type="radio"
              name="status"
              value={value}
              checked={selected === value}
              onChange={() => setSelected(value)}
              className="size-5"
            />
            {ROOM_STATUS_LABELS[value]}
          </label>
        ))}
        {selected === "occupied" && (
          <div className="space-y-1 pt-1">
            <label htmlFor={`available-from-${code}`} className="block text-sm font-medium">
              {AVAILABLE_FROM_FIELD_LABEL}
            </label>
            <input
              id={`available-from-${code}`}
              type="date"
              name="availableFrom"
              data-testid="available-from-input"
              value={date}
              min={minDate}
              max={maxDate}
              onChange={(event) => setDate(event.target.value)}
              aria-describedby={`available-from-hint-${code}`}
              className="block h-12 w-full rounded-xl border border-control-line bg-surface px-3 text-base text-ink"
            />
            <p id={`available-from-hint-${code}`} className="text-[13px] text-ink-2">
              {AVAILABLE_FROM_FIELD_HINT}
            </p>
          </div>
        )}
      </fieldset>
      <p className="text-sm text-ink-2">
        Menyimpan status yang sama tetap memperbarui waktunya, sebagai tanda status sudah dipastikan ulang.
      </p>
      {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
      <button
        type="submit"
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong disabled:bg-ink-3"
      >
        {busy ? "Menyimpan…" : "Simpan status"}
      </button>
    </form>
  );
}
