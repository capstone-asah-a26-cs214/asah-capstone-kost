import { z } from "zod";
import { formatRupiah } from "./room-format";
import type { FacilityKey } from "./schemas/facilities";
import {
  KOST_PROFILE_ROUTE,
  type KostCampus,
  type KostElectricityIncluded,
  type KostGender,
  type KostProfileFacilityKey,
  type StoredKostProfile,
} from "./schemas/kost-profile";

// Pure logic and UI labels for the manager-only market price estimate
// (price-prediction Tahap 2, keputusan pemilik repo 2 Desember 2026).
// No lib/server imports so server components, client components, and unit
// tests share the exact mapping and wording.

export const PRICE_ESTIMATE_TITLE = "Perkiraan harga pasar";
// panel-figma-v4 R13.1 (Figma 28:438): the label next to the title.
export const PRICE_ESTIMATE_INTERNAL_LABEL = "Internal";
export const PRICE_ESTIMATE_INCOMPLETE_TITLE = "Data kamar belum cukup untuk perkiraan";
export const PRICE_ESTIMATE_UNAVAILABLE_TEXT = "Perkiraan harga pasar sedang tidak tersedia.";
export const PRICE_ESTIMATE_DISCLAIMER =
  "Perkiraan dari iklan Mamikos Surabaya (Nov 2026). Bukan harga resmi. Fasilitas lain dianggap tidak ada.";
export const PRICE_SIMULATION_TITLE = "Simulasi ubah fasilitas";
export const PRICE_SIMULATION_SUBTITLE =
  "Coba ubah beberapa fasilitas di bawah ini untuk melihat perubahan perkiraan. Simulasi ini tidak disimpan ke data kamar atau profil kost.";
export const PRICE_SIMULATION_NOTE = "Bandingkan dengan biaya pemasangan dan listrik.";
export const PRICE_SIMULATION_RESET_LABEL = "Kembalikan ke kondisi kamar";

export type PricePosition = "below" | "within" | "above" | "no_official_price";

export const PRICE_POSITION_LABELS: Record<PricePosition, string> = {
  below: "Di bawah kisaran",
  within: "Dalam kisaran",
  above: "Di atas kisaran",
  no_official_price: "Harga resmi belum diisi",
};

// Mapping from existing + 4 new room FACILITY_OPTIONS keys to v4 model columns.
// `private_bathroom` is handled specially because unchecked = kamar mandi luar.
// `otherFacilities` free text is intentionally never mapped.
export const ROOM_FACILITY_TO_MODEL_COL: Readonly<Record<Exclude<FacilityKey, "private_bathroom">, string>> = {
  bed: "fac_room_kasur",
  wardrobe: "fac_room_lemari_storage",
  desk: "fac_room_meja",
  chair: "fac_room_kursi",
  fan: "fac_room_kipas_angin",
  // [turunan PP18] Surabaya training data uses fac_share_wifi (5,134 rows) vs fac_room_wifi (4 rows).
  wifi: "fac_share_wifi",
  hot_water: "fac_bath_air_panas",
  tv: "fac_room_tv",
  shower: "fac_bath_shower",
  sitting_toilet: "fac_bath_kloset_duduk",
};

// Mapping from siteSettings/kostProfile sharedFacilities keys to v4 model columns.
export const KOST_PROFILE_FACILITY_TO_MODEL_COL: Readonly<Record<KostProfileFacilityKey, string>> = {
  car_parking: "fac_park_parkir_mobil",
  drying_area: "fac_share_r_jemur",
  shared_dispenser: "fac_share_dispenser",
  near_minimarket: "fac_near_mini_market_warung_kelontong",
  living_room: "fac_share_r_tamu",
  shared_tv: "fac_share_tv",
  laundry_area: "fac_share_r_cuci",
  motorcycle_parking: "fac_park_parkir_motor",
  shared_wifi: "fac_share_wifi",
  cctv: "fac_share_cctv",
  gate_key: "fac_share_kunci_gerbang",
};

// 5 what-if simulation checkboxes (never persisted to Firestore).
export const SIMULATION_TOGGLE_OPTIONS = [
  { key: "hasAc", label: "AC" },
  { key: "private_bathroom", label: "Kamar mandi dalam" },
  { key: "hot_water", label: "Air panas" },
  { key: "tv", label: "TV" },
  { key: "car_parking", label: "Parkir mobil" },
] as const;

export type SimulationToggleKey = (typeof SIMULATION_TOGGLE_OPTIONS)[number]["key"];
export type SimulationToggleState = Record<SimulationToggleKey, boolean>;

