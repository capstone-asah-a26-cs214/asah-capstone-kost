import { z } from "zod";
import type { FieldError } from "./errors";

// Shared FAQ schema, closed topic list, constants, and pure helpers
// (spec kost-faq, keputusan pemilik repo 2 Desember 2026).
// Pure module without lib/server imports so forms, actions, pages, scripts,
// and tests share the exact rules and labels.

export const FAQ_PANEL_ROUTE = "/pengelola/faq";
export const FAQ_PUBLIC_ROUTE = "/biaya-dan-aturan";

export const FAQ_PANEL_TITLE = "FAQ & aturan kost";
export const FAQ_PANEL_LINK_TEXT = "FAQ & aturan";
export const FAQ_PUBLIC_TITLE = "Biaya & aturan kost";
export const FAQ_PUBLIC_LINK_LABEL = "Lihat biaya & aturan kost";
export const FAQ_ADD_BUTTON_LABEL = "Tambah FAQ";
export const FAQ_SAVE_EDIT_LABEL = "Simpan perubahan FAQ";
export const FAQ_CREATED_MESSAGE = "FAQ tersimpan sebagai draf.";
export const FAQ_UPDATED_MESSAGE = "Perubahan FAQ tersimpan.";
export const FAQ_VERIFIED_MESSAGE = "FAQ ditandai terverifikasi dan tampil di halaman publik.";
export const FAQ_UNVERIFIED_MESSAGE = "FAQ dikembalikan ke draf dan tidak tampil di halaman publik.";
export const FAQ_DEACTIVATED_MESSAGE = "FAQ dinonaktifkan dan tidak tampil di halaman publik.";
export const FAQ_REACTIVATED_MESSAGE = "FAQ diaktifkan kembali.";
export const FAQ_VERIFY_BUTTON_LABEL = "Tandai terverifikasi";
export const FAQ_UNVERIFY_BUTTON_LABEL = "Kembalikan ke draf";
export const FAQ_DEACTIVATE_BUTTON_LABEL = "Nonaktifkan";
export const FAQ_REACTIVATE_BUTTON_LABEL = "Aktifkan kembali";
export const FAQ_PUBLIC_EMPTY_MESSAGE =
  "Informasi biaya dan aturan kost belum tersedia saat ini. Silakan tanyakan langsung ke pengelola lewat WhatsApp.";

export const MAX_FAQ_QUESTION_LENGTH = 200;
export const MAX_FAQ_ANSWER_LENGTH = 600;
export const MAX_FAQ_SOURCE_NOTE_LENGTH = 200;
export const MAX_CHAT_FAQ_ENTRIES = 30;

export const FAQ_TOPIC_OPTIONS = [
  { key: "jenis_kost", label: "Jenis kost" },
  { key: "sekamar_berdua", label: "Sekamar berdua" },
  { key: "jam_malam", label: "Jam malam" },
  { key: "tamu", label: "Tamu" },
  { key: "merokok", label: "Merokok" },
  { key: "hewan", label: "Hewan peliharaan" },
  { key: "survei", label: "Survei kamar" },
  { key: "akses", label: "Akses jalan" },
  { key: "pembayaran", label: "Pembayaran" },
  { key: "jaminan", label: "Jaminan" },
  { key: "fasilitas", label: "Fasilitas" },
  { key: "keamanan", label: "Keamanan" },
  { key: "layanan", label: "Layanan pengelola" },
  { key: "listrik", label: "Listrik" },
  { key: "lainnya", label: "Lainnya" },
] as const;

export type FaqTopic = (typeof FAQ_TOPIC_OPTIONS)[number]["key"];
export const FAQ_TOPIC_KEYS = FAQ_TOPIC_OPTIONS.map((option) => option.key) as [
  FaqTopic,
  ...FaqTopic[],
];

const TOPIC_LABEL_MAP: Readonly<Record<FaqTopic, string>> = Object.fromEntries(
  FAQ_TOPIC_OPTIONS.map((option) => [option.key, option.label]),
) as Record<FaqTopic, string>;

const TOPIC_ORDER_MAP: Readonly<Record<FaqTopic, number>> = Object.fromEntries(
  FAQ_TOPIC_OPTIONS.map((option, index) => [option.key, index]),
) as Record<FaqTopic, number>;

export function faqTopicLabel(topic: FaqTopic): string {
  return TOPIC_LABEL_MAP[topic];
}

export function isFaqTopic(value: unknown): value is FaqTopic {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(TOPIC_LABEL_MAP, value);
}

export const FAQ_STATUSES = ["draft", "verified"] as const;
export type FaqStatus = (typeof FAQ_STATUSES)[number];

export const FAQ_STATUS_LABELS: Readonly<Record<FaqStatus, string>> = {
  draft: "Draf",
  verified: "Terverifikasi",
};

const OBJECT_ERROR = "Data FAQ harus dikirim sebagai objek.";

export const faqIdSchema = z
  .string({ error: "ID FAQ harus berupa teks." })
  .trim()
  .min(1, "ID FAQ wajib diisi.")
  .max(128, "ID FAQ tidak sah.")
  .refine((value) => !value.includes("/"), "ID FAQ tidak sah.");

