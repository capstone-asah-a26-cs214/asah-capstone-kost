import { diffWibDays, summarizeTrafficWindow, summarizeUnansweredTopics } from "@/lib/business-indicators";
import type { OwnerSummaryInput, SummaryMonth } from "@/lib/owner-summary";
import { isCalendarDate } from "@/lib/schemas/kost-profile";
import { OPEN_MAINTENANCE_STATUSES, SHARED_LOCATION, type MaintenanceLog } from "@/lib/schemas/maintenance-log";

export type OwnerActionPeriod =
  | { state: "unset" }
  | { state: "trial" }
  | { state: "official"; start: string; end: string; partial: boolean };

// The monthly recap still covers the calendar month. For actions, include
// official days only, up to the same WIB day used to reconstruct the rooms.
export function ownerActionPeriod(
  month: Pick<SummaryMonth, "start" | "referenceDay">,
  officialDataFrom: string | null,
): OwnerActionPeriod {
  if (!officialDataFrom || !isCalendarDate(officialDataFrom)) return { state: "unset" };
  if (officialDataFrom > month.referenceDay) return { state: "trial" };
  const partial = officialDataFrom > month.start;
  return {
    state: "official",
    start: partial ? officialDataFrom : month.start,
    end: month.referenceDay,
    partial,
  };
}

type ActionEvidence = Pick<OwnerSummaryInput, "officialDataFrom" | "chatEvents" | "visitDays" | "clickDays"> & {
  maintenanceLogs?: readonly Pick<MaintenanceLog, "location" | "id" | "reportedDay" | "status" | "doneDay">[];
};

export type OwnerAction = {
  kind: "maintenance" | "unconfirmed" | "promotion" | "faq" | "visitsWithoutClicks";
  count: number;
};

export type OwnerActionBrief = OwnerActionPeriod & { actions: OwnerAction[] };

export function buildOwnerActionBrief(
  input: ActionEvidence,
  month: SummaryMonth,
  rooms: { available: number; unconfirmed: number },
  realCodes: ReadonlySet<string>,
): OwnerActionBrief {
  const period = ownerActionPeriod(month, input.officialDataFrom);
  if (period.state !== "official") return { ...period, actions: [] };

  const { start, end } = period;
  const included = (day: string) => day >= start && day <= end && isCalendarDate(day);

  // The two queries can describe different reports. Only count a new
  // report if it was still open on the reference day, once per ID.
  const pending = new Set<string>();
  for (const log of input.maintenanceLogs ?? []) {
    if (!included(log.reportedDay)) continue;
    if (log.location !== SHARED_LOCATION && !realCodes.has(log.location)) continue;
    const doneLater = log.status === "done" && log.doneDay !== null &&
      isCalendarDate(log.doneDay) && log.doneDay > end;
    if (OPEN_MAINTENANCE_STATUSES.includes(log.status) || doneLater) pending.add(log.id);
  }
  const unanswered = summarizeUnansweredTopics(input.chatEvents.filter((event) => included(event.day)))
    .reduce((total, row) => total + row.total, 0);
  let visitsWithoutClicks = 0;
  if (unanswered === 0) {
    const traffic = summarizeTrafficWindow(
      input.visitDays.filter((row) => included(row.day)),
      input.clickDays.filter((row) => included(row.day)),
      { start, end, days: diffWibDays(start, end) + 1 },
    );
    if (traffic.totalWhatsappClicks === 0) visitsWithoutClicks = traffic.totalVisits;
  }
  return { ...period, actions: selectOwnerActions({ ...rooms, pending: pending.size, unanswered, visitsWithoutClicks }) };
}

// The same rules can illustrate a fictional month without passing a simulated
// room into computeOwnerSummary or fabricating an official start date.
export function selectOwnerActions(counts: {
  pending: number; unconfirmed: number; available: number; unanswered: number; visitsWithoutClicks: number;
}): OwnerAction[] {
  const actions: OwnerAction[] = [];
  if (counts.pending > 0) actions.push({ kind: "maintenance", count: counts.pending });
  else if (counts.unconfirmed > 0) actions.push({ kind: "unconfirmed", count: counts.unconfirmed });
  if (counts.available > 0) actions.push({ kind: "promotion", count: counts.available });
  if (counts.unanswered > 0) actions.push({ kind: "faq", count: counts.unanswered });
  else if (counts.visitsWithoutClicks > 0) actions.push({ kind: "visitsWithoutClicks", count: counts.visitsWithoutClicks });
  return actions;
}

export function ownerActionText(action: OwnerAction, isCurrent: boolean): string {
  const count = action.count.toLocaleString("id-ID");
  switch (action.kind) {
    case "maintenance":
      return `Periksa tindak lanjut ${count} laporan yang belum tercatat selesai.`;
    case "unconfirmed":
      return `Pastikan kembali status ${count} kamar yang belum terkonfirmasi.`;
    case "promotion":
      return isCurrent
        ? `Cek kesiapan ${count} kamar tersedia di Bagikan sebelum promosi.`
        : `Cek ulang ketersediaan ${count} kamar yang saat itu kosong di Bagikan sebelum promosi.`;
    case "faq":
      return `Tinjau informasi kamar dan FAQ. Ada ${count} pertanyaan yang belum terjawab tuntas atau dialihkan.`;
    case "visitsWithoutClicks":
      return `Periksa foto dan ajakan menghubungi. Empat sumber mencatat ${count} kunjungan dan 0 klik WhatsApp.`;
  }
}
