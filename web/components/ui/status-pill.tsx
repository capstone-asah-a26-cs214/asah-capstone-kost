import type { ComponentType } from "react";
import { ROOM_STATUS_LABELS, shownStatus } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";
import { CheckIcon, InfoIcon, LockIcon } from "./icons";

// The status of a room as a pill with text, icon, and colour, never colour
// alone (public-catalog R7.11, C4; docs/tampilan.md, "Status"). Shared by the
// catalogue, the room page, and the manager's list. "Belum terkonfirmasi"
// never takes the check icon, the colours, or the words of "Tersedia"
// (public-catalog R1.5; room-management R1.4). A status outside the list
// shows as unconfirmed.

const STATUS_LOOK: Record<RoomStatus, { Icon: ComponentType<{ className?: string }>; className: string }> = {
  available: { Icon: CheckIcon, className: "bg-available-bg text-available-ink" },
  occupied: { Icon: LockIcon, className: "bg-occupied-bg text-occupied-ink" },
  unconfirmed: {
    Icon: InfoIcon,
    className: "border-[1.5px] border-dashed border-unconfirmed-line bg-unconfirmed-bg text-unconfirmed-ink",
  },
};

// On the navy sign board of the public pages (owner, 10 December 2026) the
// pill's own edge can be too faint against the board: `occupied-bg` is 1.39
// against `sign` and the dashed `unconfirmed-line` 2.80. `onSign` adds a 1 px
// ring of `sign-ink-2` outside the pill (9.00 against `sign`), for every
// status, so the pill's edge on the board is at least 3:1. Everywhere else,
// the panel included, the pill is unchanged.
export const ON_SIGN_RING = "ring-1 ring-sign-ink-2";

export function StatusPill({ status, onSign = false }: { status: string; onSign?: boolean }) {
  const shown = shownStatus(status);
  const { Icon, className } = STATUS_LOOK[shown];
  return (
    <span
      data-status={shown}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] leading-none font-semibold ${className}${onSign ? ` ${ON_SIGN_RING}` : ""}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {ROOM_STATUS_LABELS[shown]}
    </span>
  );
}