export const faqTopicSchema = z.enum(FAQ_TOPIC_KEYS, {
  error: "Pilih topik FAQ dari daftar yang tersedia.",
});

export const faqQuestionSchema = z
  .string({ error: "Pertanyaan FAQ harus berupa teks." })
  .trim()
  .min(1, "Pertanyaan FAQ wajib diisi.")
  .max(MAX_FAQ_QUESTION_LENGTH, `Pertanyaan FAQ paling panjang ${MAX_FAQ_QUESTION_LENGTH} karakter.`);

export const faqAnswerSchema = z
  .string({ error: "Jawaban FAQ harus berupa teks." })
  .trim()
  .min(1, "Jawaban FAQ wajib diisi.")
  .max(MAX_FAQ_ANSWER_LENGTH, `Jawaban FAQ paling panjang ${MAX_FAQ_ANSWER_LENGTH} karakter.`);

export const faqSourceNoteSchema = z
  .string({ error: "Catatan sumber harus berupa teks." })
  .trim()
  .max(MAX_FAQ_SOURCE_NOTE_LENGTH, `Catatan sumber paling panjang ${MAX_FAQ_SOURCE_NOTE_LENGTH} karakter.`);

export const faqStatusSchema = z.enum(FAQ_STATUSES, {
  error: "Status verifikasi FAQ harus draf atau terverifikasi.",
});

export const faqCreateSchema = z.strictObject(
  {
    topic: faqTopicSchema,
    question: faqQuestionSchema,
    answer: faqAnswerSchema,
    sourceNote: faqSourceNoteSchema.default(""),
  },
  { error: OBJECT_ERROR },
);

export const faqSeedCreateSchema = z.strictObject(
  {
    topic: faqTopicSchema,
    question: faqQuestionSchema,
    answer: faqAnswerSchema,
    status: faqStatusSchema,
    active: z.boolean({ error: "Status aktif FAQ harus berupa ya atau tidak." }),
    sourceNote: faqSourceNoteSchema.default(""),
  },
  { error: OBJECT_ERROR },
);

export const faqUpdateActionSchema = z.strictObject(
  {
    id: faqIdSchema,
    topic: faqTopicSchema,
    question: faqQuestionSchema,
    answer: faqAnswerSchema,
    sourceNote: faqSourceNoteSchema.default(""),
  },
  { error: OBJECT_ERROR },
);

export const faqVerificationActionSchema = z.strictObject(
  {
    id: faqIdSchema,
    status: faqStatusSchema,
  },
  { error: OBJECT_ERROR },
);

export const faqActiveActionSchema = z.strictObject(
  {
    id: faqIdSchema,
    active: z.boolean({ error: "Status aktif FAQ harus berupa ya atau tidak." }),
  },
  { error: OBJECT_ERROR },
);

export type FaqCreateInput = z.output<typeof faqCreateSchema>;
export type FaqSeedCreateInput = z.output<typeof faqSeedCreateSchema>;
export type FaqUpdateInput = z.output<typeof faqUpdateActionSchema>;

export type AdminFaqEntry = {
  id: string;
  topic: FaqTopic;
  question: string;
  answer: string;
  status: FaqStatus;
  active: boolean;
  sourceNote: string;
  updatedAt: string | null;
};

export type PublicFaqEntry = {
  id: string;
  topic: FaqTopic;
  question: string;
  answer: string;
};

export type FaqTopicGroup<T extends { topic: FaqTopic }> = {
  topic: FaqTopic;
  label: string;
  entries: T[];
};

export function normalizeFaqKey(topic: FaqTopic, question: string): string {
  const normalizedQuestion = question.trim().toLowerCase().replace(/\s+/g, " ");
  return `${topic}::${normalizedQuestion}`;
}

export function sortFaqEntries<T extends { id: string; topic: FaqTopic; question: string }>(
  entries: readonly T[],
): T[] {
  return [...entries].sort((a, b) => {
    const orderDiff = TOPIC_ORDER_MAP[a.topic] - TOPIC_ORDER_MAP[b.topic];
    if (orderDiff !== 0) return orderDiff;
    const questionDiff = a.question.localeCompare(b.question, "id-ID", { sensitivity: "base" });
    if (questionDiff !== 0) return questionDiff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function groupFaqByTopic<T extends { id: string; topic: FaqTopic; question: string }>(
  entries: readonly T[],
): FaqTopicGroup<T>[] {
  const sorted = sortFaqEntries(entries);
  const byTopic = new Map<FaqTopic, T[]>();
  for (const entry of sorted) {
    const bucket = byTopic.get(entry.topic);
    if (bucket) bucket.push(entry);
    else byTopic.set(entry.topic, [entry]);
  }
  const groups: FaqTopicGroup<T>[] = [];
  for (const option of FAQ_TOPIC_OPTIONS) {
    const list = byTopic.get(option.key);
    if (list && list.length > 0) {
      groups.push({ topic: option.key, label: option.label, entries: list });
    }
  }
  return groups;
}

export function firstFaqFieldError(errors: readonly FieldError[] | undefined, field: string): string | null {
  if (!errors) return null;
  const hit = errors.find((item) => item.field === field);
  return hit ? hit.message : null;
}
