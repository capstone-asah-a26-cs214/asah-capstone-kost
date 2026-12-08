// Pure UTF-8 RFC 4180 CSV builders for GET /pengelola/indikator/unduh
// (spec business-indicators R3.1, R3.2; BI7). Zero personal data, LF endings.
// Since contract 0.22 (owner-insights R2.6) both files end with the column
// masa_uji_coba: "ya" before the official data start date, "tidak" from it,
// empty when no date is set.

import {
  toWibDateString,
  toWibIsoTimestamp,
  type ClickDaySourceRecord,
  type IndicatorRoom,
  type IndicatorStatusEvent,
  type VisitDayRecord,
} from "@/lib/business-indicators";
import { trialFlagForDay } from "@/lib/owner-summary";
import { FILTER_USAGE_KEYS, TRAFFIC_SOURCES } from "@/lib/traffic-source";

export const CSV_STATUS_HEADER = "kode,rumah,ac,jenis,dari,ke,tanggal_wib,simulasi,masa_uji_coba";
export const CSV_DAILY_HEADER = "tanggal,sumber,kunjungan,klik,saringan,masa_uji_coba";
export const CSV_DAILY_FILTER_ROW_SOURCE = "saringan_harian";

export function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function csvRow(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(csvEscape).join(",");
}

function houseCsvValue(houseLocation: IndicatorRoom["houseLocation"] | undefined): string {
  if (houseLocation === "front") return "depan";
  if (houseLocation === "back") return "belakang";
  return "";
}

function acCsvValue(hasAc: boolean | undefined): string {
  if (hasAc === true) return "ya";
  if (hasAc === false) return "tidak";
  return "";
}

// room-management R12.10 (owner, 8 December 2026; contract 0.23): events of a
// room whose document no longer exists are left out, and one closing note row
// of the same 9 columns tells how many.
export const CSV_NOTE_KIND = "keterangan";

export function skippedHistoryNoteText(skipped: number): string {
  return `${skipped} baris riwayat dilewati karena kamarnya sudah dihapus`;
}

// 9-column status history CSV: kode,rumah,ac,jenis,dari,ke,tanggal_wib,simulasi,masa_uji_coba
export function buildStatusHistoryCsv(
  events: readonly IndicatorStatusEvent[],
  rooms: readonly Pick<IndicatorRoom, "code" | "houseLocation" | "hasAc">[],
  officialDataFrom: string | null = null,
): string {
  const roomByCode = new Map(rooms.map((room) => [room.code, room]));
  const kept = events.filter((event) => roomByCode.has(event.roomCode));
  const skipped = events.length - kept.length;
  const sorted = [...kept].sort((a, b) => {
    const timeA = a.at ?? "";
    const timeB = b.at ?? "";
    if (timeA !== timeB) return timeA < timeB ? -1 : 1;
    if (a.roomCode !== b.roomCode) return a.roomCode < b.roomCode ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const lines = [CSV_STATUS_HEADER];
  for (const event of sorted) {
    const room = roomByCode.get(event.roomCode);
    lines.push(
      csvRow([
        event.roomCode,
        houseCsvValue(room?.houseLocation),
        acCsvValue(room?.hasAc),
        event.kind,
        event.from ?? "",
        event.to,
        toWibIsoTimestamp(event.at),
        event.isSimulated ? "ya" : "tidak",
        trialFlagForDay(toWibDateString(event.at), officialDataFrom),
      ]),
    );
  }
  if (skipped > 0) {
    lines.push(csvRow(["", "", "", CSV_NOTE_KIND, "", skippedHistoryNoteText(skipped), "", "", ""]));
  }
  return `${lines.join("\n")}\n`;
}

function safeNonNegativeInt(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

// [turunan BI7] 6-column daily recap CSV: tanggal,sumber,kunjungan,klik,saringan,masa_uji_coba.
// For each recorded WIB date (ascending), emits 4 source rows (poster,
// bagikan, tautan, langsung) with empty `saringan` plus 1 `saringan_harian` row
// carrying `ac=<n>;kmd=<n>;rumah=<n>;tersedia=<n>` and empty `kunjungan`/`klik`
// so pandas aggregations never double-count daily filter usage.
export function buildDailyRecapCsv(
  visitDays: readonly VisitDayRecord[],
  clickDays: readonly ClickDaySourceRecord[],
  officialDataFrom: string | null = null,
): string {
  const visitMap = new Map(visitDays.map((item) => [item.day, item]));
  const clickMap = new Map(clickDays.map((item) => [item.day, item]));
  const allDays = [...new Set([...visitMap.keys(), ...clickMap.keys()])].sort();

  const lines = [CSV_DAILY_HEADER];
  for (const day of allDays) {
    const visit = visitMap.get(day);
    const click = clickMap.get(day);
    const trial = trialFlagForDay(day, officialDataFrom);
    for (const source of TRAFFIC_SOURCES) {
      const visits = safeNonNegativeInt(visit?.sources[source]);
      const clicks = safeNonNegativeInt(click?.bySource[source]);
      lines.push(csvRow([day, source, visits, clicks, "", trial]));
    }
    const filterParts = FILTER_USAGE_KEYS.map(
      (key) => `${key}=${safeNonNegativeInt(visit?.filters[key])}`,
    ).join(";");
    lines.push(csvRow([day, CSV_DAILY_FILTER_ROW_SOURCE, "", "", filterParts, trial]));
  }
  return `${lines.join("\n")}\n`;
}
