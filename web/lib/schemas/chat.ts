import { z } from "zod";

// Body of POST /api/chat (requirement 13.1 to 13.3, docs/api-contract.md
// section 2.2). Field names follow the contract. Shared by the chat widget
// (spec model-service-chatbot) and the route.
//
// Lengths count Unicode code points, which is how Zod 4.6.7 measures a
// string (node_modules/zod/v4/core/checks.js, $ZodCheckMaxLength), not
// String.length ([turunan] T48). The maxlength attribute of a browser text
// box counts UTF-16 code units, where an emoji is two, so a box with
// maxlength="500" can never send more than the server accepts.

export const MAX_CHAT_MESSAGE_LENGTH = 500;
export const MAX_CHAT_HISTORY = 6;
export const MAX_CHAT_CONTENT_LENGTH = 500;
export const CHAT_ROLES = ["user", "assistant"] as const;

export type ChatRole = (typeof CHAT_ROLES)[number];

function typeError(missing: string, wrong: string) {
  return (issue: { input?: unknown }) => (issue.input === undefined ? missing : wrong);
}

const messageSchema = z
  .string({ error: typeError("Tulis pertanyaan lebih dulu.", "Pertanyaan harus berupa teks.") })
  .trim()
  .min(1, "Tulis pertanyaan lebih dulu.")
  .max(
    MAX_CHAT_MESSAGE_LENGTH,
    `Pertanyaan paling panjang ${MAX_CHAT_MESSAGE_LENGTH} karakter. Persingkat pertanyaannya.`,
  );

const historyEntrySchema = z.strictObject(
  {
    role: z.enum(CHAT_ROLES, { error: "Peran pesan di riwayat hanya boleh user atau assistant." }),
    content: z
      .string({ error: "Isi pesan di riwayat harus berupa teks." })
      .max(
        MAX_CHAT_CONTENT_LENGTH,
        `Isi pesan di riwayat paling panjang ${MAX_CHAT_CONTENT_LENGTH} karakter.`,
      ),
  },
  { error: "Setiap entri riwayat harus berisi role dan content." },
);

export const chatRequestSchema = z.strictObject(
  {
    message: messageSchema,
    history: z
      .array(historyEntrySchema, { error: "Riwayat percakapan harus berupa daftar." })
      .max(MAX_CHAT_HISTORY, `Riwayat percakapan paling banyak ${MAX_CHAT_HISTORY} pesan.`)
      .optional(),
  },
  { error: "Isi permintaan harus berupa objek dengan message dan, bila perlu, history." },
);

export type ChatRequest = z.output<typeof chatRequestSchema>;
export type ChatHistoryEntry = z.output<typeof historyEntrySchema>;
