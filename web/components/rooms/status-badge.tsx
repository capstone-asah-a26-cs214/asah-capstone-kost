import { ROOM_STATUS_LABELS } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";

// The status of a room as text with its own look (room-management R1.4,
// R4.5): green for "Tersedia" only. "Belum terkonfirmasi" is neutral grey and
// never takes the look or the words of "Tersedia".

const STATUS_STYLES: Record<RoomStatus, string> = {
  available: "border-green-700 bg-green-50 text-green-900",
  occupied: "border-neutral-500 bg-white text-neutral-900",
  unconfirmed: "border-dashed border-neutral-400 bg-neutral-100 text-neutral-700",
};

export function StatusBadge({ status }: { status: RoomStatus }) {
  return (
    <span
      data-status={status}
      className={`inline-block rounded border px-2 py-0.5 text-sm font-medium ${STATUS_STYLES[status]}`}
    >
      {ROOM_STATUS_LABELS[status]}
    </span>
  );
}
