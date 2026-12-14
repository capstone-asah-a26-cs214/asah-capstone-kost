"use client";

import Link from "next/link";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { pageTitleClass, sectionTitleClass } from "@/components/ui/form-styles";
import { BedIcon, CopyIcon, InfoIcon, ShareIcon } from "@/components/ui/icons";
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
  priority?: ReactNode;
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

export function ShareAvailableRooms({ shareText, availableCount, hasSimulated, shareTitle, priority }: Props) {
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
    <section aria-labelledby="share-rooms-title" className="space-y-4">
      <div className="space-y-1">
        <h1 id="share-rooms-title" className={pageTitleClass}>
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
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary-strong">
            <BedIcon className="h-[18px] w-[18px]" />
          </span>
          <p className="text-base font-semibold">{EMPTY_SHARE_ROOMS_MESSAGE}</p>
          <p className="text-sm text-ink-2">
            Hanya kamar aktif, terverifikasi, dan berstatus Tersedia yang dimasukkan ke teks bagikan.
          </p>
          <Link
            href={ROOMS_PAGE_PATH}
            className={buttonClass({ variant: "outline", size: "md" })}
          >
            Kelola kamar
          </Link>
        </div>
      ) : (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2 lg:gap-5">
          {hasSimulated && (
            <p
              data-testid="share-simulated-warning"
              className="col-span-full rounded-2xl bg-simulated-bg p-3 text-sm font-semibold text-simulated-ink"
            >
              {SIMULATED_SHARE_WARNING}
            </p>
          )}

          {priority}

          <div id="teks-bagikan" tabIndex={-1} className="min-w-0 scroll-mt-4 space-y-3 rounded-2xl border border-card-line bg-surface p-4">
            <div className="space-y-1">
              <label htmlFor={fieldId} className={`block ${sectionTitleClass}`}>
                Teks siap bagikan
              </label>
              <p data-testid="share-count" className="text-sm text-ink-2">
                {availableRoomsCountText(availableCount)}
              </p>
            </div>
            <p className="flex items-start gap-2.5 rounded-xl bg-primary-soft p-3 text-[13px] leading-5 text-primary-strong">
              <InfoIcon className="h-[18px] w-[18px] shrink-0" />
              Teks ini tetap memuat semua kamar tersedia. Periksa kembali sebelum mengirim.
            </p>
            <textarea
              id={fieldId}
              ref={textareaRef}
              readOnly
              value={shareText}
              rows={12}
              data-testid="share-text"
              onFocus={(event) => event.currentTarget.select()}
              className="block h-72 w-full rounded-xl border border-control-line bg-page p-3 text-sm leading-relaxed text-ink focus:border-primary"
            />

            <div className="flex flex-wrap gap-2 [&>button]:grow sm:[&>button]:grow-0">
              <button
                type="button"
                onClick={handleCopy}
                className={buttonClass({ variant: "primary" })}
              >
                <CopyIcon className="h-[18px] w-[18px] shrink-0" />
                {COPY_TEXT_LABEL}
              </button>

              {canShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  className={buttonClass({ variant: "outline" })}
                >
                  <ShareIcon className="h-[18px] w-[18px] shrink-0" />
                  {SHARE_TEXT_LABEL}
                </button>
              )}
            </div>

            <p role="status" data-testid="share-status" className="text-[13px] text-ink-2 empty:m-0">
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
