"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { deletePhotoAction, reorderPhotosAction, setPhotoAltTextAction } from "@/app/pengelola/(panel)/actions";
import { callAction, type ClientActionResult } from "@/lib/action-client";
import { photoAltText } from "@/lib/room-format";
import { PHOTO_ALT_TEXT_MAX_LENGTH } from "@/lib/schemas/photo";
import { Notice } from "./notice";
import type { ManagedPhoto } from "./photo-manager";

// The photo list of a room's edit page (room-management R8): up and down
// buttons a finger can press at 360 px (R8.5), delete with a confirmation
// (R8.1), and the alternative text of each photo (R8.7). The first photo is
// the cover and the link preview image (R8.6). After a success the page
// reads the room again; after a failure the list stays as stored (R8.9), and
// a stale order offers to reload the list (R8.4).

type State = { kind: "idle" } | { kind: "working" } | { kind: "saved"; text: string } | { kind: "failed"; text: string; reload: boolean };

export function PhotoList({ code, photos }: { code: string; photos: ManagedPhoto[] }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [deleting, setDeleting] = useState<ManagedPhoto | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);

  async function run(call: () => Promise<ClientActionResult<unknown>>, done: string) {
    if (busy.current) return;
    busy.current = true;
    setState({ kind: "working" });
    const result = await call();
    busy.current = false;
    if (result.ok) {
      setState({ kind: "saved", text: done });
      router.refresh();
      return;
    }
    const reload = result.error.code === "VALIDATION_ERROR" || result.error.code === "NOT_FOUND" || result.error.code === "CONNECTION_LOST";
    const fields = (result.error.details ?? []).map((detail) => detail.message);
    setState({ kind: "failed", text: [...new Set([...fields, result.error.message])].join(" "), reload });
  }

  function move(index: number, step: -1 | 1) {
    const order = photos.map((photo) => photo.id);
    [order[index], order[index + step]] = [order[index + step], order[index]];
    void run(() => callAction(reorderPhotosAction, { code, photoIds: order }), "Urutan foto tersimpan.");
  }

  function askDelete(photo: ManagedPhoto) {
    setDeleting(photo);
    dialog.current?.showModal();
  }

  function confirmDelete() {
    dialog.current?.close();
    if (!deleting) return;
    const photoId = deleting.id;
    setDeleting(null);
    void run(() => callAction(deletePhotoAction, { code, photoId }), "Foto dihapus.");
  }

  function saveAltText(event: FormEvent<HTMLFormElement>, photo: ManagedPhoto) {
    event.preventDefault();
    const altText = String(new FormData(event.currentTarget).get("altText") ?? "");
    void run(() => callAction(setPhotoAltTextAction, { code, photoId: photo.id, altText }), "Teks alternatif tersimpan.");
  }

  const working = state.kind === "working";
  const deletingIndex = deleting ? photos.findIndex((photo) => photo.id === deleting.id) : -1;
  return (
    <div className="space-y-3">
      {state.kind === "saved" && <Notice tone="success">{state.text}</Notice>}
      {state.kind === "failed" && (
        <div className="space-y-2">
          <Notice tone="error">{state.text}</Notice>
          {state.reload && (
            <button
              type="button"
              onClick={() => {
                setState({ kind: "idle" });
                router.refresh();
              }}
              className="min-h-11 w-full rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink hover:border-ink"
            >
              Muat ulang daftar foto
            </button>
          )}
        </div>
      )}

      <ol aria-label="Daftar foto" aria-busy={working} className="space-y-4">
        {photos.map((photo, index) => {
          const number = index + 1;
          return (
            <li key={photo.id} data-testid="photo" data-photo-id={photo.id} className="space-y-2 rounded-2xl border border-card-line bg-surface p-4">
              <div className="flex gap-3">
                <Image
                  src={`/foto/${code}/${photo.id}/thumb.webp`}
                  alt={photoAltText(code, photo.altText)}
                  width={96}
                  height={72}
                  unoptimized
                  className="h-18 w-24 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    Foto {number}
                    {index === 0 ? " (sampul)" : ""}
                  </p>
                  <p className="break-words text-ink-2">{photo.altText ?? "Tanpa teks alternatif"}</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  aria-label={`Naikkan foto ${number}`}
                  disabled={working || index === 0}
                  onClick={() => move(index, -1)}
                  className="min-h-11 rounded-xl border border-control-line bg-surface text-base text-ink disabled:opacity-40"
                >
                  Naik
                </button>
                <button
                  type="button"
                  aria-label={`Turunkan foto ${number}`}
                  disabled={working || index === photos.length - 1}
                  onClick={() => move(index, 1)}
                  className="min-h-11 rounded-xl border border-control-line bg-surface text-base text-ink disabled:opacity-40"
                >
                  Turun
                </button>
                <button
                  type="button"
                  aria-label={`Hapus foto ${number}`}
                  disabled={working}
                  onClick={() => askDelete(photo)}
                  className="min-h-11 rounded-xl border border-error-ink bg-surface text-base text-error-ink disabled:opacity-40"
                >
                  Hapus
                </button>
              </div>
              <form
                key={`${photo.id}:${photo.altText ?? ""}`}
                onSubmit={(event) => saveAltText(event, photo)}
                aria-label={`Teks alternatif foto ${number}`}
                className="space-y-2"
              >
                <label className="block text-sm font-semibold text-ink">
                  Teks alternatif foto {number}
                  <input
                    name="altText"
                    type="text"
                    defaultValue={photo.altText ?? ""}
                    maxLength={PHOTO_ALT_TEXT_MAX_LENGTH}
                    placeholder={photoAltText(code, null)}
                    autoComplete="off"
                    className="mt-1 min-h-12 w-full min-w-0 rounded-xl border border-control-line bg-surface px-3.5 text-base font-normal text-ink"
                  />
                </label>
                <button
                  type="submit"
                  disabled={working}
                  className="min-h-11 w-full rounded-xl border border-control-line bg-surface px-3 text-base text-ink disabled:opacity-40"
                >
                  Simpan teks
                </button>
              </form>
            </li>
          );
        })}
      </ol>

      <dialog
        ref={dialog}
        aria-labelledby="delete-photo-title"
        onClose={() => setDeleting(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-surface p-5 text-ink backdrop:bg-black/40"
      >
        <h3 id="delete-photo-title" className="text-base font-semibold">
          Hapus foto {deletingIndex + 1}?
        </h3>
        <p className="mt-2 text-sm text-ink-2">
          Foto ini dihapus dari kamar dan tidak tampil lagi di katalog.
          {deletingIndex === 0 ? " Foto berikutnya menjadi sampul." : ""}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            className="min-h-11 rounded-xl border border-control-line bg-surface px-3 text-base text-ink"
          >
            Batal
          </button>
          <button type="button" onClick={confirmDelete} className="min-h-11 rounded-xl bg-error-ink px-3 text-base font-semibold text-surface">
            Ya, hapus
          </button>
        </div>
      </dialog>
    </div>
  );
}
