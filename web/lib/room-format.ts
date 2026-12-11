// Display text for room facts, shared by the room page and its link preview.
// Plain functions without server or browser dependencies.

import { ROOM_STATUSES, type RoomSource, type RoomStatus } from "@/lib/schemas/room";

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

export function formatMonthlyPrice(price: number | null): string {
  return price === null ? "Harga belum tersedia" : `${formatRupiah(price)} per bulan`;
}

export const HOUSE_LABELS = {
  front: "Rumah depan",
  back: "Rumah belakang",
} as const;

// AC on the public card and room page (public-catalog R1.2, R2.1). It comes
// from hasAc only, never from the facilities (room-management R11.9).
export function acLabel(hasAc: boolean): string {
  return hasAc ? "AC" : "Tanpa AC";
}

// The alternative text of a room photo (room-management R7.10): its own
// text when it has one, or "Foto kamar {kode}". The one place that writes
// the default text; the room page, the link preview, the manager's pages,
// and the chatbot when it needs one all call this.
export function photoAltText(code: string, altText: string | null): string {
  return altText ? altText : `${PHOTOS_TITLE} ${code}`;
}

// panel-figma-v4 R13.1 (Figma 28:438): the title of the photo card of the
// edit page, the same words as the default text above, so both stay here.
export const PHOTOS_TITLE = "Foto kamar";

// Labels of the three statuses (room-management R4.1). "Belum terkonfirmasi"
// never reads or looks like "Tersedia" (R1.4, R4.5).
export const ROOM_STATUS_LABELS = {
  available: "Tersedia",
  occupied: "Terisi",
  unconfirmed: "Belum terkonfirmasi",
} as const;

// Who a room's data or status came from (R3.7, R4.4).
export const SOURCE_LABELS = {
  manager: "Pengelola",
  interview: "Wawancara tim",
  simulated: "Simulasi",
} as const;

export const VERIFICATION_LABELS = {
  draft: "Draf",
  verified: "Terverifikasi",
} as const;

// The panel's text for a price that is not filled in yet (R1.2).
export const PRICE_NOT_FILLED_LABEL = "Harga belum diisi";

const WIB_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

// A stored moment as WIB date and time, for example
// "1 Januari 2026 pukul 07.00 WIB", or null when there is none.
export function formatWibDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${WIB_FORMAT.format(time)} WIB`;
}

const WIB_SHORT_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Jakarta",
});

// A stored moment as a short WIB date and time for the manager's list, for
// example "23 Nov, 21.30", or null when there is none (room-management R1.2,
// K17). Built from the parts, so the punctuation does not depend on ICU. No
// year, as in the owner's example; the edit page shows the full time.
export function formatWibShortDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return null;
  const parts = WIB_SHORT_FORMAT.formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")} ${part("month")}, ${part("hour")}.${part("minute")}`;
}

const WIB_DATE_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

// A stored moment as a WIB date, for example "22 November 2026", or null when
// there is none (public-catalog R2.3).
export function formatWibDate(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : WIB_DATE_FORMAT.format(time);
}

// Non-breaking space between a day number and its short month so narrow
// 360 px lines never leave a bare day number at the end of a line.
const NBSP = "\u00A0";

const WIB_SHORT_DATE_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Jakarta",
});

// A stored moment as a short WIB date for a catalogue card, for example
// "23\u00A0Nov", or null when there is none (public-catalog R1.11, C17; owner,
// 24 November 2026). Built from the parts, like formatWibShortDateTime; no
// year. Uses U+00A0 between day and month so a long facts line ("Rumah
// belakang, Tanpa AC, Diperbarui 28 Agu") never splits them at 360 px.
// The room page keeps the full date (R2.3).
export function formatWibShortDate(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) return null;
  const parts = WIB_SHORT_DATE_FORMAT.formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")}${NBSP}${part("month")}`;
}

