"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { deactivateRoomAction, reactivateRoomAction } from "@/app/pengelola/(panel)/actions";
import { outlineToneClass } from "@/components/ui/form-styles";
import { RoomCode } from "@/components/ui/room-code";
import { callAction } from "@/lib/action-client";
import { Notice } from "./notice";

// Active or not (room-management R6.1 to R6.6). Taking a room out asks for a
// confirmation first; the document stays (R6.1, R6.2). Making it active
// again resets its status to "Belum terkonfirmasi" with a new time, and keeps
// its verification (R6.4, R6.6); the page says so before the press. There is
// no action that deletes a room or changes its code (R6.8).
//
// panel-figma-v4 R13.8 ([turunan PF25]): every button here is outlined
// ("Ya, nonaktifkan" with the red edge), so "Simpan perubahan" stays the edit
// page's one filled button.

type Props = { code: string; isActive: boolean };

export function ActivityControl({ code, isActive }: Props) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [message, setMessage] = useState("");
  const saving = useRef(false);

  async function run(action: typeof deactivateRoomAction, done: string) {
    dialog.current?.close();
    if (saving.current) return;
    saving.current = true;
    setState("saving");
    setMessage("");
    const result = await callAction(action, { code });
    saving.current = false;
    if (result.ok) {
      setState("saved");
      setMessage(done);
      router.refresh();
      return;
    }
    setState("failed");
    setMessage(result.error.message);
  }

  const busy = state === "saving";
  const button = "min-h-11 w-full rounded-xl px-4 text-base font-semibold";
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Keaktifan: <span data-testid="activity" className="font-medium">{isActive ? "Aktif" : "Tidak aktif"}</span>
      </p>
      {isActive ? (
        <>
          <p className="text-sm text-ink-2">
            Kamar yang dinonaktifkan hilang dari katalog. Datanya dan fotonya tetap tersimpan.
          </p>
          {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
          <button
            type="button"
            disabled={busy}
            onClick={() => dialog.current?.showModal()}
            className={`${button} border border-error-ink bg-surface text-error-ink disabled:opacity-50`}
          >
            {busy ? "Menyimpan…" : "Nonaktifkan"}
          </button>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-2">
            Bila diaktifkan kembali, status kamar menjadi Belum terkonfirmasi dengan waktu baru. Status verifikasinya
            tetap.
          </p>
          {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
          <button
            type="button"
            disabled={busy}
            onClick={() => run(reactivateRoomAction, "Kamar aktif lagi dengan status Belum terkonfirmasi.")}
            className={`${button} ${outlineToneClass}`}
          >
            {busy ? "Menyimpan…" : "Aktifkan kembali"}
          </button>
        </>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="deactivate-title"
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-surface p-5 text-ink backdrop:bg-black/40"
      >
        <h3 id="deactivate-title" className="text-base font-semibold">
          Nonaktifkan kamar <RoomCode code={code} />?
        </h3>
        <p className="mt-2 text-sm text-ink-2">
          Kamar ini hilang dari katalog. Datanya dan fotonya tetap tersimpan, dan kamar bisa diaktifkan kembali.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className={`min-h-11 rounded-xl px-3 text-base font-semibold ${outlineToneClass}`}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => run(deactivateRoomAction, "Kamar dinonaktifkan dan tidak tampil di katalog.")}
            className="min-h-11 rounded-xl border-[1.5px] border-error-ink bg-surface px-3 text-base font-semibold text-error-ink"
          >
            Ya, nonaktifkan
          </button>
        </div>
      </dialog>
    </div>
  );
}
