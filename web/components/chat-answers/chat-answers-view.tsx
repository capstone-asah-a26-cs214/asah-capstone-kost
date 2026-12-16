import { Fragment } from "react";
import { pageTitleClass, secondaryButtonClass } from "@/components/ui/form-styles";
import {
  answerPathLabel,
  CHAT_ANSWERS_EMPTY_MESSAGE,
  CHAT_ANSWERS_NOTE,
  CHAT_ANSWERS_ROUTE,
  CHAT_ANSWERS_TITLE,
  replyTypeLabel,
} from "@/lib/chat-topics";
import { formatWibDateTime } from "@/lib/room-format";
import type { ChatAnswerRecord } from "@/lib/server/chat-answers";
import type { AnswerAudit, AnswerCheck } from "@/lib/server/answer-audit";

// Mobile-first view of /pengelola/chatbot (spec owner-insights R4.7, R4.8,
// R4.12): the latest masked chatbot answers, newest first. The text is shown
// as plain text (React escapes it); the visitor's question is never stored.

function ClaimCheck({ check }: { check: AnswerCheck }) {
  if (check.label === "unavailable") return null;
  if (check.label === "historical" || check.label === "insufficient") {
    return (
      <p className="border-t border-card-line pt-2 text-sm text-ink-2" data-testid="audit-unknown">
        <strong>Bukti tidak cukup</strong>
        {check.label === "historical" && <span className="block">Fakta saat jawaban dibuat tidak dapat dipastikan</span>}
      </p>
    );
  }
  if (!("title" in check)) return null;
  const review = check.label === "review";
  return (
    <div
      data-testid={review ? "audit-review" : "audit-consistent"}
      className={`space-y-1 rounded-xl p-3 text-sm break-words ${review
        ? "bg-status-unconfirmed-bg text-status-unconfirmed-ink" : "bg-page text-ink"}`}
    >
      <p className="font-bold">{review ? "Perlu diperiksa" : "Sesuai"}</p>
      <p className="font-semibold">{check.title}</p>
      <p>{check.detail}</p>
    </div>
  );
}

function AuditControl({ audit }: { audit?: AnswerAudit }) {
  const review = audit?.rows.filter((item) => item.label === "review").length;
  const unknown = audit?.rows.filter((item) => item.label === "historical" || item.label === "insufficient").length;
  return (
    <section className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink-2">
      <h2 className="text-base font-semibold text-ink">Pemeriksaan fakta</h2>
      <p>
        Cocokkan aturan hewan, jam malam, status, harga dan fasilitas dengan sumber terverifikasi.
        Hasil hanya berlaku untuk pernyataan yang dikenali. Periksa kembali konteksnya.
      </p>
      {audit?.unavailable ? (
        <p role="alert">Pemeriksaan belum tersedia. Riwayat masih bisa dibaca.</p>
      ) : audit && (
        <p role="status" className="font-semibold text-ink">
          {review} dari {audit.rows.length} jawaban perlu diperiksa. Bukti belum cukup untuk {unknown} jawaban.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <form action={CHAT_ANSWERS_ROUTE} method="get">
          <input type="hidden" name="audit" value="1" />
          <button type="submit" className={secondaryButtonClass}>{audit ? "Periksa lagi" : "Periksa fakta"}</button>
        </form>
        {audit && (
          <form action={CHAT_ANSWERS_ROUTE} method="get">
            <button type="submit" className={secondaryButtonClass}>Tutup hasil</button>
          </form>
        )}
      </div>
    </section>
  );
}

export function ChatAnswersView({ answers, audit }: { answers: readonly ChatAnswerRecord[]; audit?: AnswerAudit }) {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className={pageTitleClass}>{CHAT_ANSWERS_TITLE}</h1>
        <p data-testid="chat-answers-note" className="text-sm text-ink-2">
          {CHAT_ANSWERS_NOTE}
        </p>
      </header>

      {answers.length > 0 && <AuditControl audit={audit} />}
      {answers.length === 0 ? (
        <p
          data-testid="chat-answers-empty"
          className="rounded-2xl border border-card-line bg-surface p-4 text-sm font-semibold text-ink"
        >
          {CHAT_ANSWERS_EMPTY_MESSAGE}
        </p>
      ) : (
        <ol className="motion-trail space-y-3" data-testid="chat-answers-list">
          {answers.map((answer, index) => (
            <li
              key={answer.id}
              data-testid="chat-answer"
              data-reply-type={answer.replyType ?? ""}
              className="space-y-2 rounded-2xl border border-card-line bg-surface p-4"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
                <span className="font-semibold text-ink-2">
                  {formatWibDateTime(answer.createdAt) ?? answer.day}
                </span>
                <span className="rounded-full border border-control-line px-2 py-0.5 font-semibold text-ink">
                  {replyTypeLabel(answer.replyType)}
                </span>
                <span>{answerPathLabel(answer.answerPath)}</span>
              </div>
              <p data-testid="chat-answer-text" className="text-sm break-words whitespace-pre-wrap text-ink">
                {answer.text}
              </p>
              {/* Each source, a room code or an FAQ id, stays on one line
                  (panel-figma-v4 R16.6); one wider than the card may break. */}
              <p className="text-xs text-ink-3">
                Sumber:{" "}
                <span data-testid="chat-answer-sources" className="font-mono">
                  {answer.sourceIds.length > 0
                    ? answer.sourceIds.map((source, index) => (
                        <Fragment key={`${source}-${index}`}>
                          {index > 0 ? ", " : ""}
                          <span className="inline-block max-w-full break-all">{source}</span>
                        </Fragment>
                      ))
                    : "—"}
                </span>
              </p>
              {audit?.rows[index] && <ClaimCheck check={audit.rows[index]} />}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