// The day and short month of a WIB calendar date, YYYY-MM-DD, read in UTC: the
// date is already the WIB date, so no time zone may move it.
const CALENDAR_DAY_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function calendarDayParts(date: string): { day: string; month: string; year: string } {
  const parts = CALENDAR_DAY_FORMAT.formatToParts(new Date(`${date}T00:00:00.000Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return { day: part("day"), month: part("month"), year: part("year") };
}

// The period of "Paling banyak ditanyakan", for example
// "25\u00A0Okt–23\u00A0Nov 2026 (30 hari, WIB)": short dates joined by an en
// dash without spaces, U+00A0 between each day and month so 360 px lines never
// split "26 Okt" across two lines, the year once at the end, then the days and
// the time zone (popular-rooms R1.3, Jawaban 4). When the period crosses a new
// year, both dates carry their year: "28\u00A0Des 2026–26\u00A0Jan 2027 (30
// hari, WIB)" [turunan P2]. Built from the parts, like formatWibShortDate.
export function formatClickPeriod(period: { start: string; end: string; days: number }): string {
  const start = calendarDayParts(period.start);
  const end = calendarDayParts(period.end);
  const first =
    start.year === end.year
      ? `${start.day}${NBSP}${start.month}`
      : `${start.day}${NBSP}${start.month} ${start.year}`;
  return `${first}–${end.day}${NBSP}${end.month} ${end.year} (${period.days} hari, WIB)`;
}

// The status a public page shows. A status outside the three values cannot be
// written by the repository; should one appear, it reads as unconfirmed,
// never as available, like summarizeRooms (public-catalog R1.5, CP2).
export function shownStatus(status: string): RoomStatus {
  return (ROOM_STATUSES as readonly string[]).includes(status) ? (status as RoomStatus) : "unconfirmed";
}

// [turunan] Note of an unconfirmed room on the card and the room page
// (public-catalog R1.11, R2.4, Jawaban 8).
export const UNCONFIRMED_NOTE = "Ketersediaan belum dikonfirmasi";

// The text under a status label (public-catalog R1.11, R2.3, R2.4; C4): the
// WIB date of the last status change for an available or occupied room, or
// the unconfirmed note, never a date for an unconfirmed room. Null when an
// available or occupied room has no stored time, so no date shows (R2.3).
export function statusNote(status: string, statusUpdatedAt: string | null): string | null {
  if (shownStatus(status) === "unconfirmed") return UNCONFIRMED_NOTE;
  const date = formatWibDate(statusUpdatedAt);
  return date === null ? null : `Diperbarui ${date}`;
}

// The date on a catalogue card (public-catalog R1.11, C17): "Diperbarui 23
// Nov" for an available or occupied room with a stored time. Null for an
// unconfirmed room, whose pill already says "Belum terkonfirmasi", and for a
// room without a stored time; a card never shows a date for an unconfirmed
// room (CP1).
export function cardStatusDate(status: string, statusUpdatedAt: string | null): string | null {
  if (shownStatus(status) === "unconfirmed") return null;
  const date = formatWibShortDate(statusUpdatedAt);
  return date === null ? null : `Diperbarui ${date}`;
}

// The one small simulation label of a catalogue card and a panel row
// (public-catalog R6.1, room-management R1.3; owner, 24 November 2026). The
// explanation is in the catalogue's notice box, on the room page, and on the
// edit page.
export const SIMULATED_SHORT_LABEL = "Simulasi";

// [turunan] Wording of the simulation labels on the page and in the preview.
export const SIMULATED_DATA_LABEL = "Data simulasi, bukan data Kost Umik Susi.";
export const SIMULATED_STATUS_LABEL = "Status hunian simulasi.";

// A simulated room has simulated data or a simulated status
// (project-foundation 7.5). The one rule for the panel's labels and the
// dashboard's count (room-management R1.3; room-dashboard R1.9, D2).
export function isSimulatedRoom(room: { dataSource: RoomSource; statusSource: RoomSource }): boolean {
  return room.dataSource === "simulated" || room.statusSource === "simulated";
}
