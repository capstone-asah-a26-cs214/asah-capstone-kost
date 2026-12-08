import { describe, expect, it } from "vitest";
import {
  buildPricePredictionInput,
  classifyPricePosition,
  formatPriceDelta,
  formatPriceRange,
  formatSubdistrictComparison,
  KOST_PROFILE_FACILITY_TO_MODEL_COL,
  PRICE_ESTIMATE_DISCLAIMER,
  PRICE_SIMULATION_NOTE,
  ROOM_FACILITY_TO_MODEL_COL,
  roundPriceToNearest5000,
  SIMULATION_TOGGLE_OPTIONS,
} from "@/lib/price-estimate";
import {
  distanceInput,
  KOST_CAMPUS_KEYS,
  KOST_PROFILE_FACILITY_KEYS,
  kostProfileSchema,
  type StoredKostProfile,
} from "@/lib/schemas/kost-profile";
import { FACILITY_KEYS } from "@/lib/schemas/facilities";

const SAMPLE_PROFILE: StoredKostProfile = {
  gender: "putri",
  electricityIncluded: "tidak",
  sharedFacilities: ["car_parking", "drying_area", "near_minimarket"],
  nearestCampus: "UPN_Veteran",
  distNearestCampusKm: 1.5,
  officialDataFrom: null,
  updatedAt: "2026-12-02T05:00:00.000Z",
};

const SAMPLE_COORDS = { kostMapLat: -7.32, kostMapLng: 112.78 };

describe("kostProfileSchema (price-prediction Tahap 2)", () => {
  it("accepts a valid profile and orders sharedFacilities canonically", () => {
    const parsed = kostProfileSchema.parse({
      gender: "campur",
      electricityIncluded: "termasuk",
      sharedFacilities: ["motorcycle_parking", "car_parking"],
      nearestCampus: "ITS",
      distNearestCampusKm: 2.25,
    });
    expect(parsed.sharedFacilities).toEqual(["car_parking", "motorcycle_parking"]);
    expect(parsed.nearestCampus).toBe("ITS");
    expect(parsed.distNearestCampusKm).toBe(2.25);
  });

  it("allows empty campus & distance together, but rejects half-filled pairs", () => {
    expect(
      kostProfileSchema.safeParse({
        gender: "putra",
        electricityIncluded: "tidak_diketahui",
        sharedFacilities: [],
        nearestCampus: null,
        distNearestCampusKm: null,
      }).success,
    ).toBe(true);

    expect(
      kostProfileSchema.safeParse({
        gender: "putra",
        electricityIncluded: "tidak_diketahui",
        sharedFacilities: [],
        nearestCampus: "ITS",
        distNearestCampusKm: null,
      }).success,
    ).toBe(false);

    expect(
      kostProfileSchema.safeParse({
        gender: "putra",
        electricityIncluded: "tidak_diketahui",
        sharedFacilities: [],
        nearestCampus: null,
        distNearestCampusKm: 1.5,
      }).success,
    ).toBe(false);
  });

  it("parses comma and dot distances cleanly and rejects out-of-range values", () => {
    expect(distanceInput("")).toBeNull();
    expect(distanceInput("1,75")).toBe(1.75);
    expect(distanceInput("0")).toBe(0);
    expect(distanceInput("jauh")).toBe("jauh");
    expect(KOST_CAMPUS_KEYS).toHaveLength(8);
    expect(KOST_PROFILE_FACILITY_KEYS).toHaveLength(11);
    expect(
      kostProfileSchema.safeParse({
        gender: "putri",
        electricityIncluded: "tidak",
        sharedFacilities: [],
        nearestCampus: "UBAYA",
        distNearestCampusKm: 25,
      }).success,
    ).toBe(false);
  });
});

