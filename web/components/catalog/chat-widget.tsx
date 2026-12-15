"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { BotIcon, ChevronRightIcon, ClockIcon, CloseIcon, ImageIcon, MessageIcon, SendIcon } from "@/components/ui/icons";
import { publicButtonClass } from "./public-button";
import {
  CHAT_CLOSE_ARIA_LABEL,
  CHAT_COUNTER_VISIBLE_AT,
  CHAT_GREETING_MESSAGE,
  CHAT_HISTORY_LIMIT,
  CHAT_INPUT_LABEL,
  CHAT_INPUT_PLACEHOLDER,
  CHAT_LAUNCHER_ARIA_LABEL,
  CHAT_LIMIT_TITLE,
  CHAT_LOADING_MESSAGE,
  CHAT_MANAGER_LINK_LABEL,
  CHAT_MAPS_LINK_LABEL,
  CHAT_MESSAGE_LIMIT,
  CHAT_NETWORK_ERROR,
  CHAT_PRIVACY_INFO_LABEL,
  CHAT_PRIVACY_NOTICE,
  CHAT_PRIVACY_SHORT_NOTICE,
  CHAT_RELATED_ROOMS_LABEL,
  CHAT_ROOM_CARD_ACTION,
  CHAT_SEND_ARIA_LABEL,
  CHAT_SUGGESTIONS_LABEL,
  CHAT_SUGGESTIONS_LOADING_LABEL,
  CHAT_WARMUP_INTERVAL_MS,
  CHAT_WHATSAPP_LABEL,
  CHAT_WHATSAPP_OPTION_LABEL,
  CHAT_WIDGET_TITLE,
  OPEN_CHATBOT_EVENT,
  chatErrorKind,
  chatMapsUrl,
  chatReplyBadge,
  chatReplyBadgeTone,
  chatWhatsappStyle,
  cleanChatSuggestions,
  countUnicodeCodePoints,
  normalizeChatReplyType,
  validateChatDraft,
  type ChatErrorKind,
  type ChatReplyType,
} from "@/lib/chat-text";
import { markChatNotReady, markChatReady } from "@/lib/chat-open-request";
import type { ChatHistoryEntry } from "@/lib/schemas/chat";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";

// Compact floating chatbot launcher and dialog panel for public pages / and
// /kamar/{code} (spec model-service-chatbot R4 & R5; responsive-public R4,
// RP8, RP15). Rendered ONLY when ML_BASE_URL is configured on the server AND
// after JavaScript mounts (zero dead buttons without JS), hidden when printed.
// Sends POST /api/chat/warmup when opened, at most once per 30 seconds per tab
// (chatbot-conversation R6.4), and shows its suggestions as the first pills.
// The conversation lives strictly in React state memory: nothing goes to
// localStorage, sessionStorage, or a cookie, so it is gone when the tab closes.

const LAUNCHER_SIZE_PX = 56;
const LAUNCHER_GAP_PX = 12;
const DEFAULT_BAR_OFFSET_PX = 116;
// public-figma-v4 (design.md 6.6 [asumsi Task 12] (j)): 1 line = 48 px
// (leading-6 24 px + py-[11px] 22 px + border 2 px); 4 lines = 4 * 24 + 22 + 2
// = 120 px.
const MIN_TEXTAREA_HEIGHT_PX = 48;
const MAX_TEXTAREA_LINES = 4;

