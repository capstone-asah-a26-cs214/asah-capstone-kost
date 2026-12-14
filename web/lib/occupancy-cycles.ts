import {
  addWibDaysTo, diffWibDays, eventsByRoomSorted, isRealIndicatorRoom, roomStateOn, toWibDateString,
  type IndicatorRoom, type IndicatorStatusEvent,
} from "@/lib/business-indicators";
import { isCalendarDate } from "@/lib/schemas/kost-profile";
import { MAINTENANCE_CATEGORY_KEYS, type MaintenanceLog } from "@/lib/schemas/maintenance-log";
import type { RoomStatus } from "@/lib/schemas/room";

export const CYCLES_URL = "/pengelola/indikator?siklus=1";
export const CYCLES_TITLE = "Siklus pengisian ulang kamar";

type CycleRoom = IndicatorRoom & { createdAt: string | null };
type Report = Pick<MaintenanceLog, "location" | "category" | "reportedDay">;
type Period = { start: string; end: string; yearDays: number; trial: boolean };
type Observation = { day: string; status: RoomStatus | null; changes: number };

export function cycleWindow(now: Date, official: string | null): Period | null {
  const today = toWibDateString(now);
  if (!today || (official !== null && (!isCalendarDate(official) || official >= today))) return null;
  const previous = String(Number(today.slice(0, 4)) - 1) + today.slice(4);
  const anniversary = isCalendarDate(previous) ? previous : previous.slice(0, 8) + "28";
  return {
    start: official && official > anniversary ? official : anniversary,
    end: addWibDaysTo(today, -1),
    yearDays: diffWibDays(anniversary, today),
    trial: official === null,
  };
}

// Only a completed occupied → available → occupied sequence can contribute
// to the median. A gap resets both the left boundary and the running length.
export function summarizeCycleDays(days: readonly Observation[], logs: readonly Report[]) {
  const observed = new Set<string>();
  let available = 0, unconfirmed = 0, ongoing = 0;
  let occupiedBefore = false;
  const reviewDays: string[] = [];
  const completed: number[] = [];
  for (const { day, status, changes } of days) {
    if (status !== null) {
      observed.add(day);
      if (changes >= 2) reviewDays.push(day);
    }
    if (status === "available") {
      available++;
      ongoing++;
      continue;
    }
    if (status === "unconfirmed") unconfirmed++;
    if (status === "occupied" && occupiedBefore && ongoing > 0) completed.push(ongoing);
    occupiedBefore = status === "occupied";
    ongoing = 0;
  }
  completed.sort((a, b) => a - b);
  const mid = Math.floor(completed.length / 2);
  const median = completed.length === 0 ? null : completed.length % 2 === 0
    ? (completed[mid - 1] + completed[mid]) / 2 : completed[mid];
  const reports = logs.filter((item) => observed.has(item.reportedDay));
  const repeated = MAINTENANCE_CATEGORY_KEYS.map((category) => ({
    category, count: reports.filter((item) => item.category === category).length,
  })).filter((item) => item.count >= 2);
  return {
    observed: observed.size, available, unconfirmed, cycles: completed.length, median, ongoing,
    ongoingTruncated: ongoing > 0 && !occupiedBefore, reviewDays, reports: reports.length, repeated,
  };
}

function observations(room: CycleRoom, events: IndicatorStatusEvent[], period: Period): Observation[] {
  const changes = new Map<string, number>();
  const boundary = new Set([period.start, toWibDateString(room.createdAt), toWibDateString(room.statusUpdatedAt)]);
  const created = toWibDateString(room.createdAt);
  // A simulated event can invalidate a previous real run. Resume only at a
  // later real status observation. Never carry its state into the next day.
  const validity = new Map<string, boolean>();
  let recorded = true;
  const real = eventsByRoomSorted(events).get(room.code) ?? [];
  for (const event of events) {
    const date = toWibDateString(event.at);
    if (!date) continue;
    boundary.add(date);
    if (event.isSimulated || event.kind === "status") {
      if (date < period.start) recorded = !event.isSimulated;
      else validity.set(date, !event.isSimulated);
    }
    if (event.kind === "status" && !event.isSimulated && event.from !== event.to) {
      changes.set(date, (changes.get(date) ?? 0) + 1);
    }
  }
  const days: Observation[] = [];
  let status: RoomStatus | null = null;
  for (let day = period.start; day <= period.end; day = addWibDaysTo(day, 1)) {
    if (boundary.has(day)) {
      recorded = validity.get(day) ?? recorded;
      const state = roomStateOn(room, real, day);
      status = recorded && state.counted && (!created || created <= day) ? state.status : null;
    }
    days.push({ day, status, changes: changes.get(day) ?? 0 });
  }
  return days;
}

export function roomCycles(
  rooms: readonly CycleRoom[],
  events: readonly IndicatorStatusEvent[],
  logs: readonly Report[],
  period: Period,
) {
  const sorted = events.filter((event) => toWibDateString(event.at) !== null)
    .sort((a, b) => (a.at ?? "").localeCompare(b.at ?? "") || a.id.localeCompare(b.id));
  return rooms.filter((room) =>
    room.isActive && room.verificationStatus === "verified" && isRealIndicatorRoom(room),
  ).map((room) => {
    const ownEvents = sorted.filter((event) => event.roomCode === room.code &&
      (!room.createdAt || (event.at ?? "") >= room.createdAt));
    const days = observations(room, ownEvents, period);
    const stats = summarizeCycleDays(days, logs.filter((log) => log.location === room.code));
    return {
      ...stats, code: room.code, first: days.find((day) => day.status !== null)?.day ?? null,
      annual: !period.trial && stats.observed === period.yearDays && stats.unconfirmed === 0,
    };
  }).sort((a, b) => b.repeated.length - a.repeated.length || b.cycles - a.cycles ||
    b.available - a.available || a.code.localeCompare(b.code, "id"));
}

export type CycleSummary = ReturnType<typeof roomCycles>[number];