describe("buildPricePredictionInput (PP17-PP20)", () => {
  it("maps every room facility option and every kostProfile facility option to v4 model columns", () => {
    expect(Object.keys(ROOM_FACILITY_TO_MODEL_COL).sort()).toEqual(
      FACILITY_KEYS.filter((k) => k !== "private_bathroom").sort(),
    );
    expect(Object.keys(KOST_PROFILE_FACILITY_TO_MODEL_COL).sort()).toEqual(
      [...KOST_PROFILE_FACILITY_KEYS].sort(),
    );
    expect(ROOM_FACILITY_TO_MODEL_COL.wifi).toBe("fac_share_wifi");
    expect(ROOM_FACILITY_TO_MODEL_COL.hot_water).toBe("fac_bath_air_panas");
    expect(ROOM_FACILITY_TO_MODEL_COL.tv).toBe("fac_room_tv");
    expect(ROOM_FACILITY_TO_MODEL_COL.shower).toBe("fac_bath_shower");
    expect(ROOM_FACILITY_TO_MODEL_COL.sitting_toilet).toBe("fac_bath_kloset_duduk");
    expect(KOST_PROFILE_FACILITY_TO_MODEL_COL.shared_wifi).toBe("fac_share_wifi");
    expect(KOST_PROFILE_FACILITY_TO_MODEL_COL.cctv).toBe("fac_share_cctv");
    expect(KOST_PROFILE_FACILITY_TO_MODEL_COL.gate_key).toBe("fac_share_kunci_gerbang");
  });

  it("maps shared_wifi, cctv, and gate_key from kostProfile and ORs fac_share_wifi with room wifi", () => {
    const res = buildPricePredictionInput(
      { roomLengthM: 3, roomWidthM: 4, hasAc: false, facilities: ["bed"] },
      { ...SAMPLE_PROFILE, sharedFacilities: ["shared_wifi", "cctv", "gate_key", "near_minimarket"] },
      SAMPLE_COORDS,
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.payload.facilities.fac_share_wifi).toBe(1);
    expect(res.payload.facilities.fac_share_cctv).toBe(1);
    expect(res.payload.facilities.fac_share_kunci_gerbang).toBe(1);
    expect(res.payload.facilities.fac_near_mini_market_warung_kelontong).toBe(1);
  });

  it("builds a complete payload for private_bathroom checked vs unchecked and counts facility_total accurately", () => {
    const inside = buildPricePredictionInput(
      {
        roomLengthM: 3,
        roomWidthM: 4,
        hasAc: true,
        facilities: ["bed", "wardrobe", "private_bathroom", "wifi", "hot_water"],
      },
      SAMPLE_PROFILE,
      SAMPLE_COORDS,
    );
    expect(inside.ok).toBe(true);
    if (!inside.ok) return;
    expect(inside.payload.size_m2).toBe(12);
    expect(inside.payload.facilities.fac_room_ac).toBe(1);
    expect(inside.payload.facilities.fac_bath_k_mandi_dalam).toBe(1);
    expect(inside.payload.facilities.fac_bath_k_mandi_luar).toBe(0);
    expect(inside.payload.facilities.fac_share_k_mandi_luar).toBe(0);
    expect(inside.payload.facilities.fac_share_wifi).toBe(1);
    expect(inside.payload.facilities.fac_bath_air_panas).toBe(1);
    expect(inside.payload.facilities.fac_park_parkir_mobil).toBe(1);
    expect(inside.payload.facilities.fac_share_r_jemur).toBe(1);
    expect(inside.payload.facilities.fac_near_mini_market_warung_kelontong).toBe(1);
    const ones = Object.values(inside.payload.facilities).filter((v) => v === 1).length;
    expect(inside.payload.facility_total).toBe(ones);

    // Unchecked private_bathroom means shared/outside bathroom.
    const outside = buildPricePredictionInput(
      {
        roomLengthM: 3,
        roomWidthM: 3,
        hasAc: false,
        facilities: ["bed"],
      },
      SAMPLE_PROFILE,
      SAMPLE_COORDS,
    );
    expect(outside.ok).toBe(true);
    if (!outside.ok) return;
    expect(outside.payload.facilities.fac_bath_k_mandi_dalam).toBe(0);
    expect(outside.payload.facilities.fac_bath_k_mandi_luar).toBe(1);
    expect(outside.payload.facilities.fac_share_k_mandi_luar).toBe(1);
    // Unchecked sitting_toilet stays 0 and never fabricates fac_bath_kloset_jongkok.
    expect(outside.payload.facilities.fac_bath_kloset_duduk).toBe(0);
    expect("fac_bath_kloset_jongkok" in outside.payload.facilities).toBe(false);
  });

  it("reports missing required inputs cleanly without building a payload", () => {
    const missingAll = buildPricePredictionInput(
      { roomLengthM: null, roomWidthM: null, hasAc: true, facilities: [] },
      null,
      { kostMapLat: null, kostMapLng: null },
    );
    expect(missingAll.ok).toBe(false);
    if (missingAll.ok) return;
    expect(missingAll.missing.map((item) => item.field)).toEqual([
      "roomDimensions",
      "gender",
      "nearestCampus",
      "kostCoordinates",
    ]);
  });

  it("applies what-if overrides without mutating room or profile inputs", () => {
    const room = { roomLengthM: 3, roomWidthM: 4, hasAc: false, facilities: ["bed"] as const };
    const result = buildPricePredictionInput(room, SAMPLE_PROFILE, SAMPLE_COORDS, {
      hasAc: true,
      private_bathroom: true,
      hot_water: true,
      tv: true,
      car_parking: false,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.facilities.fac_room_ac).toBe(1);
    expect(result.payload.facilities.fac_bath_k_mandi_dalam).toBe(1);
    expect(result.payload.facilities.fac_bath_air_panas).toBe(1);
    expect(result.payload.facilities.fac_room_tv).toBe(1);
    expect(result.payload.facilities.fac_park_parkir_mobil).toBe(0);
    expect(SIMULATION_TOGGLE_OPTIONS).toHaveLength(5);
  });

  it("classifies price positions from raw bounds and rounds displayed range/midpoint to nearest Rp5.000", () => {
    expect(classifyPricePosition(null, 1_000_000, 1_400_000)).toBe("no_official_price");
    expect(classifyPricePosition(900_000, 1_000_000, 1_400_000)).toBe("below");
    expect(classifyPricePosition(1_200_000, 1_000_000, 1_400_000)).toBe("within");
    expect(classifyPricePosition(1_500_000, 1_000_000, 1_400_000)).toBe("above");
    // Boundary check: position badge uses raw bounds, NOT display-rounded Rp5.000 bounds.
    expect(roundPriceToNearest5000(524_000)).toBe(525_000);
    expect(classifyPricePosition(524_500, 524_000, 742_189)).toBe("within");
    expect(roundPriceToNearest5000(742_600)).toBe(745_000);
    expect(classifyPricePosition(743_000, 524_000, 742_600)).toBe("above");

    // Display rounding to nearest Rp5.000.
    expect(roundPriceToNearest5000(525_453)).toBe(525_000);
    expect(roundPriceToNearest5000(633_821)).toBe(635_000);
    expect(roundPriceToNearest5000(742_189)).toBe(740_000);
    expect(formatPriceRange(525_453, 742_189)).toBe("Rp525.000 – Rp740.000 per bulan");
    expect(formatPriceRange(1_000_000, 1_400_000)).toBe("Rp1.000.000 – Rp1.400.000 per bulan");
    expect(formatSubdistrictComparison("Rungkut")).toBe(
      "Dibandingkan dengan iklan kost di sekitar Rungkut",
    );
    expect(formatPriceDelta(1_000_000, 1_250_000)).toBe("+Rp250.000 (+25,0%)");
    expect(formatPriceDelta(1_000_000, 850_000)).toBe("-Rp150.000 (-15,0%)");
    expect(PRICE_ESTIMATE_DISCLAIMER).toContain("Bukan harga resmi.");
    expect(PRICE_ESTIMATE_DISCLAIMER).toContain("Fasilitas lain dianggap tidak ada.");
    expect(PRICE_SIMULATION_NOTE).toBe("Bandingkan dengan biaya pemasangan dan listrik.");
  });
});
