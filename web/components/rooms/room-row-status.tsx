"use client";

import { RoomStatusSegment } from "@/components/rooms/room-status-segment";
import type { RoomStatus } from "@/lib/schemas/room";
import { useRoomStatusSave } from "./use-room-status-save";

// panel-figma-v4 R11 ([turunan PF23]; design.md 6.4 and 7.2): the status
// segment of one active row of the room list, saved on tap through the hook
// the edit page shares (use-room-status-save.ts). Only this row is busy while
// it saves. Before the page is hydrated (no JavaScript, R11.13) the segment is
// disabled; the row's link still opens the edit page.

export function RoomRowStatus({
  code,
  status,
  availableFrom,
}: {
  code: string;
  status: RoomStatus;
  availableFrom: string | null;
}) {
  const { value, pending, ready, select } = useRoomStatusSave(code, status, availableFrom);
  return (
    <RoomStatusSegment
      code={code}
      value={value}
      pending={pending}
      onSelect={ready ? (next) => void select(next) : undefined}
    />
  );
}
