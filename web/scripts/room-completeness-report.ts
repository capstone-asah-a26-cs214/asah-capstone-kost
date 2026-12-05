// The pure part of scripts/report-room-completeness.ts (spec catalog-reach
// task 14, R1.7, [turunan] CR14): from the rooms the dashboard reads to the
// lines the script prints. Only counts, room codes, and reason keys are
// printed: no name, price, address, or any other field of a room.

import { type CompletenessRoom, expiredAvailableFromRooms, roomCompletenessIssues } from "@/lib/room-completeness";

export function completenessReportLines(rooms: readonly CompletenessRoom[], now: Date, today: string): string[] {
  const issues = roomCompletenessIssues(rooms, now);
  const expired = expiredAvailableFromRooms(rooms, today);
  return [
    `rooms_read=${rooms.length}`,
    `incomplete_count=${issues.length}`,
    ...issues.map((issue) => `incomplete code=${issue.code} reasons=${issue.reasons.join(",")}`),
    `expired_available_from_count=${expired.length}`,
    ...expired.map((item) => `expired_available_from code=${item.code}`),
  ];
}
