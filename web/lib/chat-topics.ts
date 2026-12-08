// Closed lists and Indonesian labels for the chatbot records shown to the
// manager (spec owner-insights R3, R4; contract 0.22). Pure module, shared by
// lib/server and the panel views.

import { FAQ_TOPIC_KEYS, faqTopicLabel, type FaqTopic } from "@/lib/schemas/faq";

export const CHAT_ANSWERS_ROUTE = "/pengelola/chatbot";
export const CHAT_ANSWERS_TITLE = "Riwayat jawaban chatbot";
export const CHAT_ANSWERS_LINK_TEXT = "Riwayat chatbot";
export const CHAT_ANSWERS_EMPTY_MESSAGE = "Belum ada jawaban chatbot yang tersimpan.";
export const CHAT_ANSWERS_NOTE =
  "Menampilkan 50 jawaban terakhir. Pertanyaan pengunjung tidak disimpan. Alamat, nomor telepon, email, nomor rekening, dan tautan peta di jawaban sudah disamarkan. Jawaban dihapus otomatis setelah sekitar 90 hari.";

export const NEAREST_TOPICS = [
  ...FAQ_TOPIC_KEYS.map((topic) => `faq:${topic}` as const),
  "shared_facility",
  "room",
  "location",
  "other",
] as const;

export type NearestTopic = `faq:${FaqTopic}` | "shared_facility" | "room" | "location" | "other";

const NEAREST_TOPIC_SET: ReadonlySet<string> = new Set(NEAREST_TOPICS);

// Anything outside the closed list (an older or newer kost-ml, a damaged
// document) is read as "not recorded".
export function normalizeNearestTopic(value: unknown): NearestTopic | null {
  return typeof value === "string" && NEAREST_TOPIC_SET.has(value) ? (value as NearestTopic) : null;
}

export const NEAREST_TOPIC_UNKNOWN_LABEL = "Tidak tercatat";

export function nearestTopicLabel(topic: NearestTopic | null): string {
  if (topic === null) return NEAREST_TOPIC_UNKNOWN_LABEL;
  if (topic.startsWith("faq:")) return `FAQ: ${faqTopicLabel(topic.slice(4) as FaqTopic)}`;
  if (topic === "shared_facility") return "Fasilitas bersama";
  if (topic === "room") return "Kamar (harga, fasilitas, ketersediaan)";
  if (topic === "location") return "Lokasi & kampus terdekat";
  return "Lainnya";
}

export const REPLY_TYPE_LABELS: Readonly<Record<string, string>> = {
  greeting: "Sapaan",
  thanks: "Terima kasih",
  smalltalk: "Obrolan ringan",
  answer: "Dijawab",
  clarify: "Minta penjelasan",
  no_data: "Belum ada info",
  out_of_scope: "Di luar cakupan",
  handoff: "Dialihkan ke pengelola",
  fallback: "Gangguan teknis",
  location: "Lokasi",
};

export function replyTypeLabel(replyType: string | null): string {
  return replyType !== null && Object.prototype.hasOwnProperty.call(REPLY_TYPE_LABELS, replyType)
    ? REPLY_TYPE_LABELS[replyType]
    : NEAREST_TOPIC_UNKNOWN_LABEL;
}

export const ANSWER_PATH_LABELS: Readonly<Record<string, string>> = {
  retrieval: "Dari data dan FAQ (Gemini)",
  keyword: "Dari kata kunci FAQ (Gemini)",
  computed: "Dari hitungan kamar (Gemini)",
  fallback: "Jawaban tetap (tanpa Gemini)",
};

export function answerPathLabel(answerPath: string | null): string {
  return answerPath !== null && Object.prototype.hasOwnProperty.call(ANSWER_PATH_LABELS, answerPath)
    ? ANSWER_PATH_LABELS[answerPath]
    : NEAREST_TOPIC_UNKNOWN_LABEL;
}
