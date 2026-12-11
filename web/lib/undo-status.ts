import { formatAvailableFrom } from "@/lib/available-from";
import { ROOM_STATUS_LABELS } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";

// panel-figma-v4 R11.5 to R11.8, K4 ([turunan PF23]; design.md 6.4 and 7.2):
// the input of "Urungkan" after a status change from the room list, and the
// texts of its notices. Pure, so the browser and the tests share it.

// WIB is a fixed +07:00 (no daylight saving time), the rule of wibDate() in
// lib/server/day.ts, which is server-only. The browser uses this one for
// "today" when it undoes a change; the server checks the date again.
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function wibDateOf(now: Date): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export type StoredStatus = { status: RoomStatus; availableFrom: string | null };

export type UndoStatus = {
  input: { code: string; status: RoomStatus; availableFrom: string | null };
  // True when the earlier date has passed and is not given back (R11.7).
  dateDropped: boolean;
};

// The earlier status comes back as it was. The earlier "Tersedia mulai" date
// comes back only with an occupied status and only while it has not passed
// (the date of today itself still counts, as in the repository's range).
export function undoStatusInput(code: string, previous: StoredStatus, todayWib: string): UndoStatus {
  const date = previous.status === "occupied" ? previous.availableFrom : null;
  const keep = date !== null && date >= todayWib;
  return {
    input: { code, status: previous.status, availableFrom: keep ? date : null },
    dateDropped: date !== null && !keep,
  };
}

export function statusSavedText(code: string): string {
  return `Status ${code} disimpan. Katalog sudah diperbarui.`;
}

function droppedDateText(droppedDate: string): string {
  return `Tanggal tersedia lama (${formatAvailableFrom(droppedDate)}) sudah lewat, jadi dikosongkan.`;
}

export function statusUndoneText(code: string, status: RoomStatus, droppedDate: string | null): string {
  const base = `Status ${code} dikembalikan ke ${ROOM_STATUS_LABELS[status]}.`;
  return droppedDate === null ? base : `${base} ${droppedDateText(droppedDate)}`;
}

// panel-figma-v4 R13.13, K15: the notice of "Status masih benar" on the edit
// page. The same text as a status saved from the segment; a stored date that
// has passed is not sent again, and the notice says so.
export function statusConfirmedText(code: string, droppedDate: string | null): string {
  const base = statusSavedText(code);
  return droppedDate === null ? base : `${base} ${droppedDateText(droppedDate)}`;
}
