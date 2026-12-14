// The rooms with missing data and the passed dates of the dashboard (spec
// catalog-reach R1, R3.4; design 5). Plain functions over the manager's shape
// of a room, without server or browser dependencies, so the dashboard and the
// read-only script report-room-completeness give the same answer from the
// same rule. panel-figma-v4 R8.1 (K7): the dashboard shows them as items of
// "Perlu perhatian" (lib/panel-attention.ts), so the titles of the old card
// and reminder are gone.

import { isExpiredAvailableFrom } from "@/lib/available-from";
import { isSimulatedRoom } from "@/lib/room-format";
import type { RoomSource, RoomStatus, VerificationStatus } from "@/lib/schemas/room";

// [turunan CR1] 30 days of 24 hours before the moment of counting.
export const STALE_DAYS = 30;
const STALE_MS = STALE_DAYS * 24 * 60 * 60 * 1000;

export const COMPLETENESS_REASONS = ["no_photo", "no_size", "no_facilities", "stale"] as const;
export type CompletenessReason = (typeof COMPLETENESS_REASONS)[number];

export const COMPLETENESS_REASON_LABELS: Record<CompletenessReason, string> = {
  no_photo: "Belum ada foto",
  no_size: "Ukuran belum diisi",
  no_facilities: "Fasilitas belum diisi",
  stale: "Belum diperbarui lebih dari 30 hari",
};

export type CompletenessRoom = {
  code: string;
  isActive: boolean;
  verificationStatus: VerificationStatus;
  dataSource: RoomSource;
  statusSource: RoomSource;
  status: RoomStatus;
  availableFrom: string | null;
  photos: readonly unknown[];
  roomLengthM: number | null;
  roomWidthM: number | null;
  facilities: readonly string[];
  otherFacilities: readonly string[];
  updatedAt: string | null;
};

// isDraft: the room is active but not verified yet; the card labels it "draf"
// (room-management R12.7, owner 8 December 2026).
export type CompletenessIssue = { code: string; reasons: CompletenessReason[]; isDraft: boolean };

function counted(room: CompletenessRoom): boolean {
  return room.isActive === true && !isSimulatedRoom(room);
}

// The reminder of passed dates names catalogue rooms only, active and verified
// (room-management R12.8, owner 8 December 2026).
function inCatalog(room: CompletenessRoom): boolean {
  return counted(room) && room.verificationStatus === "verified";
}

export type MissingRoomDetail = Exclude<CompletenessReason, "stale">;

// Public rooms already include the free-text facilities in facilities.
export function missingRoomDetails(
  room: Pick<CompletenessRoom, "photos" | "roomLengthM" | "roomWidthM" | "facilities"> &
    Partial<Pick<CompletenessRoom, "otherFacilities">>,
): MissingRoomDetail[] {
  const reasons: MissingRoomDetail[] = [];
  if (room.photos.length === 0) reasons.push("no_photo");
  if (room.roomLengthM === null || room.roomWidthM === null) reasons.push("no_size");
  if (room.facilities.length === 0 && !room.otherFacilities?.some((item) => item.trim() !== "")) {
    reasons.push("no_facilities");
  }
  return reasons;
}

// The reasons of one room, in the fixed order of COMPLETENESS_REASONS (R1.2).
export function completenessReasons(room: CompletenessRoom, now: Date): CompletenessReason[] {
  const reasons: CompletenessReason[] = missingRoomDetails(room);
  const updated = room.updatedAt === null ? Number.NaN : Date.parse(room.updatedAt);
  if (!Number.isFinite(updated) || now.getTime() - updated > STALE_MS) reasons.push("stale");
  return reasons;
}

// Active rooms that are not simulated, drafts included, with at least one
// reason, ordered by code (R1.2, R1.3, R1.5; room-management R12.7).
export function roomCompletenessIssues(rooms: readonly CompletenessRoom[], now: Date): CompletenessIssue[] {
  return rooms
    .filter(counted)
    .map((room) => ({
      code: room.code,
      reasons: completenessReasons(room, now),
      isDraft: room.verificationStatus !== "verified",
    }))
    .filter((issue) => issue.reasons.length > 0)
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

export type ExpiredAvailability = { code: string; availableFrom: string };

// Catalogue rooms (active, verified, non-simulated) that are occupied and
// whose date has passed, ordered by code (R3.4; room-management R12.8).
// Nothing here changes a status (R3.5).
export function expiredAvailableFromRooms(
  rooms: readonly CompletenessRoom[],
  today: string,
): ExpiredAvailability[] {
  return rooms
    .filter((room) => inCatalog(room) && isExpiredAvailableFrom(room, today))
    .map((room) => ({ code: room.code, availableFrom: room.availableFrom as string }))
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

export function completenessReasonText(reasons: readonly CompletenessReason[]): string {
  return reasons.map((reason) => COMPLETENESS_REASON_LABELS[reason]).join(", ");
}
