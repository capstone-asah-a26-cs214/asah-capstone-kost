import type { RoomStatus } from "@/lib/schemas/room";

// panel-figma-v4 R10.2, K6 ([turunan PF20]): the status chips of the room
// list are GET links. One list of values, used by the "Kamar" card of the
// dashboard (Task 7) and by the room list itself (Task 8). Pure: no server
// code, so the dashboard and tests can import it.

export const ROOM_LIST_PATH = "/pengelola/kamar";

export const ROOM_STATUS_FILTER_VALUES: Record<RoomStatus, string> = {
  available: "tersedia",
  occupied: "terisi",
  unconfirmed: "belum",
};

export type RoomListChip = {
  // null is "Semua".
  status: RoomStatus | null;
  label: string;
  // The accessible label when it differs from what is shown: "Belum" reads
  // as "Belum terkonfirmasi" (design 2, R3.3).
  accessibleLabel: string;
};

// In the order of R10.2: Semua, Tersedia, Terisi, Belum.
export const ROOM_LIST_CHIPS: readonly RoomListChip[] = [
  { status: null, label: "Semua", accessibleLabel: "Semua" },
  { status: "available", label: "Tersedia", accessibleLabel: "Tersedia" },
  { status: "occupied", label: "Terisi", accessibleLabel: "Terisi" },
  { status: "unconfirmed", label: "Belum", accessibleLabel: "Belum terkonfirmasi" },
];

export function roomListHref(status: RoomStatus | null): string {
  return status === null ? ROOM_LIST_PATH : `${ROOM_LIST_PATH}?status=${ROOM_STATUS_FILTER_VALUES[status]}`;
}

// panel-figma-v4 R10.3 ([turunan PF22]): the status filter of the room list,
// read from `?status=`. Only the three values of ROOM_STATUS_FILTER_VALUES
// count; an empty, unknown, or repeated parameter (an array) means "Semua"
// (null), so a hand-typed address never shows an empty list by mistake.
export function parsePanelStatusFilter(raw?: Record<string, string | string[] | undefined>): RoomStatus | null {
  const value = raw?.status;
  if (typeof value !== "string") return null;
  for (const [status, filterValue] of Object.entries(ROOM_STATUS_FILTER_VALUES) as [RoomStatus, string][]) {
    if (value === filterValue) return status;
  }
  return null;
}
