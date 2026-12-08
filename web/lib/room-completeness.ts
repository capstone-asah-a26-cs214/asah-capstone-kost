// The dashboard's card "Data kamar yang perlu dilengkapi" and its reminder of
// passed dates (spec catalog-reach R1, R3.4; design 5). Plain functions over
// the manager's shape of a room, without server or browser dependencies, so
// the dashboard and the read-only script report-room-completeness give the
// same answer from the same rule.

import { isExpiredAvailableFrom } from "@/lib/available-from";
import { isSimulatedRoom } from "@/lib/room-format";
import type { RoomSource, RoomStatus, VerificationStatus } from "@/lib/schemas/room";

export const COMPLETENESS_TITLE = "Data kamar yang perlu dilengkapi";
export const COMPLETENESS_ALL_DONE_TEXT = "Semua data kamar aktif sudah lengkap.";
export const COMPLETENESS_NOTE = "Kamar aktif saja, draf termasuk. Kamar simulasi tidak dihitung.";
export const EXPIRED_AVAILABLE_FROM_TITLE = "Tanggal tersedia sudah lewat, perbarui status";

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

// The reasons of one room, in the fixed order of COMPLETENESS_REASONS (R1.2).
export function completenessReasons(room: CompletenessRoom, now: Date): CompletenessReason[] {
  const reasons: CompletenessReason[] = [];
  if (room.photos.length === 0) reasons.push("no_photo");
  if (room.roomLengthM === null || room.roomWidthM === null) reasons.push("no_size");
  const otherFacilities = room.otherFacilities.filter((item) => item.trim() !== "");
  if (room.facilities.length === 0 && otherFacilities.length === 0) reasons.push("no_facilities");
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
