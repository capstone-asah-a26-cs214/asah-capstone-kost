import { readPromotionPriority } from "@/lib/server/promotion-priority";
import type { PublicRoom } from "@/lib/server/rooms";
import { PromotionPriorityView } from "./promotion-priority-view";

// Stream this section independently so copying does not wait on the extra reads.
export async function PromotionPrioritySection({ rooms, now }: { rooms: readonly PublicRoom[]; now: Date }) {
  const priority = await readPromotionPriority(rooms, now);
  return <PromotionPriorityView priority={priority} />;
}
