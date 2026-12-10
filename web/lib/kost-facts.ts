import { ELECTRICITY_FACT_TEXT } from "@/lib/catalog-hero-text";
import type { FaqTopic, PublicFaqEntry } from "@/lib/schemas/faq";

// public-figma-v4 R10 (design.md 7.2): the facts of "Kenapa di sini" on / and
// "Yang perlu diketahui" on a room page come only from the public kost
// profile (electricityIncluded) and verified, active FAQ entries. No fact is
// written in the code: a topic without an entry gives no item (R10.3), and
// the one fixed title is the electricity text the opening already uses
// (R10.5), shown only when the profile says electricity is included.

export type KostFact = { topic: FaqTopic; title: string; body: string };

// Beranda: deposit, curfew, electricity, security.
export const HOME_FACT_TOPICS = ["jaminan", "jam_malam", "listrik", "keamanan"] as const satisfies readonly FaqTopic[];

// Room page (Task 11): electricity, deposit, payment (moving in mid-month),
// sharing a room. Payment and sharing show only with a verified entry (R10.4).
export const ROOM_FACT_TOPICS = ["listrik", "jaminan", "pembayaran", "sekamar_berdua"] as const satisfies readonly FaqTopic[];

// One fact per topic, in the given order. `entries` are the public entries
// (verified and active) in the order of /biaya-dan-aturan; the first entry of
// a topic is used. Title from the question, body from the answer (Q3).
export function pickKostFacts(
  topics: readonly FaqTopic[],
  entries: readonly PublicFaqEntry[],
  electricityIncluded: boolean,
): KostFact[] {
  const facts: KostFact[] = [];
  for (const topic of topics) {
    const entry = entries.find((candidate) => candidate.topic === topic);
    if (topic === "listrik" && electricityIncluded) {
      facts.push({ topic, title: ELECTRICITY_FACT_TEXT, body: entry?.answer ?? "" });
      continue;
    }
    if (entry) facts.push({ topic, title: entry.question, body: entry.answer });
  }
  return facts;
}
