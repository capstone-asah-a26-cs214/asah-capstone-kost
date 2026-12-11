// Order of the public catalogue (public-catalog R1.4, CP2). A plain function
// without server or browser dependencies; listPublicRooms keeps its order by
// code, since the chat and "Paling banyak ditanyakan" use it too.

import { HOUSE_LABELS, shownStatus } from "@/lib/room-format";
import type { HouseLocation, RoomStatus } from "@/lib/schemas/room";

// [Jawaban 6] Available first, then unconfirmed, then occupied.
const GROUP_ORDER: Record<RoomStatus, number> = {
  available: 0,
  unconfirmed: 1,
  occupied: 2,
};

function compareCodes(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// public-figma-v4 Task 18 (design.md 9.4 (a)): the count line of the "no free
// room" card, from the data. Occupied and unconfirmed rooms are named apart;
// an unconfirmed room is never counted as occupied (owner, 11 December 2026).
// Null when both are 0, which the catalogue never asks for (no room at all
// shows the empty catalogue instead).
export function roomsInfoCountText(occupied: number, unconfirmed: number): string | null {
  const parts = [
    occupied > 0 ? `${occupied} kamar terisi` : null,
    unconfirmed > 0 ? `${unconfirmed} kamar belum terkonfirmasi` : null,
  ].filter((part): part is string => part !== null);
  return parts.length === 0 ? null : `${parts.join(" dan ")} saat ini.`;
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

// public-figma-v4 R6.1, R6.2, R6.5 (design.md 7.1; Q1, owner's default
// answer): the "Mulai dari" price is the lowest monthly price among the rooms
// a visitor can rent now: available, with neither simulated data nor a
// simulated status, and a positive finite price. Null when the rooms could not
// be read or none qualifies, so the price block is left out; there is no
// fallback or sample value.
type StartingPriceRoom = {
  status: string;
  monthlyPrice: number | null;
  isDataSimulated: boolean;
  isStatusSimulated: boolean;
};

export function startingMonthlyPrice(rooms: readonly StartingPriceRoom[] | null): number | null {
  if (rooms === null) return null;
  let lowest: number | null = null;
  for (const room of rooms) {
    if (shownStatus(room.status) !== "available") continue;
    if (room.isDataSimulated || room.isStatusSimulated) continue;
    const price = room.monthlyPrice;
    if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) continue;
    if (lowest === null || price < lowest) lowest = price;
  }
  return lowest;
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

// public-redesign R4 (design.md 5.1): rooms are grouped per house (today for
// the status grid of public-figma-v4). A room whose houseLocation is empty or not
// "front"/"back" (an old document; the Firestore readers only cast the value)
// goes to the "unknown" group, last, so no room is ever dropped (R4.8).

export type HouseGroupKey = HouseLocation | "unknown";
export type HouseGroup<T> = { house: HouseGroupKey; rooms: T[] };

export const UNKNOWN_HOUSE_LABEL = "Letak belum dicatat";

export const HOUSE_GROUP_LABELS: Record<HouseGroupKey, string> = {
  front: HOUSE_LABELS.front,
  back: HOUSE_LABELS.back,
  unknown: UNKNOWN_HOUSE_LABEL,
};

const HOUSE_GROUP_ORDER: readonly HouseGroupKey[] = ["front", "back", "unknown"];

export function houseGroupKey(value: unknown): HouseGroupKey {
  return value === "front" || value === "back" ? value : "unknown";
}

// The house of a room as text, never undefined: "Letak belum dicatat" for an
// empty or unknown value (R4.3, R4.8).
export function houseLabel(value: unknown): string {
  return HOUSE_GROUP_LABELS[houseGroupKey(value)];
}

// Rooms already in catalogue order (sortCatalogRooms) keep that order inside
// each house. Groups come front, back, unknown; empty groups are left out, and
// the rooms out always number the rooms in.
export function groupRoomsByHouse<T extends { houseLocation: unknown }>(rooms: readonly T[]): HouseGroup<T>[] {
  const byHouse = new Map<HouseGroupKey, T[]>();
  for (const room of rooms) {
    const key = houseGroupKey(room.houseLocation);
    const list = byHouse.get(key);
    if (list) list.push(room);
    else byHouse.set(key, [room]);
  }
  return HOUSE_GROUP_ORDER.flatMap((house) => {
    const list = byHouse.get(house);
    return list ? [{ house, rooms: list }] : [];
  });
}
