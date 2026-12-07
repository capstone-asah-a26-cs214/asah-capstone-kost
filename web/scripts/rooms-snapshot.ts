// The pure part of scripts/export-rooms-snapshot.ts (spec room-data-analysis
// Revisi 2, Requirement 7, RA13): from what the repository functions read to
// the rows of the three snapshot files. No import from lib/server, so the
// test runs without Firestore.
//
// Only the columns listed in Requirement 7.1-7.3 are written: no room name,
// photo, resident data, address, coordinate, WhatsApp number, map link, or
// configuration value.

import { FACILITY_OPTIONS, facilityLabel, type FacilityKey } from "@/lib/schemas/facilities";
import { KOST_PROFILE_FACILITY_OPTIONS, type KostElectricityIncluded } from "@/lib/schemas/kost-profile";
import { TRAFFIC_SOURCES, type TrafficSource } from "@/lib/traffic-source";

// The fields of a room this file reads. AdminRoom has them all, and more.
export type SnapshotRoom = {
  code: string;
  houseLocation: string;
  hasAc: boolean;
  facilities: readonly FacilityKey[];
  otherFacilities: readonly string[];
  roomLengthM: number | null;
  roomWidthM: number | null;
  monthlyPrice: number | null;
  status: string;
  statusSource: string;
  dataSource: string;
  verificationStatus: string;
  isActive: boolean;
  updatedAt: string | null;
};

export type SnapshotProfile = {
  sharedFacilities: readonly string[];
  electricityIncluded: KostElectricityIncluded;
} | null;

export type SnapshotVisitDay = { day: string; sources: Partial<Record<TrafficSource, number>> };
export type SnapshotClickDay = { day: string; bySource: Partial<Record<TrafficSource, number>> };
export type SnapshotChatEvent = { day: string };
export type SnapshotStatusEvent = { kind: string; at: string | null; isSimulated: boolean };

export const ROOM_SNAPSHOT_HEADER = [
  "kode",
  "rumah",
  "ac",
  "kamar_mandi",
  "panjang_m",
  "lebar_m",
  "luas_m2",
  "harga_bulanan",
  "status",
  "status_simulasi",
  "fasilitas_kamar",
  "diperbarui",
] as const;

export const PROFILE_SNAPSHOT_HEADER = ["butir", "label", "nilai"] as const;

export const INDICATOR_COVERAGE_HEADER = [
  "jenis",
  "sumber",
  "hari_terkumpul",
  "hari_pertama",
  "hari_terakhir",
  "total",
] as const;

export const ELECTRICITY_ROW_KEY = "listrik_termasuk_harga";

const STATUS_TEXT: Readonly<Record<string, string>> = {
  available: "tersedia",
  occupied: "terisi",
  unconfirmed: "belum_terkonfirmasi",
};

const HOUSE_TEXT: Readonly<Record<string, string>> = { front: "depan", back: "belakang" };

type Row = readonly string[];

function yesNo(value: boolean): string {
  return value ? "ya" : "tidak";
}

function numberText(value: number | null, digits: number): string {
  return value === null ? "" : String(Number(value.toFixed(digits)));
}

// A room in the snapshot is a public room (active and verified) whose data is
// not simulated, the rule of the sitemap (RA13).
export function isSnapshotRoom(room: SnapshotRoom): boolean {
  return room.isActive === true && room.verificationStatus === "verified" && room.dataSource !== "simulated";
}

