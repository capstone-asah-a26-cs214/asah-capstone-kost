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

// [turunan C3, C17] The facilities of a card: at most four labels, then
// ", dan {n} lainnya" for the rest. Null when the room has none, so the card
// leaves the line out. The room page lists them all.
export const CARD_FACILITY_LIMIT = 4;

export function cardFacilityText(facilities: readonly string[]): string | null {
  if (facilities.length === 0) return null;
  const shown = facilities.slice(0, CARD_FACILITY_LIMIT).join(", ");
  const rest = facilities.length - CARD_FACILITY_LIMIT;
  return rest > 0 ? `${shown}, dan ${rest} lainnya` : shown;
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
