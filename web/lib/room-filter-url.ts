// The sentence search and the server-rendered filters share the same URLs.
// Keep this module independent of room formatting, data and runtime schemas.
import type { CatalogCriteria } from "@/lib/schemas/catalog-search";
import type { HouseLocation } from "@/lib/schemas/room";

export type RoomFilter = {
  ac: boolean | null;
  privateBathroom: boolean;
  outsideBathroom?: boolean;
  budget?: { limit: number; operator: "lt" | "lte" };
  house: HouseLocation | null;
  availableOnly: boolean;
};

// [turunan F2] Indonesian URL query parameter names and accepted values.
export const FILTER_PARAMS = {
  ac: "ac",
  privateBathroom: "kmd",
  house: "rumah",
  availableOnly: "tersedia",
  budget: "harga",
  operator: "batas",
} as const;

export const AC_FILTER_VALUES = {
  yes: "ya",
  no: "tidak",
} as const;

export const HOUSE_FILTER_VALUES = {
  front: "depan",
  back: "belakang",
} as const;

export const FLAG_ENABLED_VALUE = "1";

// Build the destination locally. The parser never determines a URL.
export function catalogSearchHref(criteria: CatalogCriteria): string | null {
  if (criteria.status !== "parsed") return null;
  const filter: RoomFilter = {
    ac: criteria.ac, house: null, availableOnly: criteria.available_only,
    privateBathroom: criteria.bathroom === "inside",
    outsideBathroom: criteria.bathroom === "outside",
  };
  if (criteria.price_limit !== null && criteria.operator !== null) {
    filter.budget = { limit: criteria.price_limit, operator: criteria.operator };
  }
  return `/${roomFilterQuery(filter)}#kamar`;
}

// Canonical query string for active filters only (e.g. "?ac=ya&kmd=1"), or ""
// when no filter is active. Used for the form key and retry links (F5, F6).
export function roomFilterQuery(filter: RoomFilter): string {
  const params = new URLSearchParams();
  if (filter.ac === true) params.set(FILTER_PARAMS.ac, AC_FILTER_VALUES.yes);
  else if (filter.ac === false) params.set(FILTER_PARAMS.ac, AC_FILTER_VALUES.no);
  if (filter.privateBathroom) params.set(FILTER_PARAMS.privateBathroom, FLAG_ENABLED_VALUE);
  else if (filter.outsideBathroom) params.set(FILTER_PARAMS.privateBathroom, "luar");
  if (filter.house === "front") params.set(FILTER_PARAMS.house, HOUSE_FILTER_VALUES.front);
  else if (filter.house === "back") params.set(FILTER_PARAMS.house, HOUSE_FILTER_VALUES.back);
  if (filter.availableOnly) params.set(FILTER_PARAMS.availableOnly, FLAG_ENABLED_VALUE);
  if (filter.budget) {
    params.set(FILTER_PARAMS.budget, String(filter.budget.limit));
    params.set(FILTER_PARAMS.operator, filter.budget.operator);
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}
