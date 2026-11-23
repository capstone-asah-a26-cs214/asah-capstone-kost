"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { resizeForUpload } from "@/lib/photo-resize";
import { photoAltText } from "@/lib/room-format";
import { MAX_PHOTOS_PER_ROOM, PHOTO_ALT_TEXT_MAX_LENGTH } from "@/lib/schemas/photo";
import { Notice } from "./notice";

// The photos of a room on its edit page (room-management R7). One photo per
// upload, made smaller in the browser first (R7.2, K5), sent to the upload
// route of project-foundation 11.1 with fetch. Every answer of the route has
// its message on the screen (R7.4). A 503 says the photo may already be
// stored, with a button that reloads the photo list before uploading again
// (R7.5, T53). After a success the list shows the new photo without loading
// the whole page again (R7.6).

export type ManagedPhoto = { id: string; altText: string | null; width: number; height: number };

// [turunan] K7: an upload whose answer did not arrive.
export const UPLOAD_LOST_MESSAGE =
  "Unggahan tidak sampai ke server. Periksa sambungan, lalu muat ulang daftar foto sebelum mencoba lagi.";
export const PHOTO_LIMIT_REACHED_MESSAGE = `Batas ${MAX_PHOTOS_PER_ROOM} foto sudah tercapai. Hapus satu foto untuk menambah yang baru.`;
export const PHOTO_REMINDER = "Foto tidak boleh menampilkan penghuni, barang pribadi, atau dokumen.";
const NO_FILE_MESSAGE = "Pilih satu foto untuk diunggah.";

// The envelope of docs/api-contract.md 1.3, as far as the form reads it.
type UploadAnswer = { error?: { message?: unknown } } | null;

type UploadState =
  | { kind: "idle" }
  | { kind: "working"; text: string }
  | { kind: "saved"; text: string }
  | { kind: "failed"; text: string; reload: boolean };

export function PhotoManager({ code, photos }: { code: string; photos: ManagedPhoto[] }) {
  const router = useRouter();
  const fileId = useId();
  const altId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [state, setState] = useState<UploadState>({ kind: "idle" });
  const busy = useRef(false);
  const full = photos.length >= MAX_PHOTOS_PER_ROOM;

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || full) return;
    const data = new FormData(event.currentTarget);
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setState({ kind: "failed", text: NO_FILE_MESSAGE, reload: false });
      return;
    }
    busy.current = true;
    setState({ kind: "working", text: "Memperkecil foto…" });
    const resized = await resizeForUpload(file);
    if (!resized.ok) {
      busy.current = false;
      setState({ kind: "failed", text: resized.message, reload: false });
      return;
    }
    setState({ kind: "working", text: "Mengunggah foto…" });
    const body = new FormData();
    body.append("file", resized.blob, "foto.jpg");
    body.append("alt_text", String(data.get("alt_text") ?? ""));
    let response: Response;
    let answer: UploadAnswer;
    try {
      response = await fetch(`/api/admin/rooms/${encodeURIComponent(code)}/photos`, { method: "POST", body });
      // Not JSON, as from a proxy, counts as an answer that did not arrive.
      answer = (await response.json()) as UploadAnswer;
    } catch {
      busy.current = false;
      setState({ kind: "failed", text: UPLOAD_LOST_MESSAGE, reload: true });
      return;
    }
    busy.current = false;
    if (response.status === 201) {
      form.current?.reset();
      setState({ kind: "saved", text: "Foto tersimpan." });
      router.refresh();
      return;
    }
    const message = typeof answer?.error?.message === "string" ? answer.error.message : UPLOAD_LOST_MESSAGE;
    setState({ kind: "failed", text: message, reload: response.status === 503 });
  }

  function reloadPhotos() {
    setState({ kind: "idle" });
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p data-testid="photo-count" className="text-sm font-medium">
        {photos.length} dari {MAX_PHOTOS_PER_ROOM} foto
      </p>
      <p className="text-sm text-neutral-600">Foto pertama dipakai sebagai sampul dan gambar pratinjau tautan.</p>

      {photos.length > 0 && (
        <ol aria-label="Daftar foto" className="space-y-3">
          {photos.map((photo, index) => (
            <li key={photo.id} data-testid="photo" data-photo-id={photo.id} className="flex gap-3">
              <Image
                src={`/foto/${code}/${photo.id}/thumb.webp`}
                alt={photoAltText(code, photo.altText)}
                width={96}
                height={72}
                unoptimized
                className="h-18 w-24 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 text-sm">
                <p className="font-medium">
                  Foto {index + 1}
                  {index === 0 ? " (sampul)" : ""}
                </p>
                <p className="break-words text-neutral-600">{photo.altText ?? "Tanpa teks alternatif"}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      <form ref={form} onSubmit={upload} aria-label="Unggah foto" className="space-y-3 rounded-md border border-neutral-300 p-3">
        <h3 className="text-base font-semibold">Tambah foto</h3>
        <p role="note" className="text-sm text-amber-900">
          {PHOTO_REMINDER}
        </p>
        {full && <p className="text-sm font-medium text-neutral-800">{PHOTO_LIMIT_REACHED_MESSAGE}</p>}
        <fieldset disabled={full || state.kind === "working"} className="space-y-3">
          <div>
            <label
              htmlFor={fileId}
              className="flex min-h-11 cursor-pointer flex-col justify-center rounded border border-neutral-400 px-3 py-2 text-base"
            >
              <span className="font-medium">Pilih foto</span>
              <span className="text-sm text-neutral-600">JPEG, PNG, atau WebP. Foto diperkecil sebelum diunggah.</span>
              <input id={fileId} name="file" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 text-sm" />
            </label>
          </div>
          <div>
            <label htmlFor={altId} className="block text-sm font-medium">
              Teks alternatif (opsional)
            </label>
            <input
              id={altId}
              name="alt_text"
              type="text"
              maxLength={PHOTO_ALT_TEXT_MAX_LENGTH}
              placeholder={photoAltText(code, null)}
              autoComplete="off"
              className="mt-1 min-h-11 w-full rounded border border-neutral-400 px-3 text-base"
            />
          </div>
          <button
            type="submit"
            className="min-h-11 w-full rounded bg-neutral-900 px-4 text-base font-medium text-white disabled:bg-neutral-400"
          >
            {state.kind === "working" ? state.text : "Unggah foto"}
          </button>
        </fieldset>
        {state.kind === "working" && (
          <p role="status" className="text-sm text-neutral-700">
            {state.text}
          </p>
        )}
        {state.kind === "saved" && <Notice tone="success">{state.text}</Notice>}
        {state.kind === "failed" && (
          <div className="space-y-2">
            <Notice tone="error">{state.text}</Notice>
            {state.reload && (
              <button
                type="button"
                onClick={reloadPhotos}
                className="min-h-11 w-full rounded border border-neutral-900 px-4 text-base font-medium"
              >
                Muat ulang daftar foto
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
