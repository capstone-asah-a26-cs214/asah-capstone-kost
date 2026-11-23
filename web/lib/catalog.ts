// Order of the public catalogue (public-catalog R1.4, CP2). A plain function
// without server or browser dependencies; listPublicRooms keeps its order by
// code, since the chat and "Paling banyak ditanyakan" use it too.

import { shownStatus } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";

// [Jawaban 6] Available first, then unconfirmed, then occupied.
const GROUP_ORDER: Record<RoomStatus, number> = {
  available: 0,
  unconfirmed: 1,
  occupied: 2,
};

function compareCodes(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// A new array in catalogue order; the input is left as it is. Inside a group
// the rooms follow their code. A status outside the three values goes to the
// unconfirmed group, never to the available one.
export function sortCatalogRooms<T extends { code: string; status: string }>(rooms: readonly T[]): T[] {
  return [...rooms].sort(
    (a, b) =>
      GROUP_ORDER[shownStatus(a.status)] - GROUP_ORDER[shownStatus(b.status)] || compareCodes(a.code, b.code),
  );
}
