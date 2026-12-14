import "server-only";

import type { VisitDayRecord } from "@/lib/business-indicators";
import type { VisitInput } from "@/lib/schemas/visit";
import {
  FILTER_USAGE_KEYS,
  TRAFFIC_SOURCES,
  type FilterUsageKey,
  type TrafficSource,
} from "@/lib/traffic-source";
import { dayWindow, type DayWindow, wibDate } from "./day";
import { getDb, increment, serverTimestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// Daily WIB visit counters (spec business-indicators R2.5; docs/api-contract.md
// section 2.6). One document per WIB day, visitDays/{YYYY-MM-DD}, storing only
// aggregate counters (sources, pages, rooms, filters) and updatedAt — never IP,
// user agent, referrer, or visitor ID.

export const VISIT_DAYS_COLLECTION = "visitDays";
export const MAX_VISIT_BODY_BYTES = 1024;

// Atomically increments daily WIB counters for one public page visit.
// The caller has already verified that a room visit points to a public room
// and that the request does not carry a manager session.
export async function recordVisit(input: VisitInput, now: Date = new Date()): Promise<void> {
  const ref = getDb().collection(VISIT_DAYS_COLLECTION).doc(wibDate(now));
  const payload: Record<string, unknown> = {
    sources: { [input.source]: increment(1) },
    pages: { [input.page]: increment(1) },
    updatedAt: serverTimestamp(),
  };

  if (input.page === "kamar" && input.room_code) {
    payload.rooms = { [input.room_code]: increment(1) };
  }

  if (input.page === "katalog" && input.filters) {
    const filterIncrements: Record<string, unknown> = {};
    for (const key of FILTER_USAGE_KEYS) {
      if (input.filters[key] === true) filterIncrements[key] = increment(1);
    }
    if (Object.keys(filterIncrements).length > 0) {
      payload.filters = filterIncrements;
    }
  }

  await firestoreWrite(() => ref.set(payload, { merge: true }));
}

function isPositiveCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readCountMap<K extends string>(
  raw: unknown,
  allowedKeys: readonly K[],
): Partial<Record<K, number>> {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<K, number>> = {};
  for (const key of allowedKeys) {
    const val = obj[key];
    if (isPositiveCount(val)) out[key] = val;
  }
  return out;
}

function readRoomCounts(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const [code, val] of Object.entries(raw as Record<string, unknown>)) {
    if (isPositiveCount(val)) out[code] = val;
  }
  return out;
}

function toVisitDayRecord(day: string, data: Record<string, unknown> | undefined): VisitDayRecord | null {
  if (!data) return null;
  return {
    day,
    sources: readCountMap<TrafficSource>(data.sources, TRAFFIC_SOURCES),
    pages: readCountMap<"katalog" | "kamar" | "biaya_dan_aturan">(data.pages, [
      "katalog",
      "kamar",
      "biaya_dan_aturan",
    ]),
    rooms: readRoomCounts(data.rooms),
    filters: readCountMap<FilterUsageKey>(data.filters, FILTER_USAGE_KEYS),
  };
}

// Reads the last 30 WIB days in one batched getAll call (no composite index).
export async function listVisitDaysWindow(
  now: Date = new Date(),
): Promise<{ window: DayWindow; records: VisitDayRecord[] }> {
  const window = dayWindow(now);
  return { window, records: await listVisitDaysForDates(window.days) };
}

export async function listVisitDaysForDates(days: readonly string[]): Promise<VisitDayRecord[]> {
  if (days.length === 0) return [];
  const collection = getDb().collection(VISIT_DAYS_COLLECTION);
  const refs = days.map((day) => collection.doc(day));
  const snapshots = await firestoreRead(() => getDb().getAll(...refs));
  const records: VisitDayRecord[] = [];
  for (const snapshot of snapshots) {
    if (!snapshot.exists) continue;
    const record = toVisitDayRecord(snapshot.id, snapshot.data());
    if (record) records.push(record);
  }
  return records;
}

// Reads every visitDays document for CSV daily export, sorted ascending by date.
export async function listAllVisitDays(): Promise<VisitDayRecord[]> {
  const collection = getDb().collection(VISIT_DAYS_COLLECTION);
  const snapshot = await firestoreRead(() => collection.get());
  const records: VisitDayRecord[] = [];
  for (const doc of snapshot.docs) {
    const record = toVisitDayRecord(doc.id, doc.data());
    if (record) records.push(record);
  }
  return records.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}
