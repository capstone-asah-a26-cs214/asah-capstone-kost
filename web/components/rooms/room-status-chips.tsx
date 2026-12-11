import Link from "next/link";
import { chipClass } from "@/components/ui/chip-class";
import { ROOM_LIST_CHIPS, roomListHref } from "@/lib/room-list-filter";
import type { CatalogRoomCounts } from "@/lib/server/rooms";
import type { RoomStatus } from "@/lib/schemas/room";

// panel-figma-v4 R10.2, R10.3, R10.6, R9.5 ([turunan PF20, PF22]; Figma
// v4/Chip): the status chips of the room list, as GET links, so the filter
// works without JavaScript (R10.4). Each chip shows the number of catalogue
// rooms of its status, from the same room read as the rows (R10.6); "Semua"
// is every catalogue room. "Belum" reads as "Belum terkonfirmasi" to a screen
// reader. On the room list the chip of the current filter is "Lembut" with
// aria-current="page"; on the dashboard "Kamar" card none is active.

export function chipCount(counts: CatalogRoomCounts, status: RoomStatus | null): number {
  return status === null
    ? counts.byStatus.available + counts.byStatus.unconfirmed + counts.byStatus.occupied
    : counts.byStatus[status];
}

export function RoomStatusChips({
  counts,
  active,
  testId,
  className,
}: {
  counts: CatalogRoomCounts;
  // The current filter of the room list; undefined when no chip is current.
  active?: RoomStatus | null;
  testId: string;
  className: string;
}) {
  return (
    <ul className={className}>
      {ROOM_LIST_CHIPS.map((chip) => {
        const current = active !== undefined && chip.status === active;
        return (
          // relative: the sr-only part of "Belum" is absolutely placed; without
          // a placed ancestor inside the sideways-scrolling row it escaped the
          // row's clipping and widened the 360 px page (panel-figma-v4 Task 8).
          <li key={chip.label} className="relative shrink-0">
            <Link
              href={roomListHref(chip.status)}
              data-testid={testId}
              data-status={chip.status ?? "all"}
              aria-current={current ? "page" : undefined}
              className={chipClass({ active: current })}
            >
              {chip.label}
              {chip.accessibleLabel !== chip.label && (
                <span className="sr-only">{chip.accessibleLabel.slice(chip.label.length)}</span>
              )}{" "}
              <span data-testid={`${testId}-count`}>{chipCount(counts, chip.status)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