export function snapshotRoomRows(rooms: readonly SnapshotRoom[]): Row[] {
  const known = new Set<string>(FACILITY_OPTIONS.map((option) => option.key));
  return rooms
    .filter(isSnapshotRoom)
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0))
    .map((room) => {
      const keys = room.facilities.filter((key) => known.has(key));
      const sized = room.roomLengthM !== null && room.roomWidthM !== null;
      const area = sized ? (room.roomLengthM as number) * (room.roomWidthM as number) : null;
      const labels = [...keys.map((key) => facilityLabel(key)), ...room.otherFacilities];
      return [
        room.code,
        HOUSE_TEXT[room.houseLocation] ?? "",
        yesNo(room.hasAc),
        keys.includes("private_bathroom") ? "dalam" : "luar",
        sized ? numberText(room.roomLengthM, 2) : "",
        sized ? numberText(room.roomWidthM, 2) : "",
        numberText(area, 2),
        room.monthlyPrice === null ? "" : String(room.monthlyPrice),
        STATUS_TEXT[room.status] ?? "belum_terkonfirmasi",
        yesNo(room.statusSource === "simulated"),
        labels.join(";"),
        room.updatedAt ?? "",
      ];
    });
}

// The 11 shared facilities as ya/tidak, then the electricity row. A profile
// never saved reads as nothing ticked and an unknown electricity status
// (Requirement 7.2).
export function profileSnapshotRows(profile: SnapshotProfile): Row[] {
  const ticked = new Set(profile?.sharedFacilities ?? []);
  return [
    ...KOST_PROFILE_FACILITY_OPTIONS.map((option) => [option.key, option.label, yesNo(ticked.has(option.key))]),
    [ELECTRICITY_ROW_KEY, "Listrik termasuk harga kamar", profile?.electricityIncluded ?? "tidak_diketahui"],
  ];
}

// Count per WIB day. A plain record, so the read-only check of the script
// source (no `.set(` and the like) stays simple.
type DayCounts = Record<string, number>;

function add(counts: DayCounts, day: string, value: number): void {
  if (value > 0) counts[day] = (counts[day] ?? 0) + value;
}

function coverageRow(kind: string, source: string, counts: DayCounts): Row {
  const days = Object.keys(counts).sort();
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return [kind, source, String(days.length), days[0] ?? "", days[days.length - 1] ?? "", String(total)];
}

function perSourceRows(kind: string, records: ReadonlyArray<{ day: string; counts: Partial<Record<TrafficSource, number>> }>): Row[] {
  const all: DayCounts = {};
  const rows: Row[] = [];
  for (const source of TRAFFIC_SOURCES) {
    const counts: DayCounts = {};
    for (const record of records) {
      const value = record.counts[source] ?? 0;
      add(counts, record.day, value);
      add(all, record.day, value);
    }
    rows.push(coverageRow(kind, source, counts));
  }
  rows.push(coverageRow(kind, "semua", all));
  return rows;
}

// The WIB calendar date of an ISO moment (WIB is a fixed +07:00).
export function wibDayOf(iso: string): string {
  return new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Days with data and totals only: no ratio and no ranking of the sources
// (Requirement 7.3).
export function indicatorCoverageRows(
  visitDays: readonly SnapshotVisitDay[],
  clickDays: readonly SnapshotClickDay[],
  chatEvents: readonly SnapshotChatEvent[],
  statusEvents: readonly SnapshotStatusEvent[],
): Row[] {
  const chats: DayCounts = {};
  for (const event of chatEvents) add(chats, event.day, 1);
  const statuses: DayCounts = {};
  for (const event of statusEvents) {
    if (event.kind === "status" && !event.isSimulated && event.at) add(statuses, wibDayOf(event.at), 1);
  }
  return [
    ...perSourceRows("kunjungan", visitDays.map((record) => ({ day: record.day, counts: record.sources }))),
    ...perSourceRows("klik_whatsapp", clickDays.map((record) => ({ day: record.day, counts: record.bySource }))),
    coverageRow("chat_30_hari", "semua", chats),
    coverageRow("riwayat_status", "semua", statuses),
  ];
}

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// UTF-8 without BOM, LF line ends, a line end after the last row.
export function toCsv(header: readonly string[], rows: readonly Row[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}

export function snapshotFileNames(day: string): { rooms: string; profile: string; indicators: string } {
  return {
    rooms: `rooms-snapshot-${day}.csv`,
    profile: `kost-profile-snapshot-${day}.csv`,
    indicators: `indicator-coverage-${day}.csv`,
  };
}
