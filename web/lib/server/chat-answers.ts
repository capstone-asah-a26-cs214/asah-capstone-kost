import "server-only";

import { redactChatAnswer } from "@/lib/chat-answer-redact";
import type { PublicFaqEntry } from "@/lib/schemas/faq";
import { wibDate } from "./day";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// Same cap as contract 0.22 source_ids; kept here so this module does not
// import the kost-ml client (ml-boundary test, 14.9).
const MAX_SOURCE_IDS = 10;

// History of chatbot ANSWERS (spec owner-insights R4, keputusan pemilik repo
// 8 Desember 2026, contract 0.22). Each document stores ONLY the masked
// answer text, reply type, answer path, source ids, WIB day, createdAt, and
// expiresAt (createdAt + 90 days, for the Firestore TTL policy) — NEVER the
// visitor's question, history, suggestions, map link, visitor ID, cookie, IP
// address, or user agent. Security rules deny all client access.

export const CHAT_ANSWERS_COLLECTION = "chatAnswers";
export const CHAT_ANSWER_RETENTION_DAYS = 90;
export const RECENT_CHAT_ANSWERS_LIMIT = 50;

const DAY_MS = 24 * 60 * 60 * 1000;
const VALID_ANSWER_PATHS: ReadonlySet<string> = new Set(["retrieval", "keyword", "computed", "fallback"]);
const FAQ_SOURCE = /^faq-(\d{2,})$/;

export type ChatAnswerInput = {
  text: string;
  replyType: string;
  answerPath: string | null;
  // Chunk ids from kost-ml (contract 0.22 source_ids).
  sourceIds: readonly string[];
};

export type ChatAnswerRecord = {
  id: string;
  text: string;
  replyType: string | null;
  answerPath: string | null;
  sourceIds: string[];
  day: string;
  createdAt: string | null;
};

// R4.4: faq-NN is the 1-based position in the FAQ list sent to kost-ml; it
// becomes faq:<faqEntries document id>. Other ids stay. At most 10.
export function chatAnswerSourceIds(
  sourceIds: readonly string[] | undefined,
  sentFaq: readonly PublicFaqEntry[],
): string[] {
  const ids: string[] = [];
  for (const sourceId of sourceIds ?? []) {
    const match = FAQ_SOURCE.exec(sourceId);
    const entry = match ? sentFaq[Number(match[1]) - 1] : undefined;
    const id = match ? (entry ? `faq:${entry.id}` : null) : sourceId;
    if (id !== null && !ids.includes(id)) ids.push(id);
    if (ids.length === MAX_SOURCE_IDS) break;
  }
  return ids;
}

export async function recordChatAnswer(
  input: ChatAnswerInput,
  address: string | null,
  now: Date = new Date(),
): Promise<void> {
  const doc = {
    text: redactChatAnswer(input.text, address),
    replyType: input.replyType,
    answerPath: input.answerPath !== null && VALID_ANSWER_PATHS.has(input.answerPath) ? input.answerPath : null,
    sourceIds: input.sourceIds.slice(0, MAX_SOURCE_IDS),
    day: wibDate(now),
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(new Date(now.getTime() + CHAT_ANSWER_RETENTION_DAYS * DAY_MS)),
  };
  await firestoreWrite(() => getDb().collection(CHAT_ANSWERS_COLLECTION).add(doc));
}

// R4.6: never throws and never logs the text.
export async function recordChatAnswerSafe(
  input: ChatAnswerInput,
  address: string | null,
  now: Date = new Date(),
): Promise<void> {
  try {
    await recordChatAnswer(input, address, now);
  } catch {
    console.error("Chat answer not recorded.");
  }
}

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

// R4.7: the latest answers, newest first (single-field order on createdAt).
export async function listRecentChatAnswers(limit: number = RECENT_CHAT_ANSWERS_LIMIT): Promise<ChatAnswerRecord[]> {
  const snapshot = await firestoreRead(() =>
    getDb().collection(CHAT_ANSWERS_COLLECTION).orderBy("createdAt", "desc").limit(limit).get(),
  );
  const records: ChatAnswerRecord[] = [];
  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (typeof data.text !== "string") continue;
    records.push({
      id: doc.id,
      text: data.text,
      replyType: typeof data.replyType === "string" ? data.replyType : null,
      answerPath: typeof data.answerPath === "string" ? data.answerPath : null,
      sourceIds: Array.isArray(data.sourceIds)
        ? data.sourceIds.filter((item: unknown): item is string => typeof item === "string").slice(0, MAX_SOURCE_IDS)
        : [],
      day: typeof data.day === "string" ? data.day : "",
      createdAt: toIso(data.createdAt),
    });
  }
  return records;
}
