import {
  addWibDaysTo,
  diffWibDays,
  safeCount,
  summarizeTrafficWindow,
  toWibDateString,
  type ClickDaySourceRecord,
  type TrafficSourceRow,
  type VisitDayRecord,
} from "@/lib/business-indicators";
import { isCalendarDate } from "@/lib/schemas/kost-profile";
import type { TrafficSource } from "@/lib/traffic-source";

const PERIOD_DAYS = 28;
const REQUIRED_DAYS = 2 * PERIOD_DAYS;

type ChannelPeriod = { start: string; end: string; days: number };

export type ReadyChannelPeriods = {
  state: "ready";
  previous: ChannelPeriod;
  recent: ChannelPeriod;
};

export type ChannelPeriods =
  | { state: "unset" }
  | { state: "waiting"; availableFrom: string }
  | ReadyChannelPeriods;

export function firstComparisonDay(start: string | null, today: string): string | null {
  if (!start || !isCalendarDate(start) || !isCalendarDate(today) || start > today) return null;
  return addWibDaysTo(start, REQUIRED_DAYS);
}

// Today is part of the existing 30-day recap but is still in progress. Use
// the two complete four-week periods ending yesterday for this comparison.
export function channelPeriods(now: Date, officialDataFrom: string | null): ChannelPeriods {
  const today = toWibDateString(now);
  const availableFrom = today && firstComparisonDay(officialDataFrom, today);
  if (!today || !availableFrom) return { state: "unset" };
  if (availableFrom > today) return { state: "waiting", availableFrom };
  const start = addWibDaysTo(today, -REQUIRED_DAYS);

  const recentStart = addWibDaysTo(today, -PERIOD_DAYS);
  return {
    state: "ready",
    previous: { start, end: addWibDaysTo(recentStart, -1), days: PERIOD_DAYS },
    recent: { start: recentStart, end: addWibDaysTo(today, -1), days: PERIOD_DAYS },
  };
}

// The 30-day recap already covers the last day of the previous period,
// the entire recent period and today, even on days with no document.
export function additionalChannelDays(periods: ReadyChannelPeriods, recapStart: string): string[] {
  const start = periods.previous.start;
  return Array.from({ length: diffWibDays(start, recapStart) }, (_, index) => addWibDaysTo(start, index));
}

export type ChannelMetrics = Pick<TrafficSourceRow, "visits" | "whatsappClicks" | "clicksPerVisit"> & {
  recordedDays: number;
};

export type ChannelChange = {
  source: TrafficSource;
  label: string;
  previous: ChannelMetrics;
  recent: ChannelMetrics;
  visitDelta: number;
  clickDelta: number;
  suggestion: "checkPoster" | "reviewListing" | "shareLink" | null;
};

export type ChannelComparison = ReadyChannelPeriods & { rows: ChannelChange[] };
export type ChannelInsights =
  | Exclude<ChannelPeriods, ReadyChannelPeriods>
  | { state: "failed" }
  | ChannelComparison;

// Only validated, consecutive days from the demo snapshot. No profile date
// or current clock is supplied to this comparison.
export function compareDemoDays(days: readonly {
  is_simulated: true; day: string; visits: Record<TrafficSource, number>; clicks: Record<TrafficSource, number>;
}[]): ChannelComparison | null {
  if (days.length !== REQUIRED_DAYS) return null;
  return compareChannels(
    {
      state: "ready",
      previous: { start: days[0].day, end: days[PERIOD_DAYS - 1].day, days: PERIOD_DAYS },
      recent: { start: days[PERIOD_DAYS].day, end: days[REQUIRED_DAYS - 1].day, days: PERIOD_DAYS },
    },
    days.map(({ day, visits }) => ({ day, sources: visits, pages: {}, rooms: {}, filters: {} })),
    days.map(({ day, clicks }) => ({ day, bySource: clicks })),
  );
}

// Each collection stores a single aggregate per WIB day. Combining two
// batches must never count an overlapping document or today's partial data.
function periodRecords<T extends { day: string }>(records: readonly T[], period: ChannelPeriod): T[] {
  const unique = new Map<string, T>();
  for (const record of records) {
    if (record.day >= period.start && record.day <= period.end && isCalendarDate(record.day)) {
      unique.set(record.day, record);
    }
  }
  return [...unique.values()];
}

function summarizePeriod(
  period: ChannelPeriod,
  visitDays: readonly VisitDayRecord[],
  clickDays: readonly ClickDaySourceRecord[],
) {
  const visits = periodRecords(visitDays, period);
  const clicks = periodRecords(clickDays, period);
  const traffic = summarizeTrafficWindow(visits, clicks, period);
  return traffic.bySource.map(({ source, label, ...counts }) => {
    const dates = new Set<string>();
    for (const row of visits) if (safeCount(row.sources[source])) dates.add(row.day);
    for (const row of clicks) if (safeCount(row.bySource[source])) dates.add(row.day);
    return { source, label, metrics: { ...counts, recordedDays: dates.size } };
  });
}

function channelSuggestion(
  source: TrafficSource,
  previous: ChannelMetrics,
  recent: ChannelMetrics,
): ChannelChange["suggestion"] {
  if (source === "poster" && !recent.visits) return "checkPoster";
  if (!previous.visits || !recent.visits) return null;
  if (!recent.whatsappClicks) return "reviewListing";
  if (source === "tautan" && previous.whatsappClicks > 0) return "shareLink";
  return null;
}

export function compareChannels(
  periods: ReadyChannelPeriods,
  visitDays: readonly VisitDayRecord[],
  clickDays: readonly ClickDaySourceRecord[],
): ChannelComparison {
  // Both summaries follow TRAFFIC_SOURCES, including rows without activity.
  const before = summarizePeriod(periods.previous, visitDays, clickDays);
  const after = summarizePeriod(periods.recent, visitDays, clickDays);
  const rows = before.map(({ source, label, metrics: previous }, index) => {
    const recent = after[index].metrics;
    return {
      source, label, previous, recent,
      visitDelta: recent.visits - previous.visits,
      clickDelta: recent.whatsappClicks - previous.whatsappClicks,
      suggestion: channelSuggestion(source, previous, recent),
    };
  });
  return { ...periods, rows };
}
