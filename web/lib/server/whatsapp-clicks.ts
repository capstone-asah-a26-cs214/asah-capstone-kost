import "server-only";

import type { ClickDaySourceRecord } from "@/lib/business-indicators";
import { TRAFFIC_SOURCES, type TrafficSource } from "@/lib/traffic-source";
import { dayWindow, WINDOW_DAYS, wibDate } from "./day";
import { getDb, increment, serverTimestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";
import { listPublicRooms } from "./rooms";

// WhatsApp click counts (requirement 15, design.md "Klik WhatsApp dan
// 'Paling banyak ditanyakan'"). One document per WIB day,
// whatsappClickDays/{YYYY-MM-DD}, with `counts` (room code to number),
// optional `bySource` (spec business-indicators R2.6; BI5), and `updatedAt`.
// Nothing about the visitor is stored (15.9).

export const WHATSAPP_CLICK_DAYS_COLLECTION = "whatsappClickDays";

// [turunan] T46: the body is one small JSON object; anything larger is not a
// valid click.
export const MAX_CLICK_BODY_BYTES = 1024;

// Adds one click for a public room to the document of today (WIB). The
// increment is atomic on the server, so clicks that arrive together are all
// counted (15.8), and only the document of today is ever written (15.10).
// When `source` is provided, atomically increments `bySource.{source}` in the
// same day document (BI5). When omitted, only `counts` and `updatedAt` are
// written, keeping full backward compatibility.
export async function recordWhatsappClick(
  code: string,
  now: Date = new Date(),
  source?: TrafficSource,
): Promise<void> {
  const ref = getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(wibDate(now));
  const payload: Record<string, unknown> = {
    counts: { [code]: increment(1) },
    updatedAt: serverTimestamp(),
  };
  if (source !== undefined) {
    payload.bySource = { [source]: increment(1) };
  }
  await firestoreWrite(() => ref.set(payload, { merge: true }));
}

// "Paling banyak ditanyakan" (requirement 16, decision 13, T9). At most this
// many rooms are returned [turunan].
export const MOST_ASKED_LIMIT = 3;

// [turunan] T47: the labels the result carries. They speak of clicks of the
// WhatsApp button only, never of interest, renting, or popularity
// (CLAUDE.md section 7, 16.10, 16.11). The page of spec popular-rooms shows
// them with the period.
export const MOST_ASKED_SOURCE_LABEL = "Jumlah klik tombol WhatsApp di katalog ini";
export const MOST_ASKED_COUNT_LABEL = "klik tombol WhatsApp";
export const MOST_ASKED_EMPTY_MESSAGE = "Belum ada klik tombol WhatsApp pada periode ini.";

export type MostAskedRoom = {
  // Rooms with the same count share a rank: 5, 5, 3 are ranked 1, 1, 3.
  rank: number;
  code: string;
  name: string | null;
  roomType: string;
  whatsappClicks: number;
  // The room has simulated data or a simulated status (7.5), for the
  // "Simulasi" label of popular-rooms (R5.6, P1). Read from the public room
  // already loaded; it never changes the order or the rank.
  isSimulated: boolean;
};

export type MostAskedRooms = {
  // "empty" when no public room had a click in the period (16.6).
  state: "ranked" | "empty";
  rooms: MostAskedRoom[];
  // The WIB dates of the period, first and last, both counted.
  period: { start: string; end: string; days: number };
  sourceLabel: string;
  countLabel: string;
  emptyMessage: string;
};

function isPositiveCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

// Sums the day documents of today and the 29 days before (WIB) per room,
// keeps public rooms with at least one click, orders by the larger count and
// then by code, and keeps the first three (16.1 to 16.5, 16.13). Every number
// can be recounted from the day documents (16.7); nothing is cached here, so
// a new click counts on the next call. Firestore out of reach fails with
// SERVICE_UNAVAILABLE instead of looking like a period without clicks.
// `now` is for tests.
export async function getMostAskedRooms(now: Date = new Date()): Promise<MostAskedRooms> {
  const window = dayWindow(now);
  const collection = getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION);
  const refs = window.days.map((day) => collection.doc(day));
  const [snapshots, publicRooms] = await Promise.all([
    firestoreRead(() => getDb().getAll(...refs)),
    listPublicRooms(),
  ]);

  const totals = new Map<string, number>();
  for (const snapshot of snapshots) {
    const counts = snapshot.data()?.counts;
    if (!counts || typeof counts !== "object") continue;
    for (const [code, value] of Object.entries(counts as Record<string, unknown>)) {
      if (isPositiveCount(value)) totals.set(code, (totals.get(code) ?? 0) + value);
    }
  }

  const ordered = publicRooms
    .filter((room) => (totals.get(room.code) ?? 0) > 0)
    .map((room) => ({ room, clicks: totals.get(room.code) ?? 0 }))
    .sort((a, b) => b.clicks - a.clicks || (a.room.code < b.room.code ? -1 : a.room.code > b.room.code ? 1 : 0))
    .slice(0, MOST_ASKED_LIMIT);

  const rooms: MostAskedRoom[] = ordered.map(({ room, clicks }) => ({
    rank: ordered.findIndex((entry) => entry.clicks === clicks) + 1,
    code: room.code,
    name: room.name,
    roomType: room.roomType,
    whatsappClicks: clicks,
    isSimulated: room.isDataSimulated || room.isStatusSimulated,
  }));

  return {
    state: rooms.length > 0 ? "ranked" : "empty",
    rooms,
    period: { start: window.start, end: window.end, days: WINDOW_DAYS },
    sourceLabel: MOST_ASKED_SOURCE_LABEL,
    countLabel: MOST_ASKED_COUNT_LABEL,
    emptyMessage: MOST_ASKED_EMPTY_MESSAGE,
  };
}

function toClickDaySourceRecord(
  day: string,
  data: Record<string, unknown> | undefined,
): ClickDaySourceRecord | null {
  if (!data) return null;
  const raw = data.bySource;
  const bySource: Partial<Record<TrafficSource, number>> = {};
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const source of TRAFFIC_SOURCES) {
      const val = obj[source];
      if (isPositiveCount(val)) bySource[source] = val;
    }
  }
  return { day, bySource };
}

// Reads per-source WhatsApp click counts across the last 30 WIB days for
// /pengelola/indikator (spec business-indicators R2.7).
export async function listWhatsappClickDaysWindow(
  now: Date = new Date(),
): Promise<ClickDaySourceRecord[]> {
  return listWhatsappClickDaysForDates(dayWindow(now).days);
}

export async function listWhatsappClickDaysForDates(days: readonly string[]): Promise<ClickDaySourceRecord[]> {
  if (days.length === 0) return [];
  const collection = getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION);
  const refs = days.map((day) => collection.doc(day));
  const snapshots = await firestoreRead(() => getDb().getAll(...refs));
  const records: ClickDaySourceRecord[] = [];
  for (const snapshot of snapshots) {
    if (!snapshot.exists) continue;
    const record = toClickDaySourceRecord(snapshot.id, snapshot.data());
    if (record) records.push(record);
  }
  return records;
}

// Reads all whatsappClickDays documents for CSV daily recap export.
export async function listAllWhatsappClickDays(): Promise<ClickDaySourceRecord[]> {
  const collection = getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION);
  const snapshot = await firestoreRead(() => collection.get());
  const records: ClickDaySourceRecord[] = [];
  for (const doc of snapshot.docs) {
    const record = toClickDaySourceRecord(doc.id, doc.data());
    if (record) records.push(record);
  }
  return records.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}
