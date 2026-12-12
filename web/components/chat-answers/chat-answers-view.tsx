import { Fragment } from "react";
import { pageTitleClass } from "@/components/ui/form-styles";
import {
  answerPathLabel,
  CHAT_ANSWERS_EMPTY_MESSAGE,
  CHAT_ANSWERS_NOTE,
  CHAT_ANSWERS_TITLE,
  replyTypeLabel,
} from "@/lib/chat-topics";
import { formatWibDateTime } from "@/lib/room-format";
import type { ChatAnswerRecord } from "@/lib/server/chat-answers";

// Mobile-first view of /pengelola/chatbot (spec owner-insights R4.7, R4.8,
// R4.12): the latest masked chatbot answers, newest first. The text is shown
// as plain text (React escapes it); the visitor's question is never stored.

export function ChatAnswersView({ answers }: { answers: readonly ChatAnswerRecord[] }) {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className={pageTitleClass}>{CHAT_ANSWERS_TITLE}</h1>
        <p data-testid="chat-answers-note" className="text-sm text-ink-2">
          {CHAT_ANSWERS_NOTE}
        </p>
      </header>

      {answers.length === 0 ? (
        <p
          data-testid="chat-answers-empty"
          className="rounded-2xl border border-card-line bg-surface p-4 text-sm font-semibold text-ink"
        >
          {CHAT_ANSWERS_EMPTY_MESSAGE}
        </p>
      ) : (
        <ol className="space-y-3" data-testid="chat-answers-list">
          {answers.map((answer) => (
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
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