export const simulationToggleStateSchema = z.strictObject({
  hasAc: z.boolean(),
  private_bathroom: z.boolean(),
  hot_water: z.boolean(),
  tv: z.boolean(),
  car_parking: z.boolean(),
});

export const simulateRoomPriceActionSchema = z.strictObject({
  code: z.string({ error: "Kode kamar harus berupa teks." }),
  overrides: simulationToggleStateSchema,
});

export type PriceEstimateRoomInput = {
  roomLengthM: number | null;
  roomWidthM: number | null;
  hasAc: boolean;
  facilities: readonly FacilityKey[];
};

export type ServerKostCoordinates = {
  kostMapLat: number | null;
  kostMapLng: number | null;
};

export type MissingPriceInput = {
  field: "roomDimensions" | "hasAc" | "gender" | "nearestCampus" | "kostCoordinates";
  label: string;
  href: string | null;
};

export type MlPricePredictionPayload = {
  size_m2: number;
  gender: KostGender;
  electricity_included: KostElectricityIncluded;
  latitude: number;
  longitude: number;
  nearest_campus: KostCampus;
  dist_nearest_campus_km: number;
  facilities: Record<string, 0 | 1>;
  facility_total: number;
};

export type MlPricePrediction = {
  predictedPrice: number;
  lowerBound: number;
  upperBound: number;
  cvMapePct: number;
  modelVersion: string;
  resolvedSubdistrict: string;
  assumedAbsentFeatures: string[];
};

export type RoomPriceEstimateResult =
  | { status: "incomplete"; missing: MissingPriceInput[] }
  | { status: "unavailable" }
  | {
      status: "ready";
      prediction: MlPricePrediction;
      position: PricePosition;
      initialToggles: SimulationToggleState;
    };

export type SimulatedPriceResult =
  | { status: "incomplete"; missing: MissingPriceInput[] }
  | { status: "unavailable" }
  | {
      status: "ready";
      prediction: MlPricePrediction;
      position: PricePosition;
    };

export type BuildPriceInputResult =
  | { ok: true; payload: MlPricePredictionPayload; toggles: SimulationToggleState }
  | { ok: false; missing: MissingPriceInput[] };

export function initialSimulationToggles(
  room: Pick<PriceEstimateRoomInput, "hasAc" | "facilities">,
  profile: Pick<StoredKostProfile, "sharedFacilities"> | null,
): SimulationToggleState {
  const roomFacs = new Set(room.facilities);
  const sharedFacs = new Set(profile?.sharedFacilities ?? []);
  return {
    hasAc: room.hasAc === true,
    private_bathroom: roomFacs.has("private_bathroom"),
    hot_water: roomFacs.has("hot_water"),
    tv: roomFacs.has("tv"),
    car_parking: sharedFacs.has("car_parking"),
  };
}

