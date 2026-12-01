"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { CloseIcon, MessageIcon } from "@/components/ui/icons";
import {
  CHAT_CLARIFICATION_BADGE,
  CHAT_CLOSE_ARIA_LABEL,
  CHAT_FALLBACK_BADGE,
  CHAT_HISTORY_LIMIT,
  CHAT_INPUT_LABEL,
  CHAT_INPUT_PLACEHOLDER,
  CHAT_LAUNCHER_ARIA_LABEL,
  CHAT_LOADING_MESSAGE,
  CHAT_MESSAGE_LIMIT,
  CHAT_NETWORK_ERROR,
  CHAT_PRIVACY_NOTICE,
  CHAT_RELATED_ROOMS_LABEL,
  CHAT_SEND_LABEL,
  CHAT_SENDING_LABEL,
  CHAT_WHATSAPP_LABEL,
  CHAT_WIDGET_SUBTITLE,
  CHAT_WIDGET_TITLE,
  OPEN_CHATBOT_EVENT,
  countUnicodeCodePoints,
  validateChatDraft,
} from "@/lib/chat-text";
import type { ChatHistoryEntry } from "@/lib/schemas/chat";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";

// Floating chatbot launcher and dialog panel for public pages / and
// /kamar/{code} (spec model-service-chatbot R4 & R5; responsive-public R4,
// RP8). Rendered ONLY when ML_BASE_URL is configured on the server AND after
// JavaScript mounts (zero dead buttons without JS), hidden when printed.
// Sends POST /api/chat/warmup at most once on first open (14.12) and stores
// conversation strictly in React state memory.

const LAUNCHER_SIZE_PX = 56;
const LAUNCHER_GAP_PX = 12;
const DEFAULT_BAR_OFFSET_PX = 116;

const subscribeNoop = () => () => {};
const useIsClient = () => useSyncExternalStore(subscribeNoop, () => true, () => false);

function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    [query],
  );
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "textarea:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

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
  hasStickyWhatsappBar?: boolean;
};

