// panel-figma-v4 R9.5, Q2 ([turunan PF20]): the rooms of the "Kamar" card of
// the dashboard from 1024 px. Pure, over the rooms listAdminRooms() already
// read for the boxes, so the card and the boxes come from one read.

export const RECENT_ROOMS_LIMIT = 6;

type RecentRoomFields = {
  code: string;
  isActive: boolean;
  verificationStatus: string;
  statusUpdatedAt: string | null;
};

// The catalogue rooms (active and verified), the latest status time first;
// rooms without a time come last; ties by code. Never changes the input.
export function recentCatalogRooms<T extends RecentRoomFields>(rooms: readonly T[], limit = RECENT_ROOMS_LIMIT): T[] {
  const time = (room: T) => (room.statusUpdatedAt === null ? Number.NEGATIVE_INFINITY : Date.parse(room.statusUpdatedAt));
  return rooms
    .filter((room) => room.isActive && room.verificationStatus === "verified")
    .slice()
    .sort((a, b) => {
      const difference = time(b) - time(a);
      if (difference !== 0 && !Number.isNaN(difference)) return difference;
      return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
    })
    .slice(0, limit);
}
