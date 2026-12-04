// The plan of `npm run remove-shared-room-facilities` for one room (owner
// decision, 4 December 2026; chatbot-conversation design 12.7). Pure, so it
// is tested without Firestore; the script only reads, prints, and writes.
//
// The manager recorded parking as a facility of each room ("Parkir", and the
// typo "Parki"), while the kost profile already holds "Parkir motor" as a
// shared facility. Only those two entries leave the room's list of other
// facilities: an entry matches when, in lower case with the spaces at the
// ends trimmed and runs of spaces made one, it is exactly "parkir" or
// "parki". There is no other loose matching, so "Parkir motor" or
// "Parkiran" stay. Standard facility keys are never touched.

export const REMOVED_ENTRIES: readonly string[] = ["parkir", "parki"];

export type CleanupRecord = {
  code: string;
  otherFacilities: unknown;
};

export type CleanupPlan =
  | { code: string; action: "skip" }
  | { code: string; action: "update"; removed: string[]; otherFacilities: string[] }
  | { code: string; action: "conflict"; reason: string };

export const NOT_A_LIST_REASON = "fasilitas lainnya bukan daftar teks. Periksa kamar ini di panel.";

export function normalizeEntry(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isRemovedEntry(value: string): boolean {
  return REMOVED_ENTRIES.includes(normalizeEntry(value));
}

export function planSharedFacilityCleanup(record: CleanupRecord): CleanupPlan {
  const { code, otherFacilities } = record;
  // A room without the field has nothing to remove.
  if (otherFacilities === undefined || otherFacilities === null) return { code, action: "skip" };
  if (!Array.isArray(otherFacilities) || otherFacilities.some((value) => typeof value !== "string")) {
    return { code, action: "conflict", reason: NOT_A_LIST_REASON };
  }
  const entries = otherFacilities as string[];
  const removed = entries.filter(isRemovedEntry);
  if (removed.length === 0) return { code, action: "skip" };
  return { code, action: "update", removed, otherFacilities: entries.filter((value) => !isRemovedEntry(value)) };
}
