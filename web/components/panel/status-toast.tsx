"use client";

import Link from "next/link";
import { CloseIcon } from "@/components/ui/icons";
import { TextWithRoomCode } from "@/components/ui/room-code";

// panel-figma-v4 R11.4–R11.8, R3.5, R4.6 ([turunan PF13]; design.md 6 and 7;
// Figma 85:1358): the notice after a status change, shown by the room list and
// the edit page (mounted in Task 6). The polite live region is always on the
// page, so a notice that appears later is announced; an error sits inside
// role="alert". Navy ground, white text. "Urungkan" is the one place yellow
// shows in the notice: yellow text and edge on navy (10.41:1), 44 px tall, and
// only when a handler is given. The close button is a 44 px icon button. On a
// phone the notice sits above the bottom navigation, as wide as the content; on
// a wide screen it sits in the bottom right corner, 420 px wide. `on-navy`
// turns the focus ring white (globals.css).

export const UNDO_LABEL = "Urungkan";
export const CLOSE_NOTICE_LABEL = "Tutup notifikasi";
export const SIGN_IN_AGAIN_LABEL = "Masuk lagi";
export const SIGN_IN_AGAIN_PATH = "/pengelola/masuk";

// `signIn`: the session ended while saving (adminAction answered
// UNAUTHENTICATED, R11.12); the notice links to the sign-in page. `code`: the
// room code inside the message, kept on one line (R16.6).
export type StatusNotice = { kind: "success" | "error"; message: string; code?: string; signIn?: boolean };

// The only yellow of the panel notice (R3.5): text and edge on navy.
const UNDO_BUTTON_CLASS =
  "inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-accent px-4 text-[14px] leading-5 font-semibold text-accent hover:bg-surface/10 disabled:opacity-60";

export function StatusToast({
  notice,
  onUndo,
  onClose,
  undoPending = false,
}: {
  notice: StatusNotice | null;
  onUndo?: () => void;
  onClose: () => void;
  undoPending?: boolean;
}) {
  const text = notice ? <TextWithRoomCode text={notice.message} code={notice.code} longClass="text-[12px]" /> : null;
  return (
    <div
      aria-live="polite"
      data-status-toast=""
      className="pointer-events-none fixed inset-x-3 bottom-[calc(88px+env(safe-area-inset-bottom))] z-50 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[420px] print:hidden"
    >
      {notice ? (
        <div className="on-navy pointer-events-auto flex items-center gap-2 rounded-2xl bg-navy py-2 pr-1 pl-4 text-surface shadow-lg">
          {notice.kind === "error" ? (
            <p role="alert" className="min-w-0 flex-1 text-[14px] leading-5">
              {text}
            </p>
          ) : (
            <p className="min-w-0 flex-1 text-[14px] leading-5">{text}</p>
          )}
          {notice.signIn ? (
            <Link
              href={SIGN_IN_AGAIN_PATH}
              prefetch={false}
              className="inline-flex min-h-11 shrink-0 items-center rounded-xl px-3 text-[14px] leading-5 font-semibold text-surface underline underline-offset-4 hover:bg-surface/10"
            >
              {SIGN_IN_AGAIN_LABEL}
            </Link>
          ) : null}
          {onUndo ? (
            <button type="button" disabled={undoPending} className={UNDO_BUTTON_CLASS} onClick={onUndo}>
              {UNDO_LABEL}
            </button>
          ) : null}
          <button
            type="button"
            aria-label={CLOSE_NOTICE_LABEL}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-surface hover:bg-surface/10"
            onClick={onClose}
          >
            <CloseIcon className="h-5 w-5 shrink-0" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
