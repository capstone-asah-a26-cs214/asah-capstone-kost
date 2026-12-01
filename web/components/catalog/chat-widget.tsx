"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { ChevronDownIcon, MessageIcon } from "@/components/ui/icons";
import {
  CHAT_CLARIFICATION_BADGE,
  CHAT_CLOSE_LABEL,
  CHAT_FALLBACK_BADGE,
  CHAT_HISTORY_LIMIT,
  CHAT_INPUT_LABEL,
  CHAT_INPUT_PLACEHOLDER,
  CHAT_LOADING_MESSAGE,
  CHAT_MESSAGE_LIMIT,
  CHAT_NETWORK_ERROR,
  CHAT_OPEN_LABEL,
  CHAT_PRIVACY_NOTICE,
  CHAT_RELATED_ROOMS_LABEL,
  CHAT_SEND_LABEL,
  CHAT_SENDING_LABEL,
  CHAT_WHATSAPP_LABEL,
  CHAT_WIDGET_SUBTITLE,
  CHAT_WIDGET_TITLE,
  countUnicodeCodePoints,
  validateChatDraft,
} from "@/lib/chat-text";
import type { ChatHistoryEntry } from "@/lib/schemas/chat";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";

// Inline collapsible chat widget for / and /kamar/{code} (spec 11 R4 & R5;
// docs/tampilan.md; CB6). Rendered ONLY when ML_BASE_URL is configured on the
// server. Collapsed by default; sends POST /api/chat/warmup at most once when
// first opened (project-foundation 14.12); stores conversation strictly in
// React state memory (never localStorage/sessionStorage/IndexedDB).

type ChatTurn =
  | { id: string; role: "user"; content: string }
  | {
      id: string;
      role: "assistant";
      content: string;
      replyType: "answer" | "clarification" | "fallback";
      roomCodes: string[];
      suggestContact: boolean;
    };

type ApiChatSuccess = {
  data: {
    reply: string;
    reply_type: "answer" | "clarification" | "fallback";
    fallback_reason: string | null;
    intent: string | null;
    room_codes: string[];
    suggest_contact: boolean;
  };
};

type ApiChatError = {
  error?: {
    code?: string;
    message?: string;
  };
};

type Props = {
  whatsappNumber: string | null;
  kostName: string;
};

