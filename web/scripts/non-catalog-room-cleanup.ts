// The pure part of scripts/delete-non-catalog-rooms.ts (room-management R13;
// design K25 to K27; owner decision of 8 December 2026: Kost Umik Susi has
// only the 20 rooms of the public catalogue, and every other room document is
// deleted once, with a full backup first). No Firestore, Storage, or file
// system here, so every rule is tested on its own.

import { createHash } from "node:crypto";

// R13.4: the catalogue must hold exactly this many rooms, before and after.
export const EXPECTED_PUBLIC_ROOMS = 20;

export const BACKUP_MANIFEST_FILE = "manifest.json";

// A stored room as the backup read gives it (rooms.ts, RoomDocumentBackup).
export type RawRoom = { code: string; data: Record<string, unknown> };

// The rule of isPublicRoom in lib/server/rooms.ts: active and verified.
export function isCatalogRoomData(data: Record<string, unknown>): boolean {
  return data.isActive === true && data.verificationStatus === "verified";
}

export type CleanupRefusal =
  | { kind: "public-count"; publicRooms: number }
  | { kind: "public-target"; codes: string[] };

export type CleanupPlan = {
  targets: RawRoom[];
  publicCodes: string[];
  refusals: CleanupRefusal[];
};

// R13.1, R13.4, R13.5. A target is every room that is not public. The second
// refusal can only fire if the rule of the targets is changed by mistake; it
// is the check the negative experiment removes.
export function planCleanup(rooms: readonly RawRoom[], targetFilter = (room: RawRoom) => !isCatalogRoomData(room.data)): CleanupPlan {
  const sorted = [...rooms].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  const targets = sorted.filter(targetFilter);
  const publicCodes = sorted.filter((room) => isCatalogRoomData(room.data)).map((room) => room.code);
  const refusals: CleanupRefusal[] = [];
  if (publicCodes.length !== EXPECTED_PUBLIC_ROOMS) {
    refusals.push({ kind: "public-count", publicRooms: publicCodes.length });
  }
  const publicTargets = targets.filter((room) => isCatalogRoomData(room.data)).map((room) => room.code);
  if (publicTargets.length > 0) refusals.push({ kind: "public-target", codes: publicTargets });
  return { targets, publicCodes, refusals };
}

export function refusalText(refusal: CleanupRefusal): string {
  switch (refusal.kind) {
    case "public-count":
      return `Ditolak: kamar publik ${refusal.publicRooms}, bukan tepat ${EXPECTED_PUBLIC_ROOMS}. Tidak ada yang dihapus.`;
    case "public-target":
      return `Ditolak: sasaran aktif dan terverifikasi (${refusal.codes.join(", ")}). Tidak ada yang dihapus.`;
  }
}

// R13.10: after the write, exactly the expected number of rooms is left, and
// every one of them is public.
export function remainingProblem(rooms: readonly RawRoom[]): string | null {
  const nonPublic = rooms.filter((room) => !isCatalogRoomData(room.data)).length;
  if (rooms.length !== EXPECTED_PUBLIC_ROOMS || nonPublic > 0) {
    return `Sesudah penghapusan tersisa ${rooms.length} kamar (${nonPublic} bukan publik), bukan tepat ${EXPECTED_PUBLIC_ROOMS} kamar publik.`;
  }
  return null;
}

// --- Related data (K27). Counted only; nothing of it is deleted (R13.9).

export type RelatedCounts = {
  statusEvents: number;
  whatsappClicks: number;
  roomVisits: number;
  maintenanceLogs: number;
};

export type RelatedSources = {
  statusEvents: readonly { roomCode?: unknown }[];
  clickDays: readonly { counts?: unknown }[];
  visitDays: readonly { rooms?: unknown }[];
  maintenanceLogs: readonly { location?: unknown }[];
};

