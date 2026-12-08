import "server-only";

import type { ChatEventAnswerPath, ChatEventRecord, ChatEventGeneratedBy } from "@/lib/business-indicators";
import { normalizeNearestTopic } from "@/lib/chat-topics";
import { dayWindow, type DayWindow, wibDate } from "./day";
import { getDb, serverTimestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// Metadata-only chatbot outcome log (spec 11 R7, owner decision 1 Dec 2026).
// Each document stores ONLY WIB day, intent, isConfident, generatedBy,
// fallbackReason, roomCodesCount, answerPath (chatbot-rag R4.2, contract 0.10),
// replyType (chatbot-conversation R7.2, contract 0.11), partial (R18.4,
// contract 0.16), nearestTopic (owner-insights R3.3, contract 0.22: a closed
// category, never text), and createdAt — NEVER
// message text, reply text, history, suggestions, visitor ID, cookie, IP
// address, or user agent.
//
// Security rules deny all client access. The 30-day read uses a single-field
// range query on `day` so no Firestore composite index is required.

export const CHAT_EVENTS_COLLECTION = "chatEvents";

export type ChatEventInput = {
  intent: string | null;
  isConfident: boolean | null;
  generatedBy: ChatEventGeneratedBy;
  fallbackReason: string | null;
  roomCodesCount: number;
  // retrieval | keyword | fallback; null when kost-ml did not send it.
  answerPath: ChatEventAnswerPath | null;
  // Contract 0.11 reply type; anything outside the list is stored as null.
  replyType?: string | null;
  // Contract 0.16 partial-answer flag (chatbot-conversation R18.4); null when not given.
  partial?: boolean | null;
  // Contract 0.22 nearest topic; anything outside the closed list is stored as null.
  nearestTopic?: string | null;
};

const VALID_ANSWER_PATHS: ReadonlySet<string> = new Set(["retrieval", "keyword", "computed", "fallback"]);

function normalizeAnswerPath(value: unknown): ChatEventAnswerPath | null {
  return typeof value === "string" && VALID_ANSWER_PATHS.has(value) ? (value as ChatEventAnswerPath) : null;
}

const VALID_REPLY_TYPES: ReadonlySet<string> = new Set([
  "greeting",
  "thanks",
  "smalltalk",
  "answer",
  "clarify",
  "no_data",
  "out_of_scope",
  "handoff",
  "fallback",
  // Contract 0.15 (chatbot-conversation R14.6): the type only, never the address.
  "location",
]);

function normalizeReplyType(value: unknown): string | null {
  return typeof value === "string" && VALID_REPLY_TYPES.has(value) ? value : null;
}

const VALID_GENERATED_BY: ReadonlySet<string> = new Set([
  "generative",
  "static_faq",
  "web_fallback",
]);

function normalizeCount(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export async function recordChatEvent(
  input: ChatEventInput,
  now: Date = new Date(),
): Promise<void> {
  const doc = {
    day: wibDate(now),
    intent: typeof input.intent === "string" && input.intent.trim() ? input.intent.trim() : null,
    isConfident: typeof input.isConfident === "boolean" ? input.isConfident : null,
    generatedBy: input.generatedBy,
    fallbackReason: input.fallbackReason ?? null,
    roomCodesCount: normalizeCount(input.roomCodesCount),
    answerPath: normalizeAnswerPath(input.answerPath),
    replyType: normalizeReplyType(input.replyType),
    partial: typeof input.partial === "boolean" ? input.partial : null,
    nearestTopic: normalizeNearestTopic(input.nearestTopic),
    createdAt: serverTimestamp(),
  };
  await firestoreWrite(() => getDb().collection(CHAT_EVENTS_COLLECTION).add(doc));
}

// Fail-safe wrapper used by POST /api/chat (R7.3): never throws and never logs
// message text, reply text, or visitor ID.
export async function recordChatEventSafe(
  input: ChatEventInput,
  now: Date = new Date(),
): Promise<void> {
  try {
    await recordChatEvent(input, now);
  } catch {
    console.error("Chat event not recorded.");
  }
}

function toChatEventRecord(data: Record<string, unknown> | undefined): ChatEventRecord | null {
  if (!data || typeof data.day !== "string") return null;
  const generatedByRaw = typeof data.generatedBy === "string" ? data.generatedBy : "";
  const generatedBy: ChatEventGeneratedBy = VALID_GENERATED_BY.has(generatedByRaw)
    ? (generatedByRaw as ChatEventGeneratedBy)
    : "web_fallback";
  return {
    day: data.day,
    intent: typeof data.intent === "string" && data.intent.trim() ? data.intent.trim() : null,
    isConfident: typeof data.isConfident === "boolean" ? data.isConfident : null,
    generatedBy,
    fallbackReason: typeof data.fallbackReason === "string" ? data.fallbackReason : null,
    roomCodesCount: normalizeCount(data.roomCodesCount),
    // Events written before contract 0.10 have no answerPath.
    answerPath: normalizeAnswerPath(data.answerPath),
    // Events written before contract 0.11 have no replyType.
    replyType: normalizeReplyType(data.replyType),
    // Events written before contract 0.16 have no partial.
    partial: typeof data.partial === "boolean" ? data.partial : null,
    // Events written before contract 0.22 have no nearestTopic.
    nearestTopic: normalizeNearestTopic(data.nearestTopic),
  };
}

// Reads chatbot metadata events across the last 30 WIB days using a single-field
// range filter on `day` (no composite index required, R7.4).
export async function listChatEventsWindow(
  now: Date = new Date(),
): Promise<{ window: DayWindow; records: ChatEventRecord[] }> {
  const window = dayWindow(now);
  return { window, records: await listChatEventsForDays(window.start, window.end) };
}

// owner-insights R1.7: the events of WIB days start..end (YYYY-MM-DD, both
// included), with the same single-field range query on `day`.
export async function listChatEventsForDays(start: string, end: string): Promise<ChatEventRecord[]> {
  const snapshot = await firestoreRead(() =>
    getDb().collection(CHAT_EVENTS_COLLECTION).where("day", ">=", start).where("day", "<=", end).get(),
  );
  const records: ChatEventRecord[] = [];
  for (const doc of snapshot.docs) {
    const parsed = toChatEventRecord(doc.data());
    if (parsed) records.push(parsed);
  }
  return records;
}
