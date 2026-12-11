// Shared pure utilities and UI copy for the public chat widget (spec 11 R4 & R5).
// Unicode code point counting matches Zod 4.6.7 in web/lib/schemas/chat.ts (T48).

import { MAX_CHAT_HISTORY, MAX_CHAT_MESSAGE_LENGTH } from "@/lib/schemas/chat";

export const CHAT_WIDGET_TITLE = "Tanya chatbot";
export const CHAT_GREETING_MESSAGE = "Halo kak, mau tanya apa soal kamar?";

// Spec chatbot-conversation (contract 0.11). The static quick prompts are
// gone: the pills come from kost-ml, first through POST /api/chat/warmup,
// then with every answer, and only name topics that have data (R4, R6).
export const CHAT_SUGGESTIONS_LABEL = "Pertanyaan yang bisa dipilih";
export const CHAT_SUGGESTIONS_LOADING_LABEL = "Memuat pertanyaan yang bisa dipilih";
// R6.4: one warm-up per 30 seconds per tab; the last pills are reused meanwhile.
export const CHAT_WARMUP_INTERVAL_MS = 30_000;
export const CHAT_MAX_SUGGESTIONS = 4;
export const CHAT_MAX_SUGGESTION_LENGTH = 40;

export const CHAT_REPLY_TYPES = [
  "greeting",
  "thanks",
  "smalltalk",
  "answer",
  "clarify",
  "no_data",
  "out_of_scope",
  "handoff",
  "fallback",
  // Contract 0.15 (chatbot-conversation R14): the address, with a map button.
  "location",
] as const;
export type ChatReplyType = (typeof CHAT_REPLY_TYPES)[number];

// R14.4: the map button under a location reply. Same label as the location card.
export const CHAT_MAPS_LINK_LABEL = "Buka di Google Maps";

// The map link of a location reply: only an https URL, only for "location".
export function chatMapsUrl(replyType: ChatReplyType, value: unknown): string | null {
  if (replyType !== "location" || typeof value !== "string") return null;
  return value.startsWith("https://") ? value : null;
}

// A reply type the widget does not know is shown as a fallback.
export function normalizeChatReplyType(value: unknown): ChatReplyType {
  return typeof value === "string" && (CHAT_REPLY_TYPES as readonly string[]).includes(value)
    ? (value as ChatReplyType)
    : "fallback";
}

// Suggestions from the API, kept only when they are short non-empty strings.
export function cleanChatSuggestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const kept: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (!text || Array.from(text).length > CHAT_MAX_SUGGESTION_LENGTH || kept.includes(text)) continue;
    kept.push(text);
    if (kept.length === CHAT_MAX_SUGGESTIONS) break;
  }
  return kept;
}

// How the WhatsApp button shows under a reply (R1.2, R1.5, R1.6, R3.4):
// none for small talk, answers, clarifications, and refusals; one option
// among the pills for no_data and (contract 0.16) a partial answer;
// prominent for handoff and fallback.
export type ChatWhatsappStyle = "none" | "option" | "prominent";

export function chatWhatsappStyle(replyType: ChatReplyType, partial = false): ChatWhatsappStyle {
  if (replyType === "no_data") return "option";
  if (replyType === "answer" && partial) return "option";
  if (replyType === "handoff" || replyType === "fallback") return "prominent";
  return "none";
}

// The small label above a reply; none for small talk and answers.
export function chatReplyBadge(replyType: ChatReplyType): string | null {
  switch (replyType) {
    case "clarify":
      return CHAT_CLARIFICATION_BADGE;
    case "no_data":
      return CHAT_NO_DATA_BADGE;
    case "out_of_scope":
      return CHAT_OUT_OF_SCOPE_BADGE;
    case "handoff":
      return CHAT_HANDOFF_BADGE;
    case "fallback":
      return CHAT_FALLBACK_BADGE;
    default:
      return null;
  }
}

// public-figma-v4 R15.10 (Q10; design.md 6.6 [asumsi Task 13] (a), (b)): the
// two limit codes of POST /api/chat (contract 2.2), both daily limits, share
// one notice title; the notice body stays the server's error.message.
export const CHAT_LIMIT_TITLE = "Batas chat hari ini tercapai";
export const CHAT_LIMIT_CODES: readonly string[] = ["RATE_LIMITED", "CHAT_DAILY_LIMIT_REACHED"];

export type ChatErrorKind = "limit" | "error";

// "limit" only for a 429 with one of the two codes; any other failure,
// a 429 without a known code included, stays the plain error box.
export function chatErrorKind(status: number | null, code: unknown): ChatErrorKind {
  return status === 429 && typeof code === "string" && CHAT_LIMIT_CODES.includes(code) ? "limit" : "error";
}

