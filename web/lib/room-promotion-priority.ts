import {
  computeVacantSinceWib,
  diffWibDays,
  eventsByRoomSorted,
  toWibDateString,
  type IndicatorStatusEvent,
} from "@/lib/business-indicators";
import { missingRoomDetails, type MissingRoomDetail } from "@/lib/room-completeness";
import { filterAvailablePromotionRooms, isSimulatedPromotionRoom, type PromotionRoom } from "@/lib/room-promotion";
import { OPEN_MAINTENANCE_STATUSES, SHARED_LOCATION, type MaintenanceLog } from "@/lib/schemas/maintenance-log";
import type { Settled } from "@/lib/settled";

type PriorityRoom = Pick<PromotionRoom, "code" | "status" | "isDataSimulated" | "isStatusSimulated" | "facilities"> & {
  photos: readonly unknown[];
  roomLengthM: number | null;
  roomWidthM: number | null;
  statusUpdatedAt: string | null;
};

export type PromotionPriorityRow = {
  code: string;
  openCount: number;
  missing: MissingRoomDetail[];
  vacantDays: number | null;
};

export type PromotionPriorityGroups = Record<"inspect" | "complete" | "ready", PromotionPriorityRow[]>;

export type PromotionPriority = {
  groups: PromotionPriorityGroups | null;
  historyFailed: boolean;
};

// listPublicRooms has already checked activity and verification. Keep the
// original list, including its simulated rooms, for the manual share text.
export function promotionCandidates<T extends PriorityRoom>(publicRooms: readonly T[]): T[] {
  return filterAvailablePromotionRooms(publicRooms).filter((room) => !isSimulatedPromotionRoom(room));
}

export function computePromotionPriority(
  candidates: readonly PriorityRoom[],
  maintenance: Settled<readonly Pick<MaintenanceLog, "location" | "status">[]>,
  history: Settled<readonly IndicatorStatusEvent[]>,
  now: Date,
): PromotionPriority {
  // A failed maintenance read cannot establish that any room is ready.
  if (!maintenance.ok) return { groups: null, historyFailed: !history.ok };

  const openByCode = new Map<string, number>();
  for (const { location, status } of maintenance.value) {
    if (location === SHARED_LOCATION || !OPEN_MAINTENANCE_STATUSES.includes(status)) continue;
    openByCode.set(location, (openByCode.get(location) ?? 0) + 1);
  }

  const cutoff = now.getTime();
  const today = toWibDateString(now);
  const events = history.ok
    ? eventsByRoomSorted(history.value.filter(({ at }) => at !== null && Date.parse(at) <= cutoff))
    : null;

  const groups: PromotionPriorityGroups = { inspect: [], complete: [], ready: [] };
  for (const room of candidates) {
    const { code, statusUpdatedAt } = room;
    const openCount = openByCode.get(code) ?? 0;
    const missing = missingRoomDetails(room);
    const group = openCount ? "inspect" : missing.length ? "complete" : "ready";
    let vacantDays: number | null = null;
    if (group === "ready" && events && today) {
      const fallback = statusUpdatedAt && Date.parse(statusUpdatedAt) <= cutoff ? statusUpdatedAt : null;
      const since = computeVacantSinceWib({ statusUpdatedAt: fallback }, events.get(code) ?? []);
      if (since) vacantDays = diffWibDays(since, today);
    }
    groups[group].push({ code, openCount, missing, vacantDays });
  }

  // promotionCandidates is already in code order. Stable sorting keeps this
  // order for ties, including unknown durations, which follow zero days.
  groups.ready.sort((a, b) => (b.vacantDays ?? -1) - (a.vacantDays ?? -1));
  return { groups, historyFailed: !history.ok };
}
