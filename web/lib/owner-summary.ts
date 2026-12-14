// Monthly summary for the kost owner (spec owner-insights R1, R2.4, R2.5).
// Pure TypeScript with fixed WIB (+07:00) calendar arithmetic, no server or
// browser dependencies. No money: prices, payments, and bookkeeping are out
// of scope (R1.9).

import {
  addWibDaysTo,
  diffWibDays,
  eventsByRoomSorted,
  formatWibCalendarDate,
  formatWibMonthLabel,
  isRealIndicatorRoom,
  roomStateOn,
  summarizeTrafficWindow,
  toWibDateString,
  type ChatEventRecord,
  type ClickDaySourceRecord,
  type IndicatorRoom,
  type IndicatorStatusEvent,
  type VisitDayRecord,
} from "@/lib/business-indicators";
import { NEAREST_TOPIC_UNKNOWN_LABEL, REPLY_TYPE_LABELS } from "@/lib/chat-topics";
import { summarizeMaintenanceMonth, type MaintenanceMonthSummary } from "@/lib/maintenance-summary";
import { buildOwnerActionBrief, type OwnerActionBrief } from "@/lib/owner-action-brief";
import type { MaintenanceLog } from "@/lib/schemas/maintenance-log";
import { shownStatus } from "@/lib/room-format";
import type { RawSearchParams } from "@/lib/room-filter";
import type { TrafficSource } from "@/lib/traffic-source";

export const OWNER_SUMMARY_ROUTE = "/pengelola/ringkasan";
export const OWNER_SUMMARY_MONTH_PARAM = "bulan";
export const OWNER_SUMMARY_TITLE = "Ringkasan bulanan";
export const OWNER_SUMMARY_LINK_TEXT = "Ringkasan bulanan";
export const OWNER_SUMMARY_INVALID_MONTH_MESSAGE =
  "Bulan yang diminta tidak bisa dipakai, jadi yang ditampilkan bulan ini.";

const MONTH_PATTERN = /^(\d{4})-(\d{2})$/;

export type SummaryMonth = {
  // YYYY-MM (WIB).
  month: string;
  label: string;
  start: string;
  end: string;
  // The last day of the month, or today for the current month.
  referenceDay: string;
  isCurrent: boolean;
  invalidRequested: boolean;
  previous: string;
  next: string | null;
};

