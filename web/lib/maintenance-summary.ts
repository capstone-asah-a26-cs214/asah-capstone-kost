// Summaries of the room maintenance notes (spec maintenance-log R6, R7).
// Pure: WIB calendar dates as YYYY-MM-DD strings, no server or browser
// dependencies. No money: costs are out of scope.

import {
  MAINTENANCE_CATEGORY_OPTIONS,
  OPEN_MAINTENANCE_STATUSES,
  type MaintenanceCategory,
  type MaintenanceLog,
} from "@/lib/schemas/maintenance-log";

const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_OPEN_MAINTENANCE_ROWS = 3;

function dayMs(ymd: string): number {
  return Date.parse(`${ymd}T00:00:00.000Z`);
}

// Whole days from start to end (both WIB dates); never below 0.
export function daysBetween(start: string, end: string): number {
  const diff = Math.round((dayMs(end) - dayMs(start)) / DAY_MS);
  return Number.isFinite(diff) ? Math.max(0, diff) : 0;
}

type SummaryLog = Pick<MaintenanceLog, "id" | "location" | "category" | "status" | "reportedDay" | "doneDay">;

export type OpenMaintenanceRow = {
  id: string;
  location: string;
  category: MaintenanceCategory;
  reportedDay: string;
  days: number;
};

export type OpenMaintenanceSummary = { count: number; oldest: OpenMaintenanceRow[] };

// R6.1: the records not yet done, and the oldest three of them.
export function summarizeOpenMaintenance(logs: readonly SummaryLog[], today: string): OpenMaintenanceSummary {
  const open = logs
    .filter((log) => OPEN_MAINTENANCE_STATUSES.includes(log.status))
    .sort((a, b) =>
      a.reportedDay !== b.reportedDay ? (a.reportedDay < b.reportedDay ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
    );
  return {
    count: open.length,
    oldest: open.slice(0, MAX_OPEN_MAINTENANCE_ROWS).map((log) => ({
      id: log.id,
      location: log.location,
      category: log.category,
      reportedDay: log.reportedDay,
      days: daysBetween(log.reportedDay, today),
    })),
  };
}

export type MaintenanceCategoryRow = {
  category: MaintenanceCategory;
  label: string;
  received: number;
  done: number;
  // Average days from report to done over the records done in the month;
  // null when none was done.
  averageDays: number | null;
};

export type MaintenanceMonthSummary = {
  received: number;
  done: number;
  rows: MaintenanceCategoryRow[];
};

// R7.1: reports received in the month, records done in the month, and the
// average days to done per category.
export function summarizeMaintenanceMonth(
  logs: readonly SummaryLog[],
  month: { start: string; end: string },
): MaintenanceMonthSummary {
  const inMonth = (day: string | null) => day !== null && day >= month.start && day <= month.end;
  const seen = new Set<string>();
  const perCategory = new Map<MaintenanceCategory, { received: number; done: number; totalDays: number }>();
  let received = 0;
  let done = 0;
  for (const log of logs) {
    // The month reader joins two queries; one record counts once.
    if (seen.has(log.id)) continue;
    seen.add(log.id);
    const bucket = perCategory.get(log.category) ?? { received: 0, done: 0, totalDays: 0 };
    if (inMonth(log.reportedDay)) {
      received += 1;
      bucket.received += 1;
    }
    if (log.status === "done" && log.doneDay !== null && inMonth(log.doneDay)) {
      done += 1;
      bucket.done += 1;
      bucket.totalDays += daysBetween(log.reportedDay, log.doneDay);
    }
    perCategory.set(log.category, bucket);
  }
  const rows: MaintenanceCategoryRow[] = [];
  for (const option of MAINTENANCE_CATEGORY_OPTIONS) {
    const bucket = perCategory.get(option.key);
    if (!bucket || (bucket.received === 0 && bucket.done === 0)) continue;
    rows.push({
      category: option.key,
      label: option.label,
      received: bucket.received,
      done: bucket.done,
      averageDays: bucket.done > 0 ? bucket.totalDays / bucket.done : null,
    });
  }
  return { received, done, rows };
}

// One decimal with an Indonesian comma: 1.5 -> "1,5".
export function formatAverageDays(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

export function maintenanceCategoryRowText(row: MaintenanceCategoryRow): string {
  const base = `${row.received} masuk, ${row.done} selesai`;
  return row.averageDays === null
    ? base
    : `${base}, rata-rata ${formatAverageDays(row.averageDays)} hari sampai selesai`;
}
