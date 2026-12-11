import { HOUSE_FILTER_VALUES } from "@/lib/room-filter";
import { acLabel } from "@/lib/room-format";
import type { HouseLocation } from "@/lib/schemas/room";

// panel-figma-v4 R9.5, R10.7 ([turunan PF20, PF22]): the short facts line of a
// room in the panel, "tipe · AC/Tanpa AC · depan/belakang", shared by the
// "Kamar" card of the dashboard and the rows of the room list. Pure.

export function roomFactsText(room: { roomType: string; hasAc: boolean; houseLocation: HouseLocation }): string {
  return `${room.roomType} · ${acLabel(room.hasAc)} · ${HOUSE_FILTER_VALUES[room.houseLocation]}`;
}
