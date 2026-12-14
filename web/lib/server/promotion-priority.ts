import "server-only";

import { computePromotionPriority, promotionCandidates, type PromotionPriority } from "@/lib/room-promotion-priority";
import { listOpenMaintenanceLogs } from "./maintenance-logs";
import { listRoomStatusEvents } from "./room-status-events";
import type { PublicRoom } from "./rooms";
import { settle } from "./settle";

export async function readPromotionPriority(
  rooms: readonly PublicRoom[],
  now: Date,
  readers = { listOpenMaintenanceLogs, listRoomStatusEvents },
): Promise<PromotionPriority | null> {
  const candidates = promotionCandidates(rooms);
  if (!candidates.length) return null;

  const [maintenance, history] = await Promise.all([
    settle(readers.listOpenMaintenanceLogs),
    settle(readers.listRoomStatusEvents),
  ]);
  return computePromotionPriority(candidates, maintenance, history, now);
}