export function buildPricePredictionInput(
  room: PriceEstimateRoomInput,
  profile: StoredKostProfile | null,
  coords: ServerKostCoordinates,
  overrides?: Partial<SimulationToggleState>,
): BuildPriceInputResult {
  const missing: MissingPriceInput[] = [];

  const hasValidLength =
    typeof room.roomLengthM === "number" && Number.isFinite(room.roomLengthM) && room.roomLengthM > 0;
  const hasValidWidth =
    typeof room.roomWidthM === "number" && Number.isFinite(room.roomWidthM) && room.roomWidthM > 0;
  if (!hasValidLength || !hasValidWidth) {
    missing.push({
      field: "roomDimensions",
      label: "Ukuran kamar (panjang dan lebar dalam meter)",
      href: "#room-data-heading",
    });
  }

  if (typeof room.hasAc !== "boolean") {
    missing.push({
      field: "hasAc",
      label: "Pilihan AC / Tanpa AC",
      href: "#room-data-heading",
    });
  }

  if (!profile) {
    missing.push({
      field: "gender",
      label: "Jenis kost (putra / putri / campur) di Profil kost",
      href: KOST_PROFILE_ROUTE,
    });
    missing.push({
      field: "nearestCampus",
      label: "Kampus terdekat dan jaraknya di Profil kost",
      href: KOST_PROFILE_ROUTE,
    });
  } else {
    if (!profile.gender) {
      missing.push({
        field: "gender",
        label: "Jenis kost (putra / putri / campur) di Profil kost",
        href: KOST_PROFILE_ROUTE,
      });
    }
    if (profile.nearestCampus === null || profile.distNearestCampusKm === null) {
      missing.push({
        field: "nearestCampus",
        label: "Kampus terdekat dan jaraknya di Profil kost",
        href: KOST_PROFILE_ROUTE,
      });
    }
  }

  const hasValidLat =
    typeof coords.kostMapLat === "number" && Number.isFinite(coords.kostMapLat);
  const hasValidLng =
    typeof coords.kostMapLng === "number" && Number.isFinite(coords.kostMapLng);
  if (!hasValidLat || !hasValidLng) {
    missing.push({
      field: "kostCoordinates",
      label: "Koordinat kost pada konfigurasi server (KOST_MAP_LAT / KOST_MAP_LNG)",
      href: null,
    });
  }

  if (missing.length > 0) {
    return { ok: false, missing };
  }

  const resolvedProfile = profile as StoredKostProfile;
  const toggles: SimulationToggleState = {
    ...initialSimulationToggles(room, resolvedProfile),
    ...(overrides ?? {}),
  };

  const roomFacSet = new Set<FacilityKey>(room.facilities);
  if (toggles.private_bathroom) roomFacSet.add("private_bathroom");
  else roomFacSet.delete("private_bathroom");
  if (toggles.hot_water) roomFacSet.add("hot_water");
  else roomFacSet.delete("hot_water");
  if (toggles.tv) roomFacSet.add("tv");
  else roomFacSet.delete("tv");

  const sharedFacSet = new Set<KostProfileFacilityKey>(resolvedProfile.sharedFacilities);
  if (toggles.car_parking) sharedFacSet.add("car_parking");
  else sharedFacSet.delete("car_parking");

  const facilities: Record<string, 0 | 1> = {
    fac_room_ac: toggles.hasAc ? 1 : 0,
    fac_bath_k_mandi_dalam: toggles.private_bathroom ? 1 : 0,
    fac_bath_k_mandi_luar: toggles.private_bathroom ? 0 : 1,
    fac_share_k_mandi_luar: toggles.private_bathroom ? 0 : 1,
  };

  for (const [key, modelCol] of Object.entries(ROOM_FACILITY_TO_MODEL_COL) as Array<
    [Exclude<FacilityKey, "private_bathroom">, string]
  >) {
    facilities[modelCol] = roomFacSet.has(key) ? 1 : 0;
  }

  for (const [key, modelCol] of Object.entries(KOST_PROFILE_FACILITY_TO_MODEL_COL) as Array<
    [KostProfileFacilityKey, string]
  >) {
    // Preserve 1 when the same model column (e.g. fac_share_wifi) is already
    // enabled by room facilities (`wifi`) or kost profile (`shared_wifi`).
    const present = sharedFacSet.has(key) ? 1 : 0;
    facilities[modelCol] = facilities[modelCol] === 1 || present === 1 ? 1 : 0;
  }

  const facilityTotal = Object.values(facilities).reduce<number>((sum, value) => sum + value, 0);
  const sizeM2 = Number(((room.roomLengthM as number) * (room.roomWidthM as number)).toFixed(4));

  return {
    ok: true,
    toggles,
    payload: {
      size_m2: sizeM2,
      gender: resolvedProfile.gender,
      electricity_included: resolvedProfile.electricityIncluded,
      latitude: coords.kostMapLat as number,
      longitude: coords.kostMapLng as number,
      nearest_campus: resolvedProfile.nearestCampus as KostCampus,
      dist_nearest_campus_km: resolvedProfile.distNearestCampusKm as number,
      facilities,
      facility_total: facilityTotal,
    },
  };
}

export const PRICE_DISPLAY_ROUND_STEP_RP = 5_000;

export function roundPriceToNearest5000(rupiah: number): number {
  return Math.round(rupiah / PRICE_DISPLAY_ROUND_STEP_RP) * PRICE_DISPLAY_ROUND_STEP_RP;
}

export function classifyPricePosition(
  officialPrice: number | null,
  lowerBound: number,
  upperBound: number,
): PricePosition {
  if (officialPrice === null) return "no_official_price";
  if (officialPrice < lowerBound) return "below";
  if (officialPrice > upperBound) return "above";
  return "within";
}

export function formatPriceRange(lowerBound: number, upperBound: number): string {
  return `${formatRupiah(roundPriceToNearest5000(lowerBound))} – ${formatRupiah(roundPriceToNearest5000(upperBound))} per bulan`;
}

export function formatSubdistrictComparison(subdistrict: string): string {
  return `Dibandingkan dengan iklan kost di sekitar ${subdistrict}`;
}

export function formatPriceDelta(basePrice: number, simulatedPrice: number): string {
  const diff = simulatedPrice - basePrice;
  const pct = basePrice > 0 ? (diff / basePrice) * 100 : 0;
  const sign = diff > 0 ? "+" : diff < 0 ? "-" : "";
  const formattedRp = `${sign}${formatRupiah(Math.abs(diff))}`;
  const formattedPct = `${sign}${new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.abs(pct))}%`;
  return `${formattedRp} (${formattedPct})`;
}