// Computes exact border-box height from scrollHeight + vertical borders so
// empty and 1-4 line inputs never overflow by 2 px and show a scrollbar on
// Windows Chrome/Edge, switching to overflow-y: auto strictly past 4 lines.
function syncTextareaHeight(el: HTMLTextAreaElement): void {
  const cs = window.getComputedStyle(el);
  const lineHeight = Number.parseFloat(cs.lineHeight) || 24;
  const padY =
    (Number.parseFloat(cs.paddingTop) || 0) + (Number.parseFloat(cs.paddingBottom) || 0);
  const borderY =
    (Number.parseFloat(cs.borderTopWidth) || 0) + (Number.parseFloat(cs.borderBottomWidth) || 0);
  const minHeight = Math.max(MIN_TEXTAREA_HEIGHT_PX, Math.ceil(lineHeight + padY + borderY));
  const maxHeight = Math.ceil(lineHeight * MAX_TEXTAREA_LINES + padY + borderY);

  el.style.overflowY = "hidden";
  el.style.height = "0px";
  const neededHeight = Math.ceil(el.scrollHeight + borderY);
  const clampedHeight = Math.max(minHeight, Math.min(neededHeight, maxHeight));
  el.style.height = `${clampedHeight}px`;
  el.style.overflowY = neededHeight > maxHeight ? "auto" : "hidden";
}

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
  "summary",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

type ChatTurn =
  | { id: string; role: "user"; content: string }
  | {
      id: string;
      role: "assistant";
      content: string;
      replyType: ChatReplyType;
      roomCodes: string[];
      suggestContact: boolean;
      suggestions: string[];
      // Contract 0.15: the map link of a location reply, null otherwise.
      mapsUrl: string | null;
      // Contract 0.16: an answer that answers part of the question.
      partial: boolean;
    };

type ApiChatSuccess = {
  data: {
    reply: string;
    reply_type: string;
    fallback_reason: string | null;
    intent: string | null;
    room_codes: string[];
    suggest_contact: boolean;
    suggestions?: unknown;
    maps_url?: unknown;
    partial?: unknown;
  };
};

// null while the warm-up is running; [] after a failure or without pills.
type InitialSuggestions = string[] | null;

type ApiChatError = {
  error?: {
    code?: string;
    message?: string;
  };
};

// Pills that send their own text (chatbot-conversation R4.6), with an extra
// item such as the WhatsApp option of a no_data reply (R1.5).
function SuggestionPills({
  suggestions,
  disabled,
  onPick,
  extra = null,
  singleRow = false,
}: {
  suggestions: string[];
  disabled: boolean;
  onPick: (text: string) => void;
  extra?: ReactNode;
  // R6.1: the first pills keep the one-row height of the placeholder (they
  // scroll sideways instead of wrapping), so the bottom-anchored desktop panel
  // does not grow and the greeting never moves.
  singleRow?: boolean;
}) {
  if (suggestions.length === 0 && extra === null) return null;
  return (
    <div
      data-testid="chat-suggestions"
      className={
        singleRow
          ? "flex h-11 flex-nowrap gap-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none] *:shrink-0 *:whitespace-nowrap"
          : "flex flex-wrap gap-2"
      }
      role="group"
      aria-label={CHAT_SUGGESTIONS_LABEL}
    >
      {suggestions.map((text) => (
        <button
          key={text}
          type="button"
          data-testid="chat-suggestion"
          disabled={disabled}
          onClick={() => onPick(text)}
          className="inline-flex min-h-11 items-center rounded-md border border-control-line bg-surface px-3.5 text-left text-[14px] leading-5 font-semibold text-primary-strong transition-colors hover:border-primary-strong disabled:opacity-60"
        >
          {text}
        </button>
      ))}
      {extra}
    </div>
  );
}

// public-figma-v4 R15.7 (Q8; design.md 6.6 [asumsi Task 12] (b)): the 28 px
// chatbot avatar beside every chatbot bubble, decoration only.
function BotAvatar() {
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong"
    >
      <BotIcon className="h-4 w-4 shrink-0" />
    </span>
  );
}

// A long word with no space (a link, a code) wraps instead of widening the
// bubble past the panel at 360 px (R15.4).
const BUBBLE_TEXT = "text-sm break-words [overflow-wrap:anywhere]";

type Props = {
  whatsappNumber: string | null;
  kostName: string;
  hasStickyBar?: boolean;
  // public-figma-v4 R14.6 (Q12 widened by the owner on 11 December 2026;
  // design.md 9.1 (j)): on a room page the launcher is not rendered at any
  // width; the panel opens from the chatbot buttons of the header, the room
  // card, or the bar, and focus goes back to that button on close.
  hideLauncher?: boolean;
};