export function ChatWidget({ whatsappNumber, kostName }: Props) {
  const panelId = useId();
  const inputId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const warmedUpRef = useRef(false);
  const turnSeqRef = useRef(0);

  const whatsappUrl = whatsappGeneralUrl(whatsappNumber, kostName);
  const charCount = countUnicodeCodePoints(draft);
  const isOverLimit = charCount > CHAT_MESSAGE_LIMIT;

  function handleToggle() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !warmedUpRef.current) {
      warmedUpRef.current = true;
      void fetch("/api/chat/warmup", { method: "POST" }).catch(() => undefined);
    }
  }

  function buildHistory(): ChatHistoryEntry[] {
    return turns.slice(-CHAT_HISTORY_LIMIT).map((turn) => ({
      role: turn.role,
      content: turn.content.slice(0, CHAT_MESSAGE_LIMIT),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending) return;

    const checked = validateChatDraft(draft);
    if (!checked.ok) {
      setValidationError(checked.error);
      return;
    }

    setValidationError(null);
    setRequestError(null);
    setIsSending(true);

    const history = buildHistory();
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ message: checked.trimmed, history }),
      });

      const payload = (await response.json().catch(() => null)) as
        | ApiChatSuccess
        | ApiChatError
        | null;

      if (response.ok && payload && "data" in payload && payload.data && typeof payload.data.reply === "string") {
        const data = payload.data;
        const userTurnId = `u-${++turnSeqRef.current}`;
        const botTurnId = `a-${++turnSeqRef.current}`;
        setTurns((prev) => [
          ...prev,
          { id: userTurnId, role: "user", content: checked.trimmed },
          {
            id: botTurnId,
            role: "assistant",
            content: data.reply,
            replyType: data.reply_type,
            roomCodes: Array.isArray(data.room_codes) ? data.room_codes : [],
            suggestContact: Boolean(data.suggest_contact),
          },
        ]);
        setDraft("");
      } else {
        const serverMessage =
          payload && "error" in payload && typeof payload.error?.message === "string" && payload.error.message.trim()
            ? payload.error.message.trim()
            : CHAT_NETWORK_ERROR;
        setRequestError(serverMessage);
      }
    } catch {
      setRequestError(CHAT_NETWORK_ERROR);
    } finally {
      setIsSending(false);
    }
  }

  function renderWhatsappAction() {
    if (whatsappUrl === null) {
      return (
        <p data-testid="chat-whatsapp-missing" className="text-xs font-semibold text-ink-2">
          {WHATSAPP_MISSING_NOTE}
        </p>
      );
    }
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="chat-whatsapp-link"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-surface hover:bg-accent-hover"
      >
        <MessageIcon className="h-4 w-4 shrink-0" />
        {CHAT_WHATSAPP_LABEL}
      </a>
    );
  }

  return (
    <section
      aria-labelledby="chat-widget-title"
      data-testid="chat-widget"
      className="rounded-2xl border border-card-line bg-surface p-4"
    >
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-controls={panelId}
        data-testid="chat-widget-toggle"
        className="group flex min-h-12 w-full items-center justify-between gap-3 rounded-xl text-left"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-surface">
            <MessageIcon className="h-5 w-5 shrink-0" />
          </span>
          <span className="min-w-0">
            <span id="chat-widget-title" className="block text-base font-extrabold text-ink">
              {CHAT_WIDGET_TITLE}
            </span>
            <span className="block max-w-[70ch] text-[13px] text-ink-2">{CHAT_WIDGET_SUBTITLE}</span>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-control-line bg-surface px-3 py-2 text-xs font-bold text-ink transition-colors group-hover:border-ink">
          <span>{isOpen ? CHAT_CLOSE_LABEL : CHAT_OPEN_LABEL}</span>
          <ChevronDownIcon
            className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {isOpen && (
        <div
          id={panelId}
          data-testid="chat-widget-panel"
          className="mt-4 space-y-4 border-t border-card-line pt-4"
        >
          {turns.length > 0 && (
            <ol
              aria-label="Riwayat percakapan chatbot"
              data-testid="chat-messages"
              className="space-y-3"
            >
              {turns.map((turn) =>
                turn.role === "user" ? (
                  <li key={turn.id} data-testid="chat-message-user" className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-accent px-3.5 py-2.5 text-sm break-words text-surface">
                      <p className="max-w-[70ch] whitespace-pre-wrap">{turn.content}</p>
                    </div>
                  </li>
                ) : (
                  <li key={turn.id} data-testid="chat-message-assistant" className="space-y-2">
                    <div className="space-y-2 rounded-2xl border border-card-line bg-page p-3.5 text-sm break-words text-ink">
                      {turn.replyType !== "answer" && (
                        <p
                          data-testid="chat-reply-badge"
                          className="text-xs font-bold text-ink-2"
                        >
                          {turn.replyType === "clarification"
                            ? CHAT_CLARIFICATION_BADGE
                            : CHAT_FALLBACK_BADGE}
                        </p>
                      )}
                      <p className="max-w-[70ch] whitespace-pre-wrap">{turn.content}</p>
                      {turn.roomCodes.length > 0 && (
                        <div data-testid="chat-room-links" className="space-y-1.5 pt-1">
                          <p className="text-xs font-semibold text-ink-2">
                            {CHAT_RELATED_ROOMS_LABEL}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {turn.roomCodes.map((code) => (
                              <Link
                                key={code}
                                href={`/kamar/${encodeURIComponent(code)}`}
                                className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-3 text-sm font-bold text-accent hover:text-accent-hover"
                              >
                                Kamar {code}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                      {turn.suggestContact && (
                        <div className="pt-1">{renderWhatsappAction()}</div>
                      )}
                    </div>
                  </li>
                ),
              )}
            </ol>
          )}

          {isSending && (
            <p
              role="status"
              data-testid="chat-loading"
              className="rounded-xl bg-page px-3.5 py-2.5 text-sm font-medium text-ink-2"
            >
              {CHAT_LOADING_MESSAGE}
            </p>
          )}

          {requestError && (
            <div
              role="alert"
              data-testid="chat-error"
              className="space-y-3 rounded-2xl bg-error-bg p-3.5 text-sm text-error-ink"
            >
              <p className="font-semibold">{requestError}</p>
              <div>{renderWhatsappAction()}</div>
            </div>
          )}

          <p
            data-testid="chat-privacy-notice"
            className="rounded-xl border border-card-line bg-page px-3 py-2 text-xs leading-relaxed text-ink-2"
          >
            <span className="block max-w-[70ch]">{CHAT_PRIVACY_NOTICE}</span>
          </p>

          <form onSubmit={handleSubmit} noValidate className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor={inputId} className="block text-xs font-semibold text-ink-2">
                {CHAT_INPUT_LABEL}
              </label>
              <textarea
                id={inputId}
                rows={2}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder={CHAT_INPUT_PLACEHOLDER}
                disabled={isSending}
                data-testid="chat-input"
                className="w-full rounded-xl border border-control-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-3"
              />
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  data-testid="chat-char-counter"
                  className={isOverLimit ? "font-bold text-error-ink" : "text-ink-3"}
                >
                  {charCount} / {CHAT_MESSAGE_LIMIT}
                </span>
                {validationError && (
                  <span role="alert" data-testid="chat-validation-error" className="font-semibold text-error-ink">
                    {validationError}
                  </span>
                )}
              </div>
            </div>
            <button
              type="submit"
              disabled={isSending}
              data-testid="chat-submit"
              className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 text-base font-bold text-surface hover:bg-accent-hover disabled:opacity-60"
            >
              {isSending ? CHAT_SENDING_LABEL : CHAT_SEND_LABEL}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
