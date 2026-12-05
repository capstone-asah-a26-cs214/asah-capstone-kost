// "Kamar lain yang mirip" on the page of an occupied or unconfirmed room
// (spec catalog-reach R4; design 6). A fixed rule, the same for every
// visitor and without any visitor data: not a personal recommendation
// (CLAUDE.md section 6). A plain function over public rooms.

import { PRIVATE_BATHROOM_LABEL } from "@/lib/room-filter";
import { shownStatus } from "@/lib/room-format";
import type { HouseLocation, RoomStatus } from "@/lib/schemas/room";

export const SIMILAR_ROOMS_TITLE = "Kamar lain yang mirip";
export const SIMILAR_ROOMS_NOTE = "Kamar tersedia dengan AC dan kamar mandi yang sama.";
export const SIMILAR_ROOMS_LIMIT = 3;

export type SimilarRoomFacts = {
  code: string;
  status: RoomStatus | string;
  hasAc: boolean;
  houseLocation: HouseLocation;
  monthlyPrice: number | null;
  facilities: readonly string[];
  isDataSimulated: boolean;
  isStatusSimulated: boolean;
};

// [turunan CR3] The ensuite bathroom is the standard facility key
// private_bathroom, which reaches the public shape as its label.
function hasPrivateBathroom(room: SimilarRoomFacts): boolean {
  return room.facilities.includes(PRIVATE_BATHROOM_LABEL);
}

// The page shows the section only for these statuses (R4.1, R4.7).
export function wantsSimilarRooms(status: string): boolean {
  const shown = shownStatus(status);
  return shown === "occupied" || shown === "unconfirmed";
}

// Up to `limit` public rooms (the caller passes public rooms only) that are
// available, not simulated, not the room itself, with the same AC and the
// same ensuite bathroom (R4.2), ordered by the same house first, then the
// smallest price difference, then code (R4.3). [turunan CR4] A room without
// a price comes after the rooms with one; when the room itself has no
// price, the difference is not used.
export function similarRooms<Room extends SimilarRoomFacts>(
  base: SimilarRoomFacts,
  rooms: readonly Room[],
  limit: number = SIMILAR_ROOMS_LIMIT,
): Room[] {
  const bathroom = hasPrivateBathroom(base);
  const candidates = rooms.filter(
    (room) =>
      room.code !== base.code &&
      room.status === "available" &&
      !room.isDataSimulated &&
      !room.isStatusSimulated &&
      room.hasAc === base.hasAc &&
      hasPrivateBathroom(room) === bathroom,
  );
  const priceGap = (room: Room): number => {
    if (base.monthlyPrice === null) return 0;
    if (room.monthlyPrice === null) return Number.POSITIVE_INFINITY;
    return Math.abs(room.monthlyPrice - base.monthlyPrice);
  };
  return [...candidates]
    .sort((a, b) => {
      const house = Number(a.houseLocation !== base.houseLocation) - Number(b.houseLocation !== base.houseLocation);
      if (house !== 0) return house;
      const gapA = priceGap(a);
      const gapB = priceGap(b);
      if (gapA !== gapB) return gapA < gapB ? -1 : 1;
      return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
    })
    .slice(0, limit);
}