function countIn(map: unknown, code: string): number {
  if (map === null || typeof map !== "object") return 0;
  const value = (map as Record<string, unknown>)[code];
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function relatedCounts(code: string, sources: RelatedSources): RelatedCounts {
  return {
    statusEvents: sources.statusEvents.filter((event) => event.roomCode === code).length,
    whatsappClicks: sources.clickDays.reduce((sum, day) => sum + countIn(day.counts, code), 0),
    roomVisits: sources.visitDays.reduce((sum, day) => sum + countIn(day.rooms, code), 0),
    maintenanceLogs: sources.maintenanceLogs.filter((log) => log.location === code).length,
  };
}

// --- The report line of one target (R13.6). Only the fields the owner asked
// for: no name, price, facilities, or any other field of a room.

function text(value: unknown): string {
  return typeof value === "string" && value !== "" ? value : "-";
}

function timestampText(value: unknown): string {
  if (value !== null && typeof value === "object" && typeof (value as { __timestamp?: unknown }).__timestamp === "string") {
    return (value as { __timestamp: string }).__timestamp;
  }
  return "-";
}

export function photoEntryCount(data: Record<string, unknown>): number {
  return Array.isArray(data.photos) ? data.photos.length : 0;
}

export function targetLine(room: RawRoom, objects: number, related: RelatedCounts): string {
  const data = room.data;
  return [
    `sasaran ${room.code}:`,
    `aktif=${data.isActive === true ? "ya" : "tidak"}`,
    `verifikasi=${text(data.verificationStatus)}`,
    `sumber_data=${text(data.dataSource)}`,
    `status=${text(data.status)}`,
    `foto=${photoEntryCount(data)} (objek ${objects})`,
    `updatedAt=${timestampText(data.updatedAt)}`,
    `roomStatusEvents=${related.statusEvents}`,
    `klik_wa=${related.whatsappClicks}`,
    `kunjungan=${related.roomVisits}`,
    `perawatan=${related.maintenanceLogs}`,
    "chatEvents=tidak menyimpan kode kamar",
  ].join(" ");
}

// --- The backup (K25).

export type ManifestObject = { path: string; size: number; md5: string };
export type ManifestTarget = { code: string; objects: ManifestObject[] };
export type BackupManifest = { createdAt: string; targets: ManifestTarget[] };

// md5 in base64, the form Cloud Storage reports.
export function md5Base64(content: Buffer): string {
  return createHash("md5").update(content).digest("base64");
}

// The folder layout: rooms/<code>.json and photos/<object path without the
// leading "rooms/">. A path outside rooms/<code>/ is refused.
export function roomFileName(code: string): string {
  return `rooms/${code}.json`;
}

export function photoFileName(code: string, objectPath: string): string {
  const prefix = `rooms/${code}/`;
  if (!objectPath.startsWith(prefix) || objectPath.includes("..")) {
    throw new Error(`Path objek di luar ${prefix}.`);
  }
  return `photos/${code}/${objectPath.slice(prefix.length)}`;
}

export function objectPrefix(code: string): string {
  return `rooms/${code}/`;
}

// What the bucket holds now, per target code.
export type LiveObject = { path: string; size: number; md5: string | null };

// The files of a backup folder as read back: their size and md5, or absent.
export type BackupFileCheck = { exists: boolean; size: number; md5: string };

// R13.7, R13.8: the backup covers every current target. Each target is in the
// manifest, has its JSON with the same code, and every object under its
// prefix in the bucket has a copy of the same size and md5 (and the bucket's
// md5 when it reports one); the manifest names no object the bucket no longer
// has. Codes in the manifest that are no longer targets are left alone: they
// were deleted by an earlier run (R13.11). Returns the problems, empty when
// it matches.
export function checkBackup(
  manifest: BackupManifest | null,
  targets: readonly RawRoom[],
  liveObjects: ReadonlyMap<string, readonly LiveObject[]>,
  readFile: (name: string) => BackupFileCheck,
  readRoomJson: (code: string) => RawRoom | null,
): string[] {
  if (!manifest) return [`${BACKUP_MANIFEST_FILE} tidak ada atau tidak terbaca.`];
  const problems: string[] = [];
  for (const room of targets) {
    const target = manifest.targets.find((item) => item.code === room.code);
    if (!target) {
      problems.push(`${room.code}: tidak ada di cadangan.`);
      continue;
    }
    const json = readRoomJson(target.code);
    if (!json || json.code !== target.code) problems.push(`${target.code}: JSON dokumen tidak ada atau tidak cocok.`);
    const live = liveObjects.get(target.code) ?? [];
    const livePaths = live.map((object) => object.path).sort();
    const manifestPaths = target.objects.map((object) => object.path).sort();
    if (JSON.stringify(livePaths) !== JSON.stringify(manifestPaths)) {
      problems.push(`${target.code}: objek di Storage (${livePaths.length}) tidak sama dengan cadangan (${manifestPaths.length}).`);
    }
    for (const object of target.objects) {
      const file = readFile(photoFileName(target.code, object.path));
      if (!file.exists) {
        problems.push(`${target.code}: salinan ${object.path} tidak ada.`);
        continue;
      }
      if (file.size !== object.size || file.md5 !== object.md5) {
        problems.push(`${target.code}: salinan ${object.path} tidak sama dengan manifest.`);
      }
      const liveObject = live.find((item) => item.path === object.path);
      if (liveObject && (liveObject.size !== object.size || (liveObject.md5 !== null && liveObject.md5 !== object.md5))) {
        problems.push(`${target.code}: ${object.path} di Storage berubah sejak dicadangkan.`);
      }
    }
  }
  return problems;
}

// R13.11: codes of the manifest that no longer have a room document; their
// objects left in the bucket (after a failure part-way) may be deleted.
export function leftoverCodes(manifest: BackupManifest | null, rooms: readonly RawRoom[]): string[] {
  if (!manifest) return [];
  const existing = new Set(rooms.map((room) => room.code));
  return manifest.targets.map((target) => target.code).filter((code) => !existing.has(code));
}