// public-figma-v4 R15.1 (design.md 3.1, 6.6 [asumsi Task 12] (f)): the
// colour pair of each badge, display only. "Perlu pengelola" takes the
// unconfirmed pair; "Info belum tersedia" and "Di luar topik" the light
// slate pair; "Klarifikasi" and "Jawaban cadangan" the light blue pair.
export function chatReplyBadgeTone(replyType: ChatReplyType): string | null {
  switch (replyType) {
    case "handoff":
      return "bg-unconfirmed-bg text-unconfirmed-ink";
    case "no_data":
    case "out_of_scope":
      return "bg-occupied-soft-bg text-occupied-soft-ink";
    case "clarify":
    case "fallback":
      return "bg-primary-soft text-primary-strong";
    default:
      return null;
  }
}
export const CHAT_PRIVACY_SHORT_NOTICE =
  "Jangan tulis data pribadi. Diproses AI Google di luar Indonesia.";
export const CHAT_PRIVACY_INFO_LABEL = "Info";
export const CHAT_PRIVACY_NOTICE =
  "Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp.";
// Owner's request of 11 December 2026 (WCAG 2.5.3, Lighthouse
// label-content-name-mismatch): the closed launcher shows "Tanya chatbot"
// from 1024 px, so its accessible name is that same text at every width.
// Was "Buka chatbot".
export const CHAT_LAUNCHER_ARIA_LABEL = CHAT_WIDGET_TITLE;
export const CHAT_CLOSE_ARIA_LABEL = "Tutup chatbot";
export const CHAT_ROOM_TRIGGER_LABEL = "Tanya chatbot soal kamar ini";
export const OPEN_CHATBOT_EVENT = "kost:open-chatbot";
export const CHAT_OPEN_LABEL = "Buka";
export const CHAT_CLOSE_LABEL = "Tutup";
export const CHAT_INPUT_LABEL = "Tulis pertanyaan tentang kamar";
export const CHAT_INPUT_PLACEHOLDER = "Tulis pertanyaan…";
export const CHAT_SEND_ARIA_LABEL = "Kirim";
export const CHAT_LOADING_MESSAGE = "Sedang menyiapkan jawaban…";
export const CHAT_EMPTY_MESSAGE_ERROR = "Tulis pertanyaan lebih dulu.";
export const CHAT_TOO_LONG_ERROR = `Pertanyaan paling panjang ${MAX_CHAT_MESSAGE_LENGTH} karakter. Persingkat pertanyaannya.`;
export const CHAT_NETWORK_ERROR =
  "Sambungan terganggu. Periksa koneksi lalu coba kirim lagi, atau hubungi pengelola lewat WhatsApp.";
export const CHAT_FALLBACK_BADGE = "Jawaban cadangan";
export const CHAT_CLARIFICATION_BADGE = "Klarifikasi";
export const CHAT_NO_DATA_BADGE = "Info belum tersedia";
export const CHAT_OUT_OF_SCOPE_BADGE = "Di luar topik";
export const CHAT_HANDOFF_BADGE = "Perlu pengelola";
export const CHAT_WHATSAPP_LABEL = "Hubungi pengelola lewat WhatsApp";
export const CHAT_WHATSAPP_OPTION_LABEL = "Tanya pengelola via WhatsApp";
// chatbot-conversation R1.9 (round 2): small link in the widget header, general template, not recorded.
export const CHAT_MANAGER_LINK_LABEL = "Chat pengelola";
export const CHAT_RELATED_ROOMS_LABEL = "Kamar terkait:";
// public-figma-v4 R15.6 (Q2 A): the action line of a related-room card.
export const CHAT_ROOM_CARD_ACTION = "Lihat kamar";

export const CHAT_HISTORY_LIMIT = MAX_CHAT_HISTORY;
export const CHAT_MESSAGE_LIMIT = MAX_CHAT_MESSAGE_LENGTH;
export const CHAT_COUNTER_VISIBLE_AT = 400;

// Counts Unicode code points after trimming edges, identical to server-side Zod 4.6.7 (T48).
export function countUnicodeCodePoints(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Array.from(trimmed).length;
}

export function validateChatDraft(text: string): { ok: true; trimmed: string; count: number } | { ok: false; error: string; count: number } {
  const trimmed = text.trim();
  const count = countUnicodeCodePoints(text);
  if (count === 0) {
    return { ok: false, error: CHAT_EMPTY_MESSAGE_ERROR, count: 0 };
  }
  if (count > MAX_CHAT_MESSAGE_LENGTH) {
    return { ok: false, error: CHAT_TOO_LONG_ERROR, count };
  }
  return { ok: true, trimmed, count };
}