export function ChatWidget({ whatsappNumber, kostName, hasStickyBar = false, hideLauncher = false }: Props) {
  const panelId = useId();
  const titleId = useId();
  const inputId = useId();

  const mounted = useIsClient();
  const isMobile = useMediaQuery("(max-width: 767px)");
  const isCompact = useMediaQuery("(max-width: 1023px)");
  // Remember the length of the conversation on open. Mounting the panel
  // again must not replay the entrance of a previous exchange.
  const [turnsAtOpen, setTurnsAtOpen] = useState<number | null>(null);
  const isOpen = turnsAtOpen !== null;
  const [barOffsetPx, setBarOffsetPx] = useState(DEFAULT_BAR_OFFSET_PX);

  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  // R15.10: a limit reply shows the limit notice, any other failure the
  // error box (design.md 6.6 [asumsi Task 13] (b)).
  const [requestError, setRequestError] = useState<{ message: string; kind: ChatErrorKind } | null>(null);

  const [initialSuggestions, setInitialSuggestions] = useState<InitialSuggestions>(null);

  // Time and pills of the last warm-up of this tab, in memory only.
  const lastWarmupAtRef = useRef<number | null>(null);
  const lastWarmupSuggestionsRef = useRef<string[]>([]);
  const turnSeqRef = useRef(0);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const whatsappUrl = whatsappGeneralUrl(whatsappNumber, kostName);
  const charCount = countUnicodeCodePoints(draft);
  const showCharCounter = charCount >= CHAT_COUNTER_VISIBLE_AT;
  const isOverLimit = charCount > CHAT_MESSAGE_LIMIT;
  const showInitialSuggestions = turns.length === 0 && !isSending;

  const triggerWarmup = useCallback(() => {
    const now = Date.now();
    const lastAt = lastWarmupAtRef.current;
    if (lastAt !== null && now - lastAt < CHAT_WARMUP_INTERVAL_MS) {
      setInitialSuggestions(lastWarmupSuggestionsRef.current);
      return;
    }
    lastWarmupAtRef.current = now;
    setInitialSuggestions(null);
    void (async () => {
      let suggestions: string[] = [];
      try {
        const response = await fetch("/api/chat/warmup", { method: "POST" });
        if (response.ok) {
          const payload = (await response.json().catch(() => null)) as { data?: { suggestions?: unknown } } | null;
          suggestions = cleanChatSuggestions(payload?.data?.suggestions);
        }
      } catch {
        suggestions = [];
      }
      // A warm-up answered from the cookie limit has no pills; keep the last ones then.
      if (suggestions.length === 0 && lastWarmupSuggestionsRef.current.length > 0) {
        suggestions = lastWarmupSuggestionsRef.current;
      }
      lastWarmupSuggestionsRef.current = suggestions;
      setInitialSuggestions(suggestions);
    })();
  }, []);

  const launcherHidden = hideLauncher;
  // The element that opened the panel, for focus on close when there is no
  // launcher to return to (design.md 6.5 [asumsi Task 11] (j)).
  const openerRef = useRef<HTMLElement | null>(null);

  const openPanel = useCallback(() => {
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
    setTurnsAtOpen(turnSeqRef.current);
    triggerWarmup();
  }, [triggerWarmup]);

  const closePanel = useCallback(() => {
    setTurnsAtOpen(null);
    window.requestAnimationFrame(() => {
      if (launcherRef.current) {
        launcherRef.current.focus();
        return;
      }
      const opener = openerRef.current;
      if (opener?.isConnected) opener.focus();
      else document.querySelector<HTMLElement>("main")?.focus();
    });
  }, []);

  // Listen for secondary trigger buttons (desktop/tablet header, mobile
  // "Ada pertanyaan?" card, and room detail button) so all open the same panel.
  // public-redesign R13.1: once the listener is attached the widget is ready;
  // a click that came earlier was queued and is sent to the listener now, once.
  useEffect(() => {
    if (!mounted) return;
    const handleExternalOpen = () => openPanel();
    window.addEventListener(OPEN_CHATBOT_EVENT, handleExternalOpen);
    markChatReady();
    return () => {
      window.removeEventListener(OPEN_CHATBOT_EVENT, handleExternalOpen);
      markChatNotReady();
    };
  }, [mounted, openPanel]);

  // Below 1024 px, raise the launcher above the sticky bar of the page
  // (bottom = barHeight + 12 px) so their bounding boxes never overlap: the
  // WhatsApp bar of /kamar/{code}, or the bottom bar of / (public-figma-v4
  // R15.13, Task 10). Both carry data-sticky-bar. A hidden bar (height 0, the
  // home bar from 768 px) leaves the launcher 16 px from the bottom.
  useEffect(() => {
    if (!mounted || !hasStickyBar || !isCompact) return;
    const bar = document.querySelector<HTMLElement>("[data-sticky-bar]");
    if (!bar) return;

    const measure = () => {
      const height = Math.ceil(bar.getBoundingClientRect().height);
      setBarOffsetPx(height > 0 ? height + LAUNCHER_GAP_PX : 16);
    };
    measure();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    observer?.observe(bar);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [mounted, hasStickyBar, isCompact]);

  // Lock page scroll behind fullscreen mobile panel (< 768 px).
  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, isMobile]);

  // Auto-grow composer textarea smoothly from 1 line up to 4 lines without
  // showing a scrollbar while <= 4 lines (overflow-y: auto only past 4 lines).
  useEffect(() => {
    if (!isOpen) return;
    const el = inputRef.current;
    if (!el) return;
    syncTextareaHeight(el);
  }, [draft, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const el = inputRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => syncTextareaHeight(el));
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpen]);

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

  async function sendMessage(rawText: string, clearDraft: boolean) {
    if (isSending) return;

    const checked = validateChatDraft(rawText);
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
        const replyType = normalizeChatReplyType(data.reply_type);
        setTurns((prev) => [
          ...prev,
          { id: userTurnId, role: "user", content: checked.trimmed },
          {
            id: botTurnId,
            role: "assistant",
            content: data.reply,
            replyType,
            roomCodes: Array.isArray(data.room_codes) ? data.room_codes : [],
            suggestContact: Boolean(data.suggest_contact),
            suggestions: cleanChatSuggestions(data.suggestions),
            mapsUrl: chatMapsUrl(replyType, data.maps_url),
            partial: replyType === "answer" && data.partial === true,
          },
        ]);
        if (clearDraft) setDraft("");
      } else {
        const serverError = payload && "error" in payload ? payload.error : undefined;
        const serverMessage =
          typeof serverError?.message === "string" && serverError.message.trim()
            ? serverError.message.trim()
            : CHAT_NETWORK_ERROR;
        setRequestError({ message: serverMessage, kind: chatErrorKind(response.status, serverError?.code) });
      }
    } catch {
      setRequestError({ message: CHAT_NETWORK_ERROR, kind: "error" });
    } finally {
      setIsSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft, true);
  }

  function handleTextareaKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void sendMessage(draft, true);
    }
  }

  function renderWhatsappAction(variant: "option" | "prominent" = "prominent") {
    if (whatsappUrl === null) {
      return (
        <p data-testid="chat-whatsapp-missing" className="text-xs font-bold text-ink-2">
          {WHATSAPP_MISSING_NOTE}
        </p>
      );
    }
    if (variant === "option") {
      return (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="chat-whatsapp-link"
          data-variant="option"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-[14px] leading-5 font-semibold text-primary-strong underline underline-offset-2 transition-colors hover:decoration-2"
        >
          <MessageIcon className="h-4 w-4 shrink-0" />
          {CHAT_WHATSAPP_OPTION_LABEL}
        </a>
      );
    }
    return (
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="chat-whatsapp-link"
        data-variant="prominent"
        className={`${publicButtonClass({ variant: "outline", size: "md" })} w-full`}
      >
        <MessageIcon className="h-4 w-4 shrink-0" />
        {CHAT_WHATSAPP_LABEL}
      </a>
    );
  }

  function handleSuggestionPick(text: string) {
    void sendMessage(text, false);
  }

  const lastTurn = turns.length > 0 ? turns[turns.length - 1] : null;
  const latestReplyText = lastTurn?.role === "assistant" ? lastTurn.content : "";

  const launcherBottomPx = isCompact ? (hasStickyBar ? barOffsetPx : 16) : 24;
  // Without a launcher the floating panel sits 12 px above the bar (768-1023
  // px) or 24 px above the bottom edge (from 1024 px).
  const panelBottomPx = launcherHidden ? launcherBottomPx : launcherBottomPx + LAUNCHER_SIZE_PX + LAUNCHER_GAP_PX;
  const launcherStyle =
    hasStickyBar && isCompact ? { bottom: `${barOffsetPx}px` } : undefined;
  const panelStyle = !isMobile
    ? {
        bottom: `${panelBottomPx}px`,
        maxHeight: `min(560px, calc(100dvh - 120px), calc(100dvh - ${panelBottomPx + 16}px))`,
      }
    : undefined;

  return (
    <div data-testid="chat-widget" className="print:hidden">
      {/* public-figma-v4 R15.13 (Q12; design.md 6.6 [asumsi Task 12] (e)):
          closed, an outlined button (round 56 px, a 56 px pill with its text
          from 1024 px); open, a navy close button. */}
      {!launcherHidden && (
        <button
          ref={launcherRef}
          type="button"
          onClick={handleLauncherClick}
          aria-label={isOpen ? CHAT_CLOSE_ARIA_LABEL : CHAT_LAUNCHER_ARIA_LABEL}
          aria-expanded={isOpen}
          aria-controls={panelId}
          data-chat-launcher=""
          data-testid="chat-widget-toggle"
          style={launcherStyle}
          className={`fixed right-4 bottom-4 z-40 inline-flex h-14 w-14 items-center justify-center gap-2 rounded-full border-[1.5px] shadow-card transition-colors lg:right-6 lg:bottom-6 ${
            isOpen
              ? "border-navy bg-navy text-surface hover:bg-ink"
              : "border-primary bg-surface text-primary hover:bg-primary-soft hover:text-primary-strong lg:w-auto lg:px-5"
          }`}
        >
          {isOpen ? (
            <CloseIcon className="h-6 w-6 shrink-0" />
          ) : (
            <>
              <BotIcon className="h-6 w-6 shrink-0" />
              <span className="hidden text-[14px] leading-5 font-semibold whitespace-nowrap lg:inline">
                {CHAT_WIDGET_TITLE}
              </span>
            </>
          )}
        </button>
      )}

      {isOpen && (
        <div
          id={panelId}
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          data-chat-panel=""
          data-testid="chat-widget-panel"
          style={panelStyle}
          className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-surface md:inset-auto md:right-4 md:h-auto md:w-[380px] md:rounded-2xl md:border md:border-card-line md:shadow-[0_12px_32px_rgb(30_42_43/0.16)] lg:right-6"
        >
          {/* public-figma-v4 R15.1, R15.5: a blue header, a 40 px avatar on
              18% white, a white title and link, and a 44 px close button. */}
          <div
            data-testid="chat-widget-header"
            className="on-primary flex shrink-0 items-center justify-between gap-3 bg-primary px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.18] text-surface"
              >
                <BotIcon className="h-5 w-5 shrink-0" />
              </span>
              <h2 id={titleId} className="truncate text-[16px] leading-6 font-semibold text-surface">
                {CHAT_WIDGET_TITLE}
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {/* chatbot-conversation R1.9: always-present general link, not recorded (as "Tanya pengelola"). */}
              {whatsappUrl !== null && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="chat-manager-link"
                  className="inline-flex min-h-11 items-center rounded-md px-2 text-xs font-bold whitespace-nowrap text-surface underline underline-offset-2 transition-colors hover:decoration-2"
                >
                  {CHAT_MANAGER_LINK_LABEL}
                </a>
              )}
              <button
                type="button"
                onClick={closePanel}
                aria-label={CHAT_CLOSE_ARIA_LABEL}
                data-testid="chat-widget-close"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.18] text-surface transition-colors hover:bg-white/[0.3]"
              >
                <CloseIcon className="h-5 w-5 shrink-0" />
              </button>
            </div>
          </div>

          {/* public-redesign R13.3: the latest chatbot reply is announced; the
              list itself is not live, so user messages and pills are not read. */}
          <p aria-live="polite" aria-atomic="true" data-testid="chat-live-region" className="sr-only">
            {latestReplyText}
          </p>

          {/* R13.5: scrolling the messages never scrolls the page behind. */}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-page px-4 py-3">
            {/* R15.4: the greeting wraps at 360 px; the row stays a direct
                child of the scrolling list (design.md 6.6 [asumsi Task 12] (c)). */}
            <div data-testid="chat-greeting" className="flex items-start gap-2">
              <BotAvatar />
              <div
                className={`max-w-[85%] min-w-0 rounded-2xl rounded-tl-sm border border-card-line bg-surface px-3.5 py-2.5 text-ink ${BUBBLE_TEXT}`}
              >
                <p className="max-w-[70ch]">{CHAT_GREETING_MESSAGE}</p>
              </div>
            </div>

            {showInitialSuggestions &&
              (initialSuggestions === null ? (
                // R6.1: one row of placeholder pills while the warm-up runs;
                // nothing sits below it, so the greeting never moves.
                <div
                  data-testid="chat-suggestions-loading"
                  aria-busy="true"
                  aria-label={CHAT_SUGGESTIONS_LOADING_LABEL}
                  role="status"
                  className="flex h-11 gap-2 overflow-hidden"
                >
                  <span className="h-11 w-28 rounded-md bg-card-line" />
                  <span className="h-11 w-36 rounded-md bg-card-line" />
                  <span className="h-11 w-24 rounded-md bg-card-line" />
                </div>
              ) : (
                <SuggestionPills
                  suggestions={initialSuggestions}
                  disabled={isSending}
                  onPick={handleSuggestionPick}
                  singleRow
                />
              ))}

            {turns.length > 0 && (
              <ol
                aria-label="Riwayat percakapan chatbot"
                data-testid="chat-messages"
                className="space-y-3"
              >
                {turns.map((turn, index) => {
                  const fresh = index >= turnsAtOpen && index >= turns.length - 2;
                  if (turn.role === "user") {
                    return (
                      <li key={turn.id} data-chat-new={fresh || undefined} data-testid="chat-message-user" className="flex justify-end">
                        <div className={`max-w-[85%] min-w-0 rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-surface ${BUBBLE_TEXT}`}>
                          <p className="max-w-[70ch] whitespace-pre-wrap">{turn.content}</p>
                        </div>
                      </li>
                    );
                  }
                  const badge = chatReplyBadge(turn.replyType);
                  const badgeTone = chatReplyBadgeTone(turn.replyType);
                  const whatsappStyle = turn.suggestContact ? chatWhatsappStyle(turn.replyType, turn.partial) : "none";
                  const isLatest = lastTurn?.id === turn.id;
                  return (
                    <li
                      key={turn.id}
                      data-chat-new={fresh || undefined}
                      data-testid="chat-message-assistant"
                      data-reply-type={turn.replyType}
                      className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-2 gap-y-2"
                    >
                      <BotAvatar />
                      {/* The bubble stays the first div of the item (design.md 6.6 (b)). */}
                      <div
                        className={`col-start-2 row-start-1 max-w-[85%] min-w-0 space-y-2 justify-self-start rounded-2xl rounded-tl-sm border border-card-line bg-surface p-3.5 text-ink ${BUBBLE_TEXT}`}
                      >
                        {badge && (
                          <p
                            data-testid="chat-reply-badge"
                            className={`inline-flex rounded-full px-2 py-0.5 text-[12px] leading-4 font-semibold ${badgeTone ?? ""}`}
                          >
                            {badge}
                          </p>
                        )}
                        <p className="max-w-[70ch] whitespace-pre-wrap">{turn.content}</p>
                        {turn.roomCodes.length > 0 && (
                          <div data-testid="chat-room-links" className="space-y-1.5 pt-1">
                            <p className="text-xs font-bold text-ink-2">
                              {CHAT_RELATED_ROOMS_LABEL}
                            </p>
                            {/* R15.6 (Q2 A; design.md 6.6 [asumsi Task 13] (e)): one
                                card per code, with no photo, type, size, or price. */}
                            <div className="space-y-2">
                              {turn.roomCodes.map((code) => (
                                <Link
                                  key={code}
                                  href={`/kamar/${encodeURIComponent(code)}`}
                                  data-testid="chat-room-card"
                                  className="flex min-h-16 items-center gap-3 rounded-xl border border-transparent bg-page p-1.5 pr-3 text-ink transition-colors hover:border-primary"
                                >
                                  <span
                                    aria-hidden="true"
                                    className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[10px] bg-photo text-photo-ink"
                                  >
                                    <ImageIcon className="h-6 w-6 shrink-0" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-[15px] leading-[22px] font-semibold text-ink [overflow-wrap:anywhere]">
                                      Kamar <span translate="no">{code}</span>
                                    </span>
                                    <span className="block text-[12px] leading-4 font-medium text-primary-strong">
                                      {CHAT_ROOM_CARD_ACTION}
                                    </span>
                                  </span>
                                  <ChevronRightIcon className="h-5 w-5 shrink-0 text-ink-3" />
                                </Link>
                              ))}
                            </div>
                          </div>
                        )}
                        {turn.mapsUrl && (
                          <div className="pt-1">
                            <a
                              href={turn.mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-testid="chat-maps-link"
                              className="inline-flex min-h-11 items-center rounded-md border border-control-line bg-surface px-3 text-sm font-bold text-ink transition-colors hover:border-ink"
                            >
                              {CHAT_MAPS_LINK_LABEL}
                            </a>
                          </div>
                        )}
                        {whatsappStyle === "prominent" && (
                          <div className="pt-1">{renderWhatsappAction("prominent")}</div>
                        )}
                      </div>
                      {/* R4.6: pills only under the latest reply; for no_data and a
                          partial answer the WhatsApp option sits among them (R1.5, R18.2). */}
                      {isLatest && !isSending && (
                        <div className="col-start-2 min-w-0 empty:hidden">
                          <SuggestionPills
                            suggestions={turn.suggestions}
                            disabled={isSending}
                            onPick={handleSuggestionPick}
                            extra={whatsappStyle === "option" ? renderWhatsappAction("option") : null}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}

            {/* R15.12 (design.md 6.6 [asumsi Task 12] (i)): a chatbot bubble
                with three blue dots, still under reduced motion (globals.css). */}
            {isSending && (
              <div role="status" data-testid="chat-loading" className="flex items-start gap-2">
                <BotAvatar />
                <div className="inline-flex items-center gap-2.5 rounded-2xl rounded-tl-sm border border-card-line bg-surface px-3.5 py-2.5 text-sm font-medium text-ink-2">
                  <span aria-hidden="true" data-testid="chat-loading-dots" className="inline-flex items-center gap-1">
                    <span className="chat-dot h-1.5 w-1.5 rounded-full bg-primary" />
                    <span className="chat-dot h-1.5 w-1.5 rounded-full bg-primary" />
                    <span className="chat-dot h-1.5 w-1.5 rounded-full bg-primary" />
                  </span>
                  <span>{CHAT_LOADING_MESSAGE}</span>
                </div>
              </div>
            )}

            {/* R15.10, R15.11 (Q10; design.md 6.6 [asumsi Task 13] (c), (d)):
                the limit notice with a clock, a title, the server's message,
                and the general WhatsApp button; the input stays enabled. */}
            {requestError?.kind === "limit" && (
              <div
                role="alert"
                data-testid="chat-limit-notice"
                className="space-y-3 rounded-[14px] bg-unconfirmed-bg p-4"
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-unconfirmed-ink"
                  >
                    <ClockIcon className="h-5 w-5 shrink-0" />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p data-testid="chat-limit-title" className="text-[16px] leading-6 font-semibold text-unconfirmed-ink">
                      {CHAT_LIMIT_TITLE}
                    </p>
                    <p className={`text-[13px] leading-5 text-ink-2 ${BUBBLE_TEXT}`}>{requestError.message}</p>
                  </div>
                </div>
                <div>{renderWhatsappAction()}</div>
              </div>
            )}
            {requestError?.kind === "error" && (
              <div
                role="alert"
                data-testid="chat-error"
                className="space-y-3 rounded-2xl bg-error-bg p-3.5 text-sm text-error-ink"
              >
                <p className="font-bold">{requestError.message}</p>
                <div>{renderWhatsappAction()}</div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="shrink-0 space-y-2 border-t border-card-line bg-surface px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
            <form onSubmit={handleSubmit} noValidate className="space-y-1.5">
              <label htmlFor={inputId} className="sr-only">
                {CHAT_INPUT_LABEL}
              </label>
              <div className="flex items-end gap-2">
                <textarea
                  ref={inputRef}
                  id={inputId}
                  name="message"
                  autoComplete="off"
                  rows={1}
                  value={draft}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={CHAT_INPUT_PLACEHOLDER}
                  disabled={isSending}
                  data-testid="chat-input"
                  className="box-border min-h-12 flex-1 resize-none overflow-y-hidden rounded-3xl border border-control-line bg-page px-4 py-[11px] text-sm leading-6 text-ink placeholder:text-ink-3 focus:border-primary focus:ring-1 focus:ring-primary"
                />
                {/* R15.9 (Q9): pressable while empty, so the empty-message note
                    shows; soft while empty, blue with text, disabled only while
                    sending. */}
                <button
                  type="submit"
                  disabled={isSending}
                  aria-label={CHAT_SEND_ARIA_LABEL}
                  data-testid="chat-submit"
                  data-empty={draft.trim() === "" ? "true" : "false"}
                  className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-60 ${
                    draft.trim() === ""
                      ? "border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong"
                      : "bg-primary text-surface hover:bg-primary-strong"
                  }`}
                >
                  <SendIcon className="h-5 w-5 shrink-0" />
                </button>
              </div>
              {(showCharCounter || validationError) && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  {validationError ? (
                    <span
                      role="alert"
                      data-testid="chat-validation-error"
                      className="font-bold text-error-ink"
                    >
                      {validationError}
                    </span>
                  ) : (
                    <span />
                  )}
                  {showCharCounter && (
                    <span
                      data-testid="chat-char-counter"
                      className={isOverLimit ? "font-bold text-error-ink" : "text-ink-3"}
                    >
                      {charCount} / {CHAT_MESSAGE_LIMIT}
                    </span>
                  )}
                </div>
              )}
            </form>

            <details
              data-testid="chat-privacy-notice"
              className="text-[11px] leading-snug text-ink-3"
            >
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <span>{CHAT_PRIVACY_SHORT_NOTICE} </span>
                <span className="font-bold text-ink underline">
                  {CHAT_PRIVACY_INFO_LABEL}
                </span>
              </summary>
              <p
                data-testid="chat-privacy-detail"
                className="mt-1.5 rounded-xl border border-card-line bg-page px-3 py-2 text-xs leading-relaxed text-ink-2"
              >
                <span className="block max-w-[70ch]">{CHAT_PRIVACY_NOTICE}</span>
              </p>
            </details>
          </div>
        </div>
      )}
    </div>
  );
}