export function ChatWidget({ whatsappNumber, kostName, hasStickyWhatsappBar = false }: Props) {
  const panelId = useId();
  const titleId = useId();
  const inputId = useId();

  const mounted = useIsClient();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const isCompact = useMediaQuery("(max-width: 1023px)");
  const [isOpen, setIsOpen] = useState(false);
  const [barOffsetPx, setBarOffsetPx] = useState(DEFAULT_BAR_OFFSET_PX);

  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const warmedUpRef = useRef(false);
  const turnSeqRef = useRef(0);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const whatsappUrl = whatsappGeneralUrl(whatsappNumber, kostName);
  const charCount = countUnicodeCodePoints(draft);
  const isOverLimit = charCount > CHAT_MESSAGE_LIMIT;

  const triggerWarmup = useCallback(() => {
    if (warmedUpRef.current) return;
    warmedUpRef.current = true;
    void fetch("/api/chat/warmup", { method: "POST" }).catch(() => undefined);
  }, []);

  const openPanel = useCallback(() => {
    setIsOpen(true);
    triggerWarmup();
  }, [triggerWarmup]);

  const closePanel = useCallback(() => {
    setIsOpen(false);
    window.requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  }, []);

  // Listen for secondary trigger buttons (desktop/tablet header, mobile
  // "Ada pertanyaan?" card, and room detail button) so all open the same panel.
  useEffect(() => {
    if (!mounted) return;
    const handleExternalOpen = () => openPanel();
    window.addEventListener(OPEN_CHATBOT_EVENT, handleExternalOpen);
    return () => window.removeEventListener(OPEN_CHATBOT_EVENT, handleExternalOpen);
  }, [mounted, openPanel]);

  // On /kamar/{code} (< 1024 px), raise the launcher above the sticky WhatsApp
  // bar (bottom = barHeight + 12 px) so their bounding boxes never overlap.
  useEffect(() => {
    if (!mounted || !hasStickyWhatsappBar || !isCompact) return;
    const bar = document.querySelector<HTMLElement>('[data-testid="whatsapp-bar"]');
    if (!bar) return;

    const measure = () => {
      const height = Math.ceil(bar.getBoundingClientRect().height);
      if (height > 0) setBarOffsetPx(height + LAUNCHER_GAP_PX);
    };
    measure();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [mounted, hasStickyWhatsappBar, isCompact]);

  // Lock page scroll behind fullscreen mobile panel (< 768 px).
  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isMobile]);

  // Focus input when opened, trap Tab/Shift+Tab inside panel, and close on Escape.
  useEffect(() => {
    if (!isOpen) return;
    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePanel();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null,
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || !panel.contains(active) || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || !panel.contains(active) || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, closePanel]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [isOpen, turns, isSending, requestError]);

  if (!mounted) return null;

  function handleLauncherClick() {
    if (isOpen) {
      closePanel();
    } else {
      openPanel();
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
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-surface transition-colors hover:bg-accent-hover"
      >
        <MessageIcon className="h-4 w-4 shrink-0" />
        {CHAT_WHATSAPP_LABEL}
      </a>
    );
  }

  const launcherBottomPx = isCompact ? (hasStickyWhatsappBar ? barOffsetPx : 16) : 24;
  const panelBottomPx = launcherBottomPx + LAUNCHER_SIZE_PX + LAUNCHER_GAP_PX;
  const launcherStyle =
    hasStickyWhatsappBar && isCompact ? { bottom: `${barOffsetPx}px` } : undefined;
  const panelStyle = !isMobile
    ? {
        bottom: `${panelBottomPx}px`,
        maxHeight: `min(560px, calc(100dvh - 120px), calc(100dvh - ${panelBottomPx + 16}px))`,
      }
    : undefined;

  return (
    <div data-testid="chat-widget" className="print:hidden">
      <button
        ref={launcherRef}
        type="button"
        onClick={handleLauncherClick}
        aria-label={CHAT_LAUNCHER_ARIA_LABEL}
        aria-expanded={isOpen}
        aria-controls={panelId}
        data-testid="chat-widget-toggle"
        style={launcherStyle}
        className="fixed right-4 bottom-4 z-40 inline-flex h-14 w-14 items-center justify-center gap-2 rounded-full bg-accent text-surface shadow-[0_6px_20px_rgb(30_42_43/0.20)] transition-colors hover:bg-accent-hover lg:right-6 lg:bottom-6 lg:w-auto lg:px-5"
      >
        <MessageIcon className="h-6 w-6 shrink-0" />
        <span className="hidden text-sm font-bold whitespace-nowrap lg:inline">
          {CHAT_WIDGET_TITLE}
        </span>
      </button>

      {isOpen && (
        <div
          id={panelId}
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-testid="chat-widget-panel"
          style={panelStyle}
          className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-surface md:inset-auto md:right-4 md:h-auto md:w-[380px] md:rounded-2xl md:border md:border-card-line md:shadow-[0_12px_32px_rgb(30_42_43/0.16)] lg:right-6"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-card-line bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent text-surface">
                <MessageIcon className="h-4 w-4 shrink-0" />
              </span>
              <div className="min-w-0">
                <h2 id={titleId} className="text-base leading-tight font-extrabold text-ink">
                  {CHAT_WIDGET_TITLE}
                </h2>
                <p className="truncate text-[12px] text-ink-2">{CHAT_WIDGET_SUBTITLE}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={closePanel}
              aria-label={CHAT_CLOSE_ARIA_LABEL}
              data-testid="chat-widget-close"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-control-line bg-surface text-ink transition-colors hover:border-ink"
            >
              <CloseIcon className="h-5 w-5 shrink-0" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-page px-4 py-3">
            {turns.length === 0 && !isSending && !requestError && (
              <p className="max-w-[70ch] rounded-2xl border border-card-line bg-surface p-3.5 text-sm text-ink-2">
                {CHAT_WIDGET_SUBTITLE}
              </p>
            )}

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
                      <div className="space-y-2 rounded-2xl border border-card-line bg-surface p-3.5 text-sm break-words text-ink">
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
                className="rounded-xl border border-card-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink-2"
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

            <div ref={messagesEndRef} />
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-card-line bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <p
              data-testid="chat-privacy-notice"
              className="rounded-xl border border-card-line bg-page px-3 py-2 text-xs leading-relaxed text-ink-2"
            >
              <span className="block max-w-[70ch]">{CHAT_PRIVACY_NOTICE}</span>
            </p>

            <form onSubmit={handleSubmit} noValidate className="space-y-2.5">
              <div className="space-y-1">
                <label htmlFor={inputId} className="block text-xs font-semibold text-ink-2">
                  {CHAT_INPUT_LABEL}
                </label>
                <textarea
                  ref={inputRef}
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
                  className="w-full rounded-xl border border-control-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3"
                />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    data-testid="chat-char-counter"
                    className={isOverLimit ? "font-bold text-error-ink" : "text-ink-3"}
                  >
                    {charCount} / {CHAT_MESSAGE_LIMIT}
                  </span>
                  {validationError && (
                    <span
                      role="alert"
                      data-testid="chat-validation-error"
                      className="font-semibold text-error-ink"
                    >
                      {validationError}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={isSending}
                data-testid="chat-submit"
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 text-base font-bold text-surface transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {isSending ? CHAT_SENDING_LABEL : CHAT_SEND_LABEL}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
