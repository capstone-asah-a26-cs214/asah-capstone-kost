import { ROOM_STATUSES, type RoomStatus } from "@/lib/schemas/room";

// panel-figma-v4 R3.3, R11 ([turunan PF11]; design.md 4): the keys of the
// room status segment (components/rooms/room-status-segment.tsx). A plain
// function, so the rule is tested without a browser. The arrows, Home, and
// End move the focus between the three options without saving; Enter and
// Space save the focused option. The segment leaves Enter and Space to the
// native button click, so a key press saves once.

export const SEGMENT_STATUSES: readonly RoomStatus[] = ROOM_STATUSES;

export type SegmentKeyAction = { kind: "focus"; index: number } | { kind: "select"; index: number } | { kind: "none" };

export function segmentKeyAction(key: string, index: number, count: number = SEGMENT_STATUSES.length): SegmentKeyAction {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return { kind: "focus", index: (index + 1) % count };
    case "ArrowLeft":
    case "ArrowUp":
      return { kind: "focus", index: (index - 1 + count) % count };
    case "Home":
      return { kind: "focus", index: 0 };
    case "End":
      return { kind: "focus", index: count - 1 };
    case "Enter":
    case " ":
      return { kind: "select", index };
    default:
      return { kind: "none" };
  }
}
