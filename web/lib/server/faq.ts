import "server-only";

import { toFieldErrors } from "@/lib/schemas/errors";
import {
  type AdminFaqEntry,
  faqActiveActionSchema,
  faqCreateSchema,
  faqSeedCreateSchema,
  faqUpdateActionSchema,
  faqVerificationActionSchema,
  isFaqTopic,
  type PublicFaqEntry,
  sortFaqEntries,
} from "@/lib/schemas/faq";
import { AppError } from "./errors";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// Repository for Firestore collection `faqEntries` (spec kost-faq,
// keputusan pemilik repo 2 Desember 2026). No composite index required:
// reads the small collection once and filters/sorts deterministically in memory.
// Never deletes documents; deactivation sets active = false.

export const FAQ_ENTRIES_COLLECTION = "faqEntries";

export const INVALID_FAQ_MESSAGE =
  "Data FAQ belum lengkap atau tidak sah. Perbaiki kolom yang ditandai.";
export const FAQ_NOT_FOUND_MESSAGE = "Entri FAQ tidak ditemukan.";

function faqCollection() {
  return getDb().collection(FAQ_ENTRIES_COLLECTION);
}

function faqRef(id: string) {
  return faqCollection().doc(id);
}

function toIsoString(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function toAdminFaqEntry(id: string, data: Record<string, unknown> | undefined): AdminFaqEntry | null {
  if (!data) return null;
  if (!isFaqTopic(data.topic)) return null;
  if (typeof data.question !== "string" || typeof data.answer !== "string") return null;
  const question = data.question.trim();
  const answer = data.answer.trim();
  if (!question || !answer) return null;
  const status = data.status === "verified" ? "verified" : "draft";
  const active = data.active === true;
  const sourceNote = typeof data.sourceNote === "string" ? data.sourceNote.trim() : "";
  return {
    id,
    topic: data.topic,
    question,
    answer,
    status,
    active,
    sourceNote,
    updatedAt: toIsoString(data.updatedAt),
  };
}

// Reads all FAQ entries for the manager panel or seed script, deterministically sorted.
export async function listAdminFaqEntries(): Promise<AdminFaqEntry[]> {
  const snapshot = await firestoreRead(() => faqCollection().get());
  const entries: AdminFaqEntry[] = [];
  for (const doc of snapshot.docs) {
    const parsed = toAdminFaqEntry(doc.id, doc.data());
    if (parsed) entries.push(parsed);
  }
  return sortFaqEntries(entries);
}

// Reads only verified and active FAQ entries for /biaya-dan-aturan and POST /api/chat.
// Uses strict allowlist projection (never exposes draft, inactive, or sourceNote).
export async function listPublicFaqEntries(): Promise<PublicFaqEntry[]> {
  const all = await listAdminFaqEntries();
  return all
    .filter((entry) => entry.status === "verified" && entry.active)
    .map(({ id, topic, question, answer }) => ({ id, topic, question, answer }));
}

// Creates a new FAQ entry from the manager panel (starts as draft, active: true).
export async function createFaqEntry(input: unknown): Promise<{ id: string }> {
  const parsed = faqCreateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_FAQ_MESSAGE, toFieldErrors(parsed.error));
  }
  const ref = faqCollection().doc();
  const now = serverTimestamp();
  await firestoreWrite(() =>
    ref.create({
      topic: parsed.data.topic,
      question: parsed.data.question,
      answer: parsed.data.answer,
      status: "draft",
      active: true,
      sourceNote: parsed.data.sourceNote,
      updatedAt: now,
    }),
  );
  return { id: ref.id };
}

// Creates an FAQ entry with explicit status/active from the one-time interview seed script.
export async function createFaqEntryFromSeed(input: unknown): Promise<{ id: string }> {
  const parsed = faqSeedCreateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_FAQ_MESSAGE, toFieldErrors(parsed.error));
  }
  const ref = faqCollection().doc();
  const now = serverTimestamp();
  await firestoreWrite(() =>
    ref.create({
      topic: parsed.data.topic,
      question: parsed.data.question,
      answer: parsed.data.answer,
      status: parsed.data.status,
      active: parsed.data.active,
      sourceNote: parsed.data.sourceNote,
      updatedAt: now,
    }),
  );
  return { id: ref.id };
}

// Updates topic, question, answer, and sourceNote of an existing FAQ entry.
export async function updateFaqEntry(input: unknown): Promise<{ id: string }> {
  const parsed = faqUpdateActionSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_FAQ_MESSAGE, toFieldErrors(parsed.error));
  }
  const { id, topic, question, answer, sourceNote } = parsed.data;
  const ref = faqRef(id);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", FAQ_NOT_FOUND_MESSAGE);
      transaction.update(ref, {
        topic,
        question,
        answer,
        sourceNote,
        updatedAt: serverTimestamp(),
      });
    }),
  );
  return { id };
}

// Marks an FAQ entry verified or returns it to draft.
export async function setFaqVerification(input: unknown): Promise<{ id: string }> {
  const parsed = faqVerificationActionSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_FAQ_MESSAGE, toFieldErrors(parsed.error));
  }
  const { id, status } = parsed.data;
  const ref = faqRef(id);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", FAQ_NOT_FOUND_MESSAGE);
      transaction.update(ref, {
        status,
        updatedAt: serverTimestamp(),
      });
    }),
  );
  return { id };
}

// Deactivates or reactivates an FAQ entry without deleting the document.
export async function setFaqActive(input: unknown): Promise<{ id: string }> {
  const parsed = faqActiveActionSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_FAQ_MESSAGE, toFieldErrors(parsed.error));
  }
  const { id, active } = parsed.data;
  const ref = faqRef(id);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!snapshot.exists) throw new AppError("NOT_FOUND", FAQ_NOT_FOUND_MESSAGE);
      transaction.update(ref, {
        active,
        updatedAt: serverTimestamp(),
      });
    }),
  );
  return { id };
}
