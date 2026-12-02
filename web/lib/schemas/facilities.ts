// The standard facility list of the room form and the public text of a
// room's facilities (room-management requirement 11, design "PERUBAHAN BENTUK
// DOKUMEN: fasilitas di rooms/{code}"). No import from lib/server, so the
// form, the repository, and the scripts share it.

// [asumsi] The starting list, waiting for the UMKM's confirmation through
// Bondan (R11.1). Air conditioning is not a key: the form shows it with this
// list, but its value is the room's `hasAc` field, so one fact has one place
// (R11.9, K11). Adding a key later needs no migration; changing a label is
// a change here; removing a key needs a migration.
export const FACILITY_OPTIONS = [
  { key: "bed", label: "Kasur" },
  { key: "wardrobe", label: "Lemari" },
  { key: "desk", label: "Meja belajar" },
  { key: "chair", label: "Kursi" },
  { key: "private_bathroom", label: "Kamar mandi dalam" },
  { key: "fan", label: "Kipas angin" },
  { key: "wifi", label: "Wi-Fi" },
  // [turunan PP17] 4 key tambahan berbasis permutation importance model v4
  // (price-prediction Tahap 2, keputusan pemilik repo 2 Desember 2026).
  // Tanpa migrasi; tampil di form kamar dan halaman publik seperti fasilitas lain.
  { key: "hot_water", label: "Air panas" },
  { key: "tv", label: "TV" },
  { key: "shower", label: "Shower" },
  { key: "sitting_toilet", label: "Kloset duduk" },
] as const;

export type FacilityKey = (typeof FACILITY_OPTIONS)[number]["key"];

export const FACILITY_KEYS = FACILITY_OPTIONS.map((option) => option.key) as [FacilityKey, ...FacilityKey[]];

const LABELS: ReadonlyMap<string, string> = new Map(FACILITY_OPTIONS.map((option) => [option.key, option.label]));

export function isFacilityKey(value: unknown): value is FacilityKey {
  return typeof value === "string" && LABELS.has(value);
}

export function facilityLabel(key: FacilityKey): string {
  return LABELS.get(key) as string;
}

// [turunan] K8: limits of "Fasilitas lainnya".
export const OTHER_FACILITIES_MAX_COUNT = 10;
export const OTHER_FACILITY_MAX_LENGTH = 50;

// [turunan] K11: the text "AC" in any case, with spaces around it, is the
// air conditioning that `hasAc` already holds.
export function isAirConditioningText(value: string): boolean {
  return value.trim().toLowerCase() === "ac";
}

export const AC_IN_OTHER_FACILITIES_MESSAGE = "Gunakan pilihan AC, bukan fasilitas lainnya.";

// Keys in the order of the standard list, each once.
export function inStandardOrder(keys: readonly FacilityKey[]): FacilityKey[] {
  return FACILITY_KEYS.filter((key) => keys.includes(key));
}

// The facilities of a room as the manager's form shows them: the standard
// keys, and the other facilities. [turunan] K9: a document from before the
// change reads without error; its texts that are not keys count as other
// facilities, and "AC" is dropped as in the public shape (K11), since the
// form shows air conditioning from `hasAc`.
export function toAdminFacilities(
  facilities: unknown,
  otherFacilities: unknown,
): { facilities: FacilityKey[]; otherFacilities: string[] } {
  const stored = Array.isArray(facilities) ? facilities : [];
  const oldTexts = stored.filter((value): value is string => typeof value === "string" && !isFacilityKey(value));
  const others = Array.isArray(otherFacilities)
    ? otherFacilities.filter((value): value is string => typeof value === "string")
    : [];
  return {
    facilities: inStandardOrder(stored.filter(isFacilityKey)),
    otherFacilities: [...oldTexts, ...others].map((text) => text.trim()).filter((text) => text && !isAirConditioningText(text)),
  };
}

// The public facilities of a room (R11.4, KP6): the labels of its standard
// keys in the order of the list, then its other facilities in their stored
// order. Never a raw key, and never "AC" (R11.9): air conditioning comes only
// from `hasAc`.
//
// [turunan] K9: a document from before the change, with free text in
// `facilities` and no `otherFacilities`, reads without error. A text that is
// not a key counts as another facility, after the labels; a missing or broken
// list counts as empty.
export function toPublicFacilities(facilities: unknown, otherFacilities: unknown): string[] {
  const read = toAdminFacilities(facilities, otherFacilities);
  return [...read.facilities.map(facilityLabel), ...read.otherFacilities];
}
