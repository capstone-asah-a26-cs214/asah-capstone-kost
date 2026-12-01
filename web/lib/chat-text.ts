// Shared pure utilities and UI copy for the public chat widget (spec 11 R4 & R5).
// Unicode code point counting matches Zod 4.6.7 in web/lib/schemas/chat.ts (T48).

import { MAX_CHAT_HISTORY, MAX_CHAT_MESSAGE_LENGTH } from "@/lib/schemas/chat";

export type ChatQuickPrompt = {
  readonly label: string;
  readonly question: string;
};

export const CHAT_WIDGET_TITLE = "Tanya chatbot";
export const CHAT_GREETING_MESSAGE = "Halo kak, mau tanya apa soal kamar?";
export const CHAT_QUICK_PROMPTS: readonly ChatQuickPrompt[] = [
  { label: "Harga kamar", question: "Berapa harga kamar per bulan?" },
  { label: "Kamar tersedia", question: "Kamar mana saja yang masih tersedia?" },
  { label: "Fasilitas", question: "Apa saja fasilitas kamarnya?" },
  { label: "Lokasi", question: "Di mana lokasi kostnya?" },
];
export const CHAT_PRIVACY_SHORT_NOTICE =
  "Jangan tulis data pribadi. Diproses AI Google di luar Indonesia.";
export const CHAT_PRIVACY_INFO_LABEL = "Info";
export const CHAT_PRIVACY_NOTICE =
  "Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp.";
export const CHAT_LAUNCHER_ARIA_LABEL = "Buka chatbot";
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
export const CHAT_WHATSAPP_LABEL = "Hubungi pengelola lewat WhatsApp";
export const CHAT_RELATED_ROOMS_LABEL = "Kamar terkait:";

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
