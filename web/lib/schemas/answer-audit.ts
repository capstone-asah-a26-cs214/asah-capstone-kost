import { z } from "zod";
import { MAX_CHAT_ANSWER_LENGTH } from "@/lib/chat-answer-redact";
import { FACILITY_KEYS } from "./facilities";
import { MAX_FAQ_ANSWER_LENGTH } from "./faq";
import { ROOM_CODE_MAX_LENGTH, ROOM_CODE_PATTERN, ROOM_STATUSES } from "./room";

export const auditSourceSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("faq"),
    topic: z.enum(["hewan", "jam_malam"]),
    text: z.string().trim().min(1).max(MAX_FAQ_ANSWER_LENGTH),
  }),
  z.strictObject({
    kind: z.literal("room"),
    code: z.string().max(ROOM_CODE_MAX_LENGTH).regex(ROOM_CODE_PATTERN),
    status: z.enum(ROOM_STATUSES),
    monthly_price: z.number().int().nonnegative().nullable(),
    has_ac: z.boolean(),
    facilities: z.array(z.enum(FACILITY_KEYS)).max(11).refine((keys) => new Set(keys).size === keys.length),
  }),
]);

export const auditItemsSchema = z.array(z.strictObject({
  answer: z.string().trim().min(1).refine((text) => Array.from(text).length <= MAX_CHAT_ANSWER_LENGTH),
  sources: z.array(auditSourceSchema).min(1).max(10),
})).min(1).max(50);

const resultSchema = z.union([
  z.strictObject({
    label: z.literal("insufficient"),
    topic: z.null(),
    source_index: z.null(),
  }),
  z.strictObject({
    label: z.enum(["review", "consistent"]),
    topic: z.enum(["pets", "curfew", "status", "price", "facility"]),
    source_index: z.number().int().min(0).max(9),
  }),
]);

export type AuditSource = z.infer<typeof auditSourceSchema>;
export type AuditItem = z.infer<typeof auditItemsSchema>[number];
export type AuditResult = z.infer<typeof resultSchema>;

export function readAuditResults(items: AuditItem[], response: unknown): AuditResult[] | null {
  const parsed = z.strictObject({ results: z.array(resultSchema).length(items.length) }).safeParse(response);
  if (!parsed.success) return null;
  const { results } = parsed.data;
  for (const [index, result] of results.entries()) {
    if (result.label === "insufficient") continue;
    const source = items[index].sources[result.source_index];
    if (!source) return null;
    if (source.kind === "faq") {
      if (result.topic !== (source.topic === "hewan" ? "pets" : "curfew")) return null;
    } else if (result.topic === "pets" || result.topic === "curfew" ||
      (result.topic === "price" && source.monthly_price === null)) {
      return null;
    }
  }
  return results;
}
