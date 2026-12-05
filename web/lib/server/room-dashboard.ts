import "server-only";

import {
  expiredAvailableFromRooms,
  roomCompletenessIssues,
  type CompletenessIssue,
  type ExpiredAvailability,
} from "@/lib/room-completeness";
import { isSimulatedRoom } from "@/lib/room-format";
import { wibDate } from "./day";
import { summarizeCatalogRooms, summarizeRooms, type AdminRoom, type CatalogRoomCounts } from "./rooms";

// The numbers of the dashboard /pengelola (spec room-dashboard, design
// "summarizeDashboard", D2). Everything comes from one list of rooms, the one
// read of listAdminRooms, through the functions of /pengelola/kamar, so the
// dashboard, the room list, and the catalogue always agree (R3.1;
// project-foundation 7.7). The shape has no count per status that includes
// drafts, so no screen can show two different numbers under the same status
// label (R1.6).

export type DashboardSummary = {
  // Active rooms, drafts included (summarizeRooms(rooms).total; R1.2).
  total: number;
  // The count boxes and the drafts, as /pengelola/kamar shows them
  // (summarizeCatalogRooms(rooms); R1.3, R1.4; room-management K16).
  catalog: CatalogRoomCounts;
  // Rooms with isActive false; counted nowhere else (R1.7).
  inactive: number;
  // Active rooms with simulated data or a simulated status (R1.9).
  simulated: number;
  // The latest statusUpdatedAt among active rooms, ISO, or null (R2.1, R2.3).
  lastStatusUpdatedAt: string | null;
  // When the numbers were computed, ISO (R2.2).
  computedAt: string;
  // catalog-reach R1: active, non-simulated rooms missing a photo, a size,
  // facilities, or an update in the last 30 days, ordered by code.
  incompleteRooms: CompletenessIssue[];
  // catalog-reach R3.4: occupied rooms whose availableFrom has passed.
  expiredAvailability: ExpiredAvailability[];
};

export function summarizeDashboard(rooms: readonly AdminRoom[], computedAt: Date): DashboardSummary {
  let inactive = 0;
  let simulated = 0;
  let lastStatusUpdatedAt: string | null = null;
  for (const room of rooms) {
    if (room.isActive !== true) {
      inactive += 1;
      continue;
    }
    if (isSimulatedRoom(room)) simulated += 1;
    // ISO strings in UTC from toIsoString compare in time order.
    if (room.statusUpdatedAt !== null && (lastStatusUpdatedAt === null || room.statusUpdatedAt > lastStatusUpdatedAt)) {
      lastStatusUpdatedAt = room.statusUpdatedAt;
    }
  }
  return {
    total: summarizeRooms(rooms).total,
    catalog: summarizeCatalogRooms(rooms),
    inactive,
    simulated,
    lastStatusUpdatedAt,
    computedAt: computedAt.toISOString(),
    incompleteRooms: roomCompletenessIssues(rooms, computedAt),
    expiredAvailability: expiredAvailableFromRooms(rooms, wibDate(computedAt)),
  };
}
