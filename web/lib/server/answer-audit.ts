import "server-only";

import { redactChatAnswer } from "@/lib/chat-answer-redact";
import { formatMonthlyPrice, isSimulatedRoom, ROOM_STATUS_LABELS } from "@/lib/room-format";
import { auditSourceSchema, type AuditItem, type AuditResult, type AuditSource } from "@/lib/schemas/answer-audit";
import { facilityLabel } from "@/lib/schemas/facilities";
import type { AdminFaqEntry } from "@/lib/schemas/faq";
import { RECENT_CHAT_ANSWERS_LIMIT, type ChatAnswerRecord } from "./chat-answers";
import { getConfig } from "./config";
import { AppError } from "./errors";
import { listAdminFaqEntries } from "./faq";
import { auditKostMlAnswers } from "./ml-client";
import { listAdminRooms, type AdminRoom } from "./rooms";

type Evidence = { label: "consistent" | "review"; title: string; detail: string };
export type AnswerCheck = Evidence | { label: "historical" | "insufficient" | "unavailable" };
export type AnswerAudit = { rows: AnswerCheck[]; unavailable: boolean };

function availableAt(updatedAt: string | null, createdAt: string | null): boolean {
  return !!updatedAt && !!createdAt && Date.parse(updatedAt) <= Date.parse(createdAt);
}

function explain(result: AuditResult, item: AuditItem): AnswerCheck {
  if (result.label === "insufficient") return { label: "insufficient" };
  const fact = item.sources[result.source_index];
  if (fact.kind === "faq") {
    return {
      label: result.label,
      title: fact.topic === "hewan" ? "FAQ hewan peliharaan" : "FAQ jam malam",
      detail: fact.text,
    };
  }
  const title = `Kamar ${fact.code}`;
  if (result.topic === "price") {
    return { label: result.label, title, detail: formatMonthlyPrice(fact.monthly_price) };
  }
  if (result.topic === "status") {
    return { label: result.label, title, detail: ROOM_STATUS_LABELS[fact.status] };
  }
  const facilities = [fact.has_ac ? "AC" : "Tanpa AC", ...fact.facilities.map(facilityLabel)];
  return { label: result.label, title, detail: facilities.join(", ") };
}

type Selected = AuditItem | { label: "historical" | "insufficient" };

// Match the source ids recorded with the answer, never the nearest current
// topic or the position of a FAQ in a newer list.
function selectItem(
  answer: ChatAnswerRecord,
  faq: Map<string, AdminFaqEntry>,
  rooms: Map<string, AdminRoom>,
  address: string,
): Selected {
  const unknown = { label: "historical" } as const;
  if (!answer.sourceIds.length || !answer.createdAt) return unknown;
  const sources: AuditSource[] = [];
  for (const id of answer.sourceIds) {
    if (id.startsWith("faq:")) {
      const entry = faq.get(id.slice(4));
      if (!entry?.active || entry.status !== "verified" || !availableAt(entry.updatedAt, answer.createdAt)) {
        return unknown;
      }
      if (entry.topic === "hewan" || entry.topic === "jam_malam") {
        const source = auditSourceSchema.safeParse({
          kind: "faq", topic: entry.topic, text: redactChatAnswer(entry.answer, address),
        });
        if (!source.success) return unknown;
        sources.push(source.data);
      }
    } else {
      const room = rooms.get(id);
      if (!room?.isActive || room.verificationStatus !== "verified" || isSimulatedRoom(room) ||
          !availableAt(room.updatedAt, answer.createdAt) ||
          (room.statusUpdatedAt !== null && !availableAt(room.statusUpdatedAt, answer.createdAt))) return unknown;
      const source = auditSourceSchema.safeParse({
        kind: "room", code: room.code, status: room.status, monthly_price: room.monthlyPrice,
        has_ac: room.hasAc, facilities: room.facilities,
      });
      if (!source.success) return unknown;
      sources.push(source.data);
    }
  }
  const text = redactChatAnswer(answer.text, address).trim();
  return sources.length && text ? { answer: text, sources } : { label: "insufficient" };
}

export async function auditAnswers(answers: readonly ChatAnswerRecord[]): Promise<AnswerAudit> {
  if (!answers.length) return { rows: [], unavailable: false };
  const recent = answers.slice(0, RECENT_CHAT_ANSWERS_LIMIT);
  const ids = new Set(recent.flatMap((answer) => answer.sourceIds));
  const faqIds = [...ids].filter((id) => id.startsWith("faq:"));
  const needsRooms = [...ids].some((id) => /^[A-Z0-9-]{1,20}$/.test(id));
  let entries: AdminFaqEntry[];
  let data: AdminRoom[];
  try {
    [entries, data] = await Promise.all([
      faqIds.length ? listAdminFaqEntries() : [],
      needsRooms ? listAdminRooms() : [],
    ]);
  } catch (error) {
    if (!(error instanceof AppError && error.code === "SERVICE_UNAVAILABLE")) throw error;
    return { rows: recent.map(() => ({ label: "unavailable" })), unavailable: true };
  }
  const faq = new Map(entries.map((entry) => [entry.id, entry]));
  const rooms = new Map(data.map((room) => [room.code, room]));
  const address = getConfig().kostAddress;
  const selected = recent.map((answer) => selectItem(answer, faq, rooms, address));
  const items = selected.filter((item): item is AuditItem => "sources" in item);
  const results = items.length ? await auditKostMlAnswers(items) : [];
  let index = 0;
  const rows = selected.map((item): AnswerCheck => {
    if ("label" in item) return item;
    if (!results) return { label: "unavailable" };
    return explain(results[index++], item);
  });
  return { rows, unavailable: results === null };
}
