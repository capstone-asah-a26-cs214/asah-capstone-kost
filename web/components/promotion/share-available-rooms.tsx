"use client";

import Link from "next/link";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { CopyIcon, ShareIcon } from "@/components/ui/icons";
import {
  availableRoomsCountText,
  COPY_TEXT_LABEL,
  EMPTY_SHARE_ROOMS_MESSAGE,
  MANUAL_SEND_NOTE,
  SHARE_FAILED_MESSAGE,
  SHARE_PAGE_TITLE,
  SHARE_TEXT_LABEL,
  SIMULATED_SHARE_WARNING,
  TEXT_COPIED_MESSAGE,
  TEXT_NOT_COPIED_MESSAGE,
} from "@/lib/room-promotion";

// /pengelola/bagikan screen (spec room-promotion R1.5 to R1.10; PR2, PR3, PR7).
// The text is composed on the server from listPublicRooms() and PUBLIC_BASE_URL.
// Messages are never sent automatically; Web Share API button appears only
// after client-side feature detection so SSR and unsupported browsers hide it.

type Props = {
  shareText: string | null;
  availableCount: number;
  hasSimulated: boolean;
  shareTitle: string;
};

type ShareStatus = "copied" | "copy-failed" | "shared" | "share-failed" | null;

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

// Client-only feature detection via useSyncExternalStore so SSR and initial
// hydration always return false, avoiding hydration mismatches and effect setState (PR7).
const subscribeNoop = () => () => {};
const getClientCanShare = () => typeof navigator !== "undefined" && typeof navigator.share === "function";
const getServerCanShare = () => false;

export function ShareAvailableRooms({ shareText, availableCount, hasSimulated, shareTitle }: Props) {
  const fieldId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState<ShareStatus>(null);
  const canShare = useSyncExternalStore(subscribeNoop, getClientCanShare, getServerCanShare);

  async function handleCopy() {
    if (!shareText) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("No clipboard");
      await navigator.clipboard.writeText(shareText);
      setStatus("copied");
    } catch {
      textareaRef.current?.focus();
      textareaRef.current?.select();
      setStatus("copy-failed");
    }
  }

  async function handleShare() {
    if (!shareText || typeof navigator.share !== "function") return;
    try {
      await navigator.share({ title: shareTitle, text: shareText });
      setStatus("shared");
    } catch (error) {
      if (isAbortError(error)) {
        setStatus(null);
        return;
      }
      setStatus("share-failed");
    }
  }

  return (
    <section aria-labelledby="share-rooms-title" className="space-y-5">
      <div className="space-y-1">
        <h1 id="share-rooms-title" className="text-[26px] leading-tight font-extrabold text-ink">
          {SHARE_PAGE_TITLE}
        </h1>
        <p className="text-sm text-ink-2">
          Susun daftar kamar terverifikasi yang sedang tersedia untuk dibagikan ke grup atau WhatsApp.
        </p>
      </div>

      {shareText === null ? (
        <div
          data-testid="share-empty"
          className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 text-ink"
        >
          <p className="text-base font-bold">{EMPTY_SHARE_ROOMS_MESSAGE}</p>
          <p className="text-sm text-ink-2">
            Hanya kamar aktif, terverifikasi, dan berstatus Tersedia yang dimasukkan ke teks bagikan.
          </p>
          <Link
            href={ROOMS_PAGE_PATH}
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
          >
            Kelola kamar
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {hasSimulated && (
            <p
              data-testid="share-simulated-warning"
              className="rounded-2xl bg-simulated-bg p-3 text-sm font-semibold text-simulated-ink"
            >
              {SIMULATED_SHARE_WARNING}
            </p>
          )}

          <p data-testid="share-count" className="text-sm font-semibold text-ink-2">
            {availableRoomsCountText(availableCount)}
          </p>

          <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
            <label htmlFor={fieldId} className="block text-[13px] font-semibold text-ink-2">
              Teks siap bagikan
            </label>
            <textarea
              id={fieldId}
              ref={textareaRef}
              readOnly
              value={shareText}
              rows={12}
              data-testid="share-text"
              onFocus={(event) => event.currentTarget.select()}
              className="block w-full rounded-xl border border-control-line bg-surface p-3 text-sm leading-relaxed text-ink"
            />

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong"
              >
                <CopyIcon className="h-4 w-4 shrink-0" />
                {COPY_TEXT_LABEL}
              </button>

              {canShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
                >
                  <ShareIcon className="h-4 w-4 shrink-0" />
                  {SHARE_TEXT_LABEL}
                </button>
              )}
            </div>

            <p role="status" data-testid="share-status" className="min-h-5 text-[13px] text-ink-2">
              {status === "copied"
                ? TEXT_COPIED_MESSAGE
                : status === "copy-failed"
                  ? TEXT_NOT_COPIED_MESSAGE
                  : status === "share-failed"
                    ? SHARE_FAILED_MESSAGE
                    : status === "shared"
                      ? "Menu bagikan selesai."
                      : ""}
            </p>

            <p className="text-[13px] text-ink-2">{MANUAL_SEND_NOTE}</p>
          </div>
        </div>
      )}
    </section>
  );
}
