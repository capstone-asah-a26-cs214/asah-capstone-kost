import {
  FACILITY_OPTIONS,
  type FacilityKey,
  inStandardOrder,
  isAirConditioningText,
  isFacilityKey,
} from "@/lib/schemas/facilities";

// The plan of `npm run migrate-facilities` for one room (room-management
// R11.6, design "Rencana migrasi", K10, K11). Pure, so it is tested without
// Firestore; the script only reads, prints, asks, and writes.

// What the repository gives the script for each room: the stored fields as
// they are, without the reading of old documents (K12).
export type FacilityRecord = {
  code: string;
  facilities: unknown;
  otherFacilities: unknown;
  hasAc: unknown;
};

export type FacilityPlan =
  | { code: string; action: "skip" }
  | { code: string; action: "update"; facilities: FacilityKey[]; otherFacilities: string[] }
  | { code: string; action: "conflict"; reason: string };

export const AC_CONFLICT_REASON =
  'fasilitas memuat "AC", tetapi kamar tercatat tanpa AC. Periksa kamar ini di panel; hasAc tidak diubah.';
export const NOT_TEXT_REASON = "fasilitas memuat isian yang bukan teks. Periksa kamar ini di panel.";

const KEY_BY_LABEL: ReadonlyMap<string, FacilityKey> = new Map(
  FACILITY_OPTIONS.map((option) => [option.label.toLowerCase(), option.key]),
);

// A room is in the new shape when every stored facility is a key and
// otherFacilities is a list. Such a room is skipped, so running the script
// again changes nothing (KP7).
function isNewShape(record: FacilityRecord): boolean {
  return (
    Array.isArray(record.facilities) &&
    record.facilities.every(isFacilityKey) &&
    Array.isArray(record.otherFacilities)
  );
}

export function planFacilityMigration(record: FacilityRecord): FacilityPlan {
  const { code } = record;
  if (isNewShape(record)) return { code, action: "skip" };

  const stored = [
    ...(Array.isArray(record.facilities) ? record.facilities : record.facilities === undefined ? [] : [record.facilities]),
    ...(Array.isArray(record.otherFacilities) ? record.otherFacilities : []),
  ];
  if (stored.some((value) => typeof value !== "string")) {
    return { code, action: "conflict", reason: NOT_TEXT_REASON };
  }

  const keys: FacilityKey[] = [];
  const others: string[] = [];
  const seenOthers = new Set<string>();
  let wroteAc = false;
  for (const value of stored as string[]) {
    const text = value.trim();
    if (!text) continue;
    if (isAirConditioningText(text)) {
      wroteAc = true;
      continue;
    }
    const key = isFacilityKey(text) ? text : KEY_BY_LABEL.get(text.toLowerCase());
    if (key) {
      if (!keys.includes(key)) keys.push(key);
      continue;
    }
    const folded = text.toLowerCase();
    if (!seenOthers.has(folded)) {
      seenOthers.add(folded);
      others.push(text);
    }
  }
  // K11: "AC" is dropped, since hasAc holds it. A room that wrote "AC" but
  // is stored without AC is left for the manager to check.
  if (wroteAc && record.hasAc !== true) {
    return { code, action: "conflict", reason: AC_CONFLICT_REASON };
  }
  return { code, action: "update", facilities: inStandardOrder(keys), otherFacilities: others };
}
