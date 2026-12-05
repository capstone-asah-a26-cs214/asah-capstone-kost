// The date an occupied room is expected to be free again, `availableFrom`
// (spec catalog-reach R2, R3; design 3). Plain functions without server or
// browser dependencies: "today" is always the WIB date the server computed
// with wibDate() and passed in, so the panel's date field, the repository,
// the public pages, and the dashboard apply one rule.

import type { RoomSource, RoomStatus } from "@/lib/schemas/room";

// Public text (R3.1) and the panel's field label (R2.2).
export const AVAILABLE_FROM_PREFIX = "Tersedia mulai";
export const AVAILABLE_FROM_FIELD_LABEL = "Tersedia mulai (opsional)";
export const AVAILABLE_FROM_FIELD_HINT =
  "Isi bila kamar terisi ini sudah pasti kosong lagi pada tanggal itu. Tanggal tampil di katalog sampai lewat.";

// [turunan CR2] Six calendar months ahead, both ends included.
export const AVAILABLE_FROM_MAX_MONTHS = 6;

export const AVAILABLE_FROM_FORMAT_MESSAGE = "Tanggal tersedia harus berupa tanggal yang sah (tahun-bulan-tanggal).";
export const AVAILABLE_FROM_STATUS_MESSAGE = "Tanggal tersedia hanya boleh diisi untuk kamar berstatus terisi.";

// U+00A0, built from its char code so this source holds no invisible
// character.
export const NO_BREAK_SPACE = String.fromCharCode(0xa0);

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// True for a real calendar date written YYYY-MM-DD, such as "2027-01-12";
// false for "2027-02-30", "2027-1-12", or anything else.
export function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const time = new Date(Date.UTC(year, month - 1, day));
  return time.getUTCFullYear() === year && time.getUTCMonth() === month - 1 && time.getUTCDate() === day;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

// A calendar date plus whole months. A day the target month does not have
// becomes its last day: 2026-08-31 plus 6 months is 2027-02-28 [turunan CR2].
export function addCalendarMonths(date: string, months: number): string {
  const match = DATE_PATTERN.exec(date);
  if (!match) throw new RangeError("addCalendarMonths needs a YYYY-MM-DD date.");
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1 + months;
  const day = Number(match[3]);
  const targetYear = year + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return `${targetYear}-${pad(targetMonth + 1)}-${pad(Math.min(day, lastDay))}`;
}

// The dates the manager may choose, given today's WIB date (R2.2, R2.7).
export function availableFromRange(today: string): { min: string; max: string } {
  return { min: today, max: addCalendarMonths(today, AVAILABLE_FROM_MAX_MONTHS) };
}

export function availableFromRangeMessage(today: string): string {
  const { min, max } = availableFromRange(today);
  return `Tanggal tersedia harus antara ${formatAvailableFrom(min)} dan ${formatAvailableFrom(max)}.`;
}

export function isInAvailableFromRange(date: string, today: string): boolean {
  const { min, max } = availableFromRange(today);
  return isCalendarDate(date) && date >= min && date <= max;
}

type AvailabilityFacts = {
  status: RoomStatus | string;
  statusSource: RoomSource | string;
  availableFrom: string | null;
};

// The date that is in effect (R3.3, glossary "Tanggal tersedia yang
// berlaku"): an occupied room with a real status whose date is today or
// later. Anything else gives null. YYYY-MM-DD dates compare as text.
export function effectiveAvailableFrom(room: AvailabilityFacts, today: string): string | null {
  if (room.status !== "occupied" || room.statusSource === "simulated") return null;
  if (!isCalendarDate(room.availableFrom)) return null;
  return room.availableFrom >= today ? room.availableFrom : null;
}

// An occupied room whose date has passed: the dashboard asks the manager to
// update the status (R3.4); nothing changes it automatically (R3.5).
export function isExpiredAvailableFrom(room: AvailabilityFacts, today: string): boolean {
  if (room.status !== "occupied" || room.statusSource === "simulated") return false;
  return isCalendarDate(room.availableFrom) && room.availableFrom < today;
}

const LONG_DATE = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const SHORT_DATE = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Read in UTC: the stored date is already the WIB date, so no time zone may
// move it.
function dateParts(format: Intl.DateTimeFormat, date: string) {
  const parts = format.formatToParts(new Date(`${date}T00:00:00.000Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: part("day"), month: part("month"), year: part("year") };
}

// "12 Januari 2027" (R3.1, the room page).
export function formatAvailableFrom(date: string): string {
  const { day, month, year } = dateParts(LONG_DATE, date);
  return `${day} ${month} ${year}`;
}

// "12 Jan 2027" for a catalogue card [turunan CR12], with U+00A0 between day
// and month so a 360 px line never splits them; with the year, since the
// date can be in the next year.
export function formatAvailableFromShort(date: string): string {
  const { day, month, year } = dateParts(SHORT_DATE, date);
  return `${day}${NO_BREAK_SPACE}${month} ${year}`;
}

export function availableFromText(date: string): string {
  return `${AVAILABLE_FROM_PREFIX} ${formatAvailableFrom(date)}`;
}

// "tersedia mulai 12 Januari 2027" inside the panel's success message: the
// prefix in lower case, the month name as written.
export function savedAvailableFromText(date: string): string {
  return `${AVAILABLE_FROM_PREFIX.toLowerCase()} ${formatAvailableFrom(date)}`;
}

export function availableFromShortText(date: string): string {
  return `${AVAILABLE_FROM_PREFIX} ${formatAvailableFromShort(date)}`;
}
