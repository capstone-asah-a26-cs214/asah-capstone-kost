import "server-only";

import {
  expiredAvailableFromRooms,
  roomCompletenessIssues,
  type CompletenessIssue,
  type ExpiredAvailability,
} from "@/lib/room-completeness";
import { isSimulatedRoom } from "@/lib/room-format";
import { wibDate } from "./day";
import { summarizeCatalogRooms, type AdminRoom, type CatalogRoomCounts } from "./rooms";

// The numbers of the dashboard /pengelola (spec room-dashboard, design
// "summarizeDashboard", D2). Everything comes from one list of rooms, the one
// read of listAdminRooms, through the functions of /pengelola/kamar, so the
// dashboard, the room list, and the catalogue always agree (R3.1;
// project-foundation 7.7). The shape has no count per status that includes
// drafts, so no screen can show two different numbers under the same status
// label (R1.6).

// A room hidden by default behind "Tampilkan kamar nonaktif (N)"
// (room-management R12.6): an active draft or an inactive room.
export type HiddenRoom = { code: string; kind: "draft" | "inactive" };

export type DashboardSummary = {
  // The catalogue rooms, active and verified: the sum of the three count
  // boxes (room-management R12.5, owner 8 December 2026; it replaced R1.2's
  // "active rooms, drafts included").
  total: number;
  // The count boxes and the drafts, as /pengelola/kamar shows them
  // (summarizeCatalogRooms(rooms); R1.3, R1.4; room-management K16).
  catalog: CatalogRoomCounts;
  // The active drafts by code, then the inactive rooms by code
  // (room-management R12.6; it replaced the inactive line of R1.7).
  hiddenRooms: HiddenRoom[];
  // Active rooms with simulated data or a simulated status (R1.9).
  simulated: number;
  // The latest statusUpdatedAt among active rooms, ISO, or null (R2.1, R2.3).
  lastStatusUpdatedAt: string | null;
  // When the numbers were computed, ISO (R2.2).
  computedAt: string;
  // catalog-reach R1: active, non-simulated rooms missing a photo, a size,
  // facilities, or an update in the last 30 days, ordered by code; drafts
  // carry isDraft (room-management R12.7).
  incompleteRooms: CompletenessIssue[];
  // catalog-reach R3.4: occupied catalogue rooms whose availableFrom has
  // passed (room-management R12.8).
  expiredAvailability: ExpiredAvailability[];
};

export function summarizeDashboard(rooms: readonly AdminRoom[], computedAt: Date): DashboardSummary {
  const drafts: HiddenRoom[] = [];
  const inactive: HiddenRoom[] = [];
  let simulated = 0;
  let lastStatusUpdatedAt: string | null = null;
  for (const room of rooms) {
    if (room.isActive !== true) {
      inactive.push({ code: room.code, kind: "inactive" });
      continue;
    }
    if (room.verificationStatus !== "verified") drafts.push({ code: room.code, kind: "draft" });
    if (isSimulatedRoom(room)) simulated += 1;
    // ISO strings in UTC from toIsoString compare in time order.
    if (room.statusUpdatedAt !== null && (lastStatusUpdatedAt === null || room.statusUpdatedAt > lastStatusUpdatedAt)) {
      lastStatusUpdatedAt = room.statusUpdatedAt;
    }
  }
  const catalog = summarizeCatalogRooms(rooms);
  const byCode = (a: HiddenRoom, b: HiddenRoom) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
  return {
    total: catalog.byStatus.available + catalog.byStatus.unconfirmed + catalog.byStatus.occupied,
    catalog,
    hiddenRooms: [...drafts.sort(byCode), ...inactive.sort(byCode)],
    simulated,
    lastStatusUpdatedAt,
    computedAt: computedAt.toISOString(),
    incompleteRooms: roomCompletenessIssues(rooms, computedAt),
    expiredAvailability: expiredAvailableFromRooms(rooms, wibDate(computedAt)),
  };
}
