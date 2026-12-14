// Pure filtering and URL query parsing for the public catalogue /
// (spec room-filter R1, R2, R3.1; F1, F2, F3). No server or browser
// dependencies, so server components and unit tests share it directly.

import { formatRupiah, shownStatus } from "@/lib/room-format";
import { MAX_CATALOG_BUDGET, type CatalogCriteria } from "@/lib/schemas/catalog-search";
import { facilityLabel } from "@/lib/schemas/facilities";
import type { HouseLocation } from "@/lib/schemas/room";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export type RoomFilter = {
  ac: boolean | null;
  privateBathroom: boolean;
  outsideBathroom?: boolean;
  budget?: { limit: number; operator: "lt" | "lte" };
  house: HouseLocation | null;
  availableOnly: boolean;
};

export type FilterableRoom = {
  hasAc: boolean;
  facilities: readonly string[];
  monthlyPrice?: number | null;
  houseLocation: HouseLocation;
  status: string;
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

export const EMPTY_ROOM_FILTER: RoomFilter = {
  ac: null,
  privateBathroom: false,
  house: null,
  availableOnly: false,
};

// [turunan F1] PublicRoom.facilities holds the standard label from
// facilityLabel("private_bathroom"), keeping the PublicRoom allow-list intact.
export const PRIVATE_BATHROOM_LABEL = facilityLabel("private_bathroom");

function firstParam(raw: RawSearchParams | undefined, key: string): string | undefined {
  if (!raw || !Object.prototype.hasOwnProperty.call(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return undefined;
}

// Parses Next.js searchParams into a validated RoomFilter. Unknown keys,
// empty values (such as from an HTML GET <select> with value=""), duplicate
// arrays, and invalid values are safely ignored as "all" / inactive (R2.4, R2.5).
export function parseRoomFilter(raw?: RawSearchParams): RoomFilter {
  const acRaw = firstParam(raw, FILTER_PARAMS.ac);
  const kmdRaw = firstParam(raw, FILTER_PARAMS.privateBathroom);
  const houseRaw = firstParam(raw, FILTER_PARAMS.house);
  const availableRaw = firstParam(raw, FILTER_PARAMS.availableOnly);

  const ac =
    acRaw === AC_FILTER_VALUES.yes ? true : acRaw === AC_FILTER_VALUES.no ? false : null;
  const privateBathroom = kmdRaw === FLAG_ENABLED_VALUE;
  const house: HouseLocation | null =
    houseRaw === HOUSE_FILTER_VALUES.front
      ? "front"
      : houseRaw === HOUSE_FILTER_VALUES.back
        ? "back"
        : null;
  const availableOnly = availableRaw === FLAG_ENABLED_VALUE;

  const price = raw?.[FILTER_PARAMS.budget];
  const operator = raw?.[FILTER_PARAMS.operator];
  const filter: RoomFilter = { ac, privateBathroom, house, availableOnly };
  if (kmdRaw === "luar") filter.outsideBathroom = true;
  if (typeof price === "string" && /^[1-9]\d{0,7}$/.test(price) && Number(price) <= MAX_CATALOG_BUDGET &&
      (operator === "lt" || operator === "lte")) {
    filter.budget = { limit: Number(price), operator };
  }
  return filter;
}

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

export function hasActiveRoomFilter(filter: RoomFilter): boolean {
  return countActiveRoomFilters(filter) > 0;
}

export function countActiveRoomFilters(filter: RoomFilter): number {
  return (
    (filter.ac !== null ? 1 : 0) +
    (filter.privateBathroom || filter.outsideBathroom ? 1 : 0) +
    (filter.budget ? 1 : 0) +
    (filter.house !== null ? 1 : 0) +
    (filter.availableOnly ? 1 : 0)
  );
}

export type ActiveRoomFilterChip = {
  key: "ac" | "house" | "privateBathroom" | "availableOnly" | "budget";
  label: string;
  removeHref: string;
};

// [turunan RP9] Removable active filter chips for mobile (< 768 px) built as
// plain GET links so removing any filter works without JavaScript.
export function activeRoomFilterChips(filter: RoomFilter): ActiveRoomFilterChip[] {
  const chips: ActiveRoomFilterChip[] = [];
  if (filter.ac !== null) {
    const next = roomFilterQuery({ ...filter, ac: null });
    chips.push({
      key: "ac",
      label: filter.ac ? "AC" : "Non-AC",
      removeHref: next ? `/${next}#kamar` : "/#kamar",
    });
  }
  if (filter.house !== null) {
    const next = roomFilterQuery({ ...filter, house: null });
    chips.push({
      key: "house",
      label: filter.house === "front" ? "Rumah depan" : "Rumah belakang",
      removeHref: next ? `/${next}#kamar` : "/#kamar",
    });
  }
  if (filter.privateBathroom || filter.outsideBathroom) {
    const next = roomFilterQuery({ ...filter, privateBathroom: false, outsideBathroom: false });
    chips.push({
      key: "privateBathroom",
      label: filter.privateBathroom ? "Kamar mandi dalam" : "Kamar mandi luar",
      removeHref: next ? `/${next}#kamar` : "/#kamar",
    });
  }
  if (filter.availableOnly) {
    const next = roomFilterQuery({ ...filter, availableOnly: false });
    chips.push({
      key: "availableOnly",
      label: "Tersedia",
      removeHref: next ? `/${next}#kamar` : "/#kamar",
    });
  }
  if (filter.budget) {
    const next = roomFilterQuery({ ...filter, budget: undefined });
    chips.push({
      key: "budget",
      label: `${filter.budget.operator === "lt" ? "Di bawah" : "Maksimal"} ${formatRupiah(filter.budget.limit)}/bulan`,
      removeHref: next ? `/${next}#kamar` : "/#kamar",
    });
  }
  return chips;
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

// Filters public rooms in memory on the server without mutating the input.
// An unconfirmed or unknown status never matches availableOnly (R1.4).
export function filterPublicRooms<T extends FilterableRoom>(
  rooms: readonly T[],
  filter: RoomFilter,
): T[] {
  return rooms.filter((room) => {
    if (filter.ac !== null && room.hasAc !== filter.ac) return false;
    if (filter.privateBathroom && !room.facilities.includes(PRIVATE_BATHROOM_LABEL)) return false;
    if (filter.outsideBathroom && !room.facilities.some((label) =>
      /^(?:kamar mandi|km|toilet) (?:di )?luar$/i.test(label.trim()))) return false;
    if (filter.budget) {
      const price = room.monthlyPrice;
      if (price == null || !Number.isSafeInteger(price) || price < 0 || price > filter.budget.limit ||
          (filter.budget.operator === "lt" && price === filter.budget.limit)) return false;
    }
    if (filter.house !== null && room.houseLocation !== filter.house) return false;
    if (filter.availableOnly && shownStatus(room.status) !== "available") return false;
    return true;
  });
}

// [turunan F3] Result count text shown above the filtered list.
export function filterResultCountText(matched: number, total: number, active: boolean): string {
  return active ? `Menampilkan ${matched} dari ${total} kamar.` : `Menampilkan ${total} kamar.`;
}
