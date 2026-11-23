"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { callAction } from "@/lib/action-client";
import { ROOM_STATUS_LABELS } from "@/lib/room-format";
import { ROOM_STATUSES, type RoomStatus } from "@/lib/schemas/room";
import { Notice } from "./notice";
import { StatusPill } from "@/components/ui/status-pill";

// The status of a room on its edit page (room-management R4.1 to R4.6): the
// stored status with its time, and the three choices. Saving the same
// status again is allowed and renews the time (R4.3, T34). The status source
// rule is the repository's (R4.7, R4.8). After a failure the stored status
// still shows, and the choice goes back to it (R4.6).

type Props = { code: string; status: RoomStatus; statusTime: string | null };

export function StatusControl({ code, status, statusTime }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<RoomStatus>(status);
  // When the stored status changes from elsewhere on the page (making the
  // room active again), the choice follows it.
  const [shown, setShown] = useState<RoomStatus>(status);
  if (shown !== status) {
    setShown(status);
    setSelected(status);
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
    const result = await callAction(setRoomStatusAction, { code, status: selected });
    saving.current = false;
    if (result.ok) {
      setState("saved");
      setMessage(`Status tersimpan: ${ROOM_STATUS_LABELS[selected]}.`);
      router.refresh();
      return;
    }
    setSelected(status);
    setState("failed");
    setMessage(result.error.message);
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
      <fieldset disabled={busy} className="space-y-2">
        <legend className="text-sm font-medium">Ubah status</legend>
        {ROOM_STATUSES.map((value) => (
          <label
            key={value}
            className="flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-surface px-3 text-base accent-accent has-[:checked]:border-accent has-[:checked]:ring-1 has-[:checked]:ring-accent"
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
      </fieldset>
      <p className="text-sm text-ink-2">
        Menyimpan status yang sama tetap memperbarui waktunya, sebagai tanda status sudah dipastikan ulang.
      </p>
      {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
      <button
        type="submit"
        disabled={busy}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-bold text-surface hover:bg-accent-hover disabled:bg-ink-3"
      >
        {busy ? "Menyimpan…" : "Simpan status"}
      </button>
    </form>
  );
}