function shiftMonth(month: string, delta: number): string {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function lastDayOf(month: string): string {
  return addWibDaysTo(`${shiftMonth(month, 1)}-01`, -1);
}

function firstParam(raw: RawSearchParams | undefined, key: string): string | undefined {
  if (!raw || !Object.prototype.hasOwnProperty.call(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return undefined;
}

// R1.2: a valid YYYY-MM not after the current WIB month; anything else is the
// current month with invalidRequested set (an empty parameter is not invalid).
export function parseSummaryMonth(raw: RawSearchParams | undefined, now: Date = new Date()): SummaryMonth {
  const today = toWibDateString(now) as string;
  const current = today.slice(0, 7);
  const requested = firstParam(raw, OWNER_SUMMARY_MONTH_PARAM);
  let month = current;
  let invalidRequested = false;
  if (requested !== undefined && requested !== "") {
    const match = MONTH_PATTERN.exec(requested);
    const monthNumber = match ? Number(match[2]) : 0;
    const year = match ? Number(match[1]) : 0;
    if (match && monthNumber >= 1 && monthNumber <= 12 && year >= 2000 && requested <= current) {
      month = requested;
    } else {
      invalidRequested = true;
    }
  }
  const isCurrent = month === current;
  const end = lastDayOf(month);
  return {
    month,
    label: formatWibMonthLabel(month),
    start: `${month}-01`,
    end,
    referenceDay: isCurrent ? today : end,
    isCurrent,
    invalidRequested,
    previous: shiftMonth(month, -1),
    next: isCurrent ? null : shiftMonth(month, 1),
  };
}

export function summaryMonthHref(month: string): string {
  return `${OWNER_SUMMARY_ROUTE}?${OWNER_SUMMARY_MONTH_PARAM}=${month}`;
}

// R2.4, R2.5: whether the month lies before the official data start date.
export type TrialStatus = "unset" | "trial" | "partial" | "official";

export function trialStatusForMonth(month: Pick<SummaryMonth, "start" | "end">, officialDataFrom: string | null): TrialStatus {
  if (officialDataFrom === null) return "unset";
  if (month.end < officialDataFrom) return "trial";
  if (month.start < officialDataFrom) return "partial";
  return "official";
}

// CSV column masa_uji_coba (R2.6): "ya" before the date, "tidak" from it, ""
// when no date is set.
export function trialFlagForDay(dayWib: string | null, officialDataFrom: string | null): "ya" | "tidak" | "" {
  if (officialDataFrom === null || dayWib === null || dayWib === "") return "";
  return dayWib < officialDataFrom ? "ya" : "tidak";
}

export type LongestVacantRow = { code: string; days: number; since: string };

export type SummarySourceRow = { source: TrafficSource; label: string; visits: number; clicks: number };

export type SummaryReplyRow = { replyType: string | null; label: string; count: number };

export type OwnerSummary = {
  month: SummaryMonth;
  actionBrief: OwnerActionBrief;
  officialDataFrom: string | null;
  trial: TrialStatus;
  rooms: { counted: number; occupied: number; available: number; unconfirmed: number };
  movements: { moveIns: number; moveOuts: number };
  longestVacant: LongestVacantRow[];
  traffic: { rows: SummarySourceRow[]; totalVisits: number; totalClicks: number };
  chat: { total: number; rows: SummaryReplyRow[] };
  // spec maintenance-log R7.
  maintenance: MaintenanceMonthSummary;
};

export type OwnerSummaryInput = {
  rooms: readonly IndicatorRoom[];
  events: readonly IndicatorStatusEvent[];
  visitDays: readonly VisitDayRecord[];
  clickDays: readonly ClickDaySourceRecord[];
  chatEvents: readonly ChatEventRecord[];
  officialDataFrom: string | null;
  // Records reported or done in the month (maintenance-log R7.1).
  maintenanceLogs?: readonly MaintenanceLog[];
};

const MAX_LONGEST_VACANT = 3;

const REPLY_TYPE_ORDER = Object.keys(REPLY_TYPE_LABELS);

function inMonth(day: string | null, month: SummaryMonth): boolean {
  return day !== null && day >= month.start && day <= month.end;
}

export function computeOwnerSummary(input: OwnerSummaryInput, month: SummaryMonth): OwnerSummary {
  // R1.8: simulated rooms and simulated events never count.
  const realRooms = input.rooms.filter(isRealIndicatorRoom);
  const realCodes = new Set(realRooms.map((room) => room.code));
  const byRoom = eventsByRoomSorted(input.events);

  const rooms = { counted: 0, occupied: 0, available: 0, unconfirmed: 0 };
  const vacant: LongestVacantRow[] = [];
  for (const room of realRooms) {
    const state = roomStateOn(room, byRoom.get(room.code) ?? [], month.referenceDay);
    if (!state.counted) continue;
    rooms.counted += 1;
    if (state.status === "occupied") rooms.occupied += 1;
    else if (state.status === "available") {
      rooms.available += 1;
      if (state.vacantSince !== null) {
        vacant.push({
          code: room.code,
          since: state.vacantSince,
          days: Math.max(0, diffWibDays(state.vacantSince, month.referenceDay)),
        });
      }
    } else rooms.unconfirmed += 1;
  }
  vacant.sort((a, b) => (b.days !== a.days ? b.days - a.days : a.code < b.code ? -1 : a.code > b.code ? 1 : 0));

  // R1.4: status changes of real rooms in the month, counted per change.
  const movements = { moveIns: 0, moveOuts: 0 };
  for (const [code, events] of byRoom) {
    if (!realCodes.has(code)) continue;
    for (const event of events) {
      if (event.kind !== "status" || !inMonth(toWibDateString(event.at), month)) continue;
      const from = event.from === null ? null : shownStatus(event.from);
      const to = shownStatus(event.to);
      if (to === "occupied" && from !== "occupied") movements.moveIns += 1;
      else if (from === "occupied" && to !== "occupied") movements.moveOuts += 1;
    }
  }

  const traffic = summarizeTrafficWindow(
    input.visitDays.filter((record) => inMonth(record.day, month)),
    input.clickDays.filter((record) => inMonth(record.day, month)),
    { start: month.start, end: month.end, days: diffWibDays(month.start, month.end) + 1 },
  );

  const chatCounts = new Map<string | null, number>();
  let chatTotal = 0;
  for (const event of input.chatEvents) {
    if (!inMonth(event.day, month)) continue;
    const replyType =
      event.replyType && Object.prototype.hasOwnProperty.call(REPLY_TYPE_LABELS, event.replyType)
        ? event.replyType
        : null;
    chatCounts.set(replyType, (chatCounts.get(replyType) ?? 0) + 1);
    chatTotal += 1;
  }
  const chatRows: SummaryReplyRow[] = [...chatCounts.entries()]
    .map(([replyType, count]) => ({
      replyType,
      label: replyType === null ? NEAREST_TOPIC_UNKNOWN_LABEL : REPLY_TYPE_LABELS[replyType],
      count,
    }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      const orderA = a.replyType === null ? REPLY_TYPE_ORDER.length : REPLY_TYPE_ORDER.indexOf(a.replyType);
      const orderB = b.replyType === null ? REPLY_TYPE_ORDER.length : REPLY_TYPE_ORDER.indexOf(b.replyType);
      return orderA - orderB;
    });

  return {
    month,
    actionBrief: buildOwnerActionBrief(input, month, rooms, realCodes),
    officialDataFrom: input.officialDataFrom,
    trial: trialStatusForMonth(month, input.officialDataFrom),
    rooms,
    movements,
    longestVacant: vacant.slice(0, MAX_LONGEST_VACANT),
    traffic: {
      rows: traffic.bySource.map((row) => ({
        source: row.source,
        label: row.label,
        visits: row.visits,
        clicks: row.whatsappClicks,
      })),
      totalVisits: traffic.totalVisits,
      totalClicks: traffic.totalWhatsappClicks,
    },
    chat: { total: chatTotal, rows: chatRows },
    maintenance: summarizeMaintenanceMonth(input.maintenanceLogs ?? [], month),
  };
}

export function trialNote(summary: Pick<OwnerSummary, "trial" | "officialDataFrom">): string | null {
  if (summary.trial === "unset") {
    return "Tanggal mulai data resmi belum diisi. Isi di Profil kost supaya data masa uji coba bisa dibedakan.";
  }
  if (summary.officialDataFrom === null) return null;
  const date = formatWibCalendarDate(summary.officialDataFrom);
  if (summary.trial === "trial") return `Masa uji coba: seluruh bulan ini sebelum data resmi dimulai (${date}).`;
  if (summary.trial === "partial") return `Data sebelum ${date} adalah masa uji coba.`;
  return null;
}
