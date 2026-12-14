import { z } from "zod";
import type { FieldError } from "./errors";

// Shared schema & option lists for siteSettings/kostProfile
// (price-prediction Tahap 2, keputusan pemilik repo 2 Desember 2026).
// Pure module without lib/server imports so forms, actions, and tests share it.

export const KOST_PROFILE_ROUTE = "/pengelola/profil-kost";
export const KOST_PROFILE_PAGE_TITLE = "Profil kost";
export const KOST_PROFILE_SAVE_LABEL = "Simpan profil kost";
export const KOST_PROFILE_SAVED_MESSAGE = "Profil kost tersimpan.";

export const KOST_GENDER_OPTIONS = [
  { key: "campur", label: "Campur" },
  { key: "putra", label: "Putra" },
  { key: "putri", label: "Putri" },
] as const;

export type KostGender = (typeof KOST_GENDER_OPTIONS)[number]["key"];
export const KOST_GENDER_KEYS = KOST_GENDER_OPTIONS.map((option) => option.key) as [
  KostGender,
  ...KostGender[],
];

export const KOST_ELECTRICITY_OPTIONS = [
  { key: "termasuk", label: "Ya, termasuk harga kamar" },
  { key: "tidak", label: "Tidak termasuk" },
  { key: "tidak_diketahui", label: "Belum diisi" },
] as const;

export type KostElectricityIncluded = (typeof KOST_ELECTRICITY_OPTIONS)[number]["key"];
export const KOST_ELECTRICITY_KEYS = KOST_ELECTRICITY_OPTIONS.map((option) => option.key) as [
  KostElectricityIncluded,
  ...KostElectricityIncluded[],
];

// Exact 8 campuses used by active model v4 (dist_nearest_campus_km & nearest_campus).
export const KOST_CAMPUS_OPTIONS = [
  { key: "ITS", label: "ITS" },
  { key: "UBAYA", label: "UBAYA" },
  { key: "UINSA", label: "UINSA" },
  { key: "UK_Petra", label: "UK Petra" },
  { key: "UNAIR_B", label: "UNAIR Kampus B" },
  { key: "UNAIR_C", label: "UNAIR Kampus C" },
  { key: "UNESA_Ketintang", label: "UNESA Ketintang" },
  { key: "UPN_Veteran", label: "UPN Veteran" },
] as const;

export type KostCampus = (typeof KOST_CAMPUS_OPTIONS)[number]["key"];
export const KOST_CAMPUS_KEYS = KOST_CAMPUS_OPTIONS.map((option) => option.key) as [
  KostCampus,
  ...KostCampus[],
];

// Top share/park/near facilities from v4 price-eval.json + interview-confirmed
// kost-wide facilities present in active model v4 (fac_share_wifi, fac_share_cctv,
// fac_share_kunci_gerbang; spec kost-faq, 2 Desember 2026).
export const KOST_PROFILE_FACILITY_OPTIONS = [
  { key: "car_parking", label: "Parkir mobil" },
  { key: "drying_area", label: "Ruang jemur" },
  { key: "shared_dispenser", label: "Dispenser bersama" },
  { key: "near_minimarket", label: "Dekat minimarket / warung" },
  { key: "living_room", label: "Ruang tamu bersama" },
  { key: "shared_tv", label: "TV bersama" },
  { key: "laundry_area", label: "Ruang cuci" },
  { key: "motorcycle_parking", label: "Parkir motor" },
  { key: "shared_wifi", label: "Wi-Fi bersama" },
  { key: "cctv", label: "CCTV" },
  { key: "gate_key", label: "Kunci gerbang untuk penghuni" },
] as const;

export type KostProfileFacilityKey = (typeof KOST_PROFILE_FACILITY_OPTIONS)[number]["key"];
export const KOST_PROFILE_FACILITY_KEYS = KOST_PROFILE_FACILITY_OPTIONS.map((option) => option.key) as [
  KostProfileFacilityKey,
  ...KostProfileFacilityKey[],
];

const FACILITY_KEY_SET = new Set<string>(KOST_PROFILE_FACILITY_KEYS);

export function isKostProfileFacilityKey(value: unknown): value is KostProfileFacilityKey {
  return typeof value === "string" && FACILITY_KEY_SET.has(value);
}

export function inKostProfileFacilityOrder(keys: readonly KostProfileFacilityKey[]): KostProfileFacilityKey[] {
  return KOST_PROFILE_FACILITY_KEYS.filter((key) => keys.includes(key));
}

export const CAMPUS_DISTANCE_MIN_KM = 0;
export const CAMPUS_DISTANCE_MAX_KM = 20;
export const CAMPUS_PAIR_MESSAGE =
  "Isi kampus terdekat dan jaraknya keduanya, atau kosongkan keduanya.";
export const DUPLICATE_SHARED_FACILITY_MESSAGE =
  "Setiap fasilitas kost hanya boleh dipilih sekali.";

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
}

export function checkCampusPair(profile: {
  nearestCampus: KostCampus | null;
  distNearestCampusKm: number | null;
}): FieldError[] {
  if (profile.nearestCampus !== null && profile.distNearestCampusKm === null) {
    return [{ field: "distNearestCampusKm", message: CAMPUS_PAIR_MESSAGE }];
  }
  if (profile.nearestCampus === null && profile.distNearestCampusKm !== null) {
    return [{ field: "nearestCampus", message: CAMPUS_PAIR_MESSAGE }];
  }
  return [];
}

const OBJECT_ERROR = "Data profil kost harus dikirim sebagai objek.";

// owner-insights R2.1-R2.2: the WIB date from which the app's data is the
// real business (earlier data is the trial period). Optional.
export const OFFICIAL_DATA_FROM_LABEL = "Tanggal mulai data resmi";
export const OFFICIAL_DATA_FROM_INVALID_MESSAGE =
  "Isi tanggal mulai data resmi dengan tanggal yang sah (hari, bulan, tahun), atau kosongkan.";
export const OFFICIAL_DATA_FROM_FUTURE_MESSAGE =
  "Tanggal mulai data resmi tidak boleh lebih lambat dari hari ini.";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function todayWib(): string {
  return new Date(Date.now() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

const officialDataFromSchema = z
  .string({ error: OFFICIAL_DATA_FROM_INVALID_MESSAGE })
  .refine(isCalendarDate, OFFICIAL_DATA_FROM_INVALID_MESSAGE)
  .refine((value) => value <= todayWib(), OFFICIAL_DATA_FROM_FUTURE_MESSAGE)
  .nullable()
  .default(null);

export const kostProfileSchema = z
  .strictObject(
    {
      gender: z.enum(KOST_GENDER_KEYS, {
        error: "Pilih jenis kost: campur, putra, atau putri.",
      }),
      electricityIncluded: z.enum(KOST_ELECTRICITY_KEYS, {
        error: "Pilih apakah listrik sudah termasuk harga kamar.",
      }),
      sharedFacilities: z
        .array(
          z.enum(KOST_PROFILE_FACILITY_KEYS, {
            error: "Pilih fasilitas bersama/parkir dari daftar yang tersedia.",
          }),
          {
            error: "Daftar fasilitas kost harus berupa daftar pilihan.",
          },
        )
        .refine((keys) => new Set(keys).size === keys.length, DUPLICATE_SHARED_FACILITY_MESSAGE)
        .transform(inKostProfileFacilityOrder),
      nearestCampus: z
        .enum(KOST_CAMPUS_KEYS, {
          error: "Pilih kampus terdekat dari daftar kampus Surabaya yang tersedia.",
        })
        .nullable(),
      distNearestCampusKm: z
        .number({
          error: "Jarak ke kampus terdekat harus berupa angka dalam km, atau dikosongkan.",
        })
        .finite("Jarak ke kampus terdekat harus berupa angka yang sah.")
        .min(CAMPUS_DISTANCE_MIN_KM, "Jarak ke kampus terdekat tidak boleh negatif.")
        .max(
          CAMPUS_DISTANCE_MAX_KM,
          `Jarak ke kampus terdekat paling besar ${CAMPUS_DISTANCE_MAX_KM} km.`,
        )
        .refine(hasAtMostTwoDecimals, "Jarak ke kampus terdekat paling banyak 2 angka di belakang koma.")
        .nullable(),
      officialDataFrom: officialDataFromSchema,
    },
    { error: OBJECT_ERROR },
  )
  .superRefine((profile, context) => {
    for (const { field, message } of checkCampusPair(profile)) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  });

export type KostProfileInput = z.input<typeof kostProfileSchema>;
export type KostProfileData = z.output<typeof kostProfileSchema>;

export type StoredKostProfile = KostProfileData & {
  updatedAt: string | null;
};

export type KostProfileFormValues = {
  gender: KostGender | "";
  electricityIncluded: KostElectricityIncluded;
  sharedFacilities: KostProfileFacilityKey[];
  nearestCampus: KostCampus | "";
  distNearestCampusKm: string;
  officialDataFrom: string;
};

export const EMPTY_KOST_PROFILE_FORM: KostProfileFormValues = {
  gender: "",
  electricityIncluded: "tidak_diketahui",
  sharedFacilities: [],
  nearestCampus: "",
  distNearestCampusKm: "",
  officialDataFrom: "",
};

export function distanceInput(typed: string): number | string | null {
  const text = typed.trim().replace(",", ".");
  if (text === "") return null;
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  return text;
}

export function kostProfileInputFromForm(values: KostProfileFormValues): Record<string, unknown> {
  return {
    gender: values.gender === "" ? undefined : values.gender,
    electricityIncluded: values.electricityIncluded,
    sharedFacilities: values.sharedFacilities,
    nearestCampus: values.nearestCampus === "" ? null : values.nearestCampus,
    distNearestCampusKm: distanceInput(values.distNearestCampusKm),
    officialDataFrom: values.officialDataFrom.trim() === "" ? null : values.officialDataFrom.trim(),
  };
}

export function formValuesFromKostProfile(profile: StoredKostProfile | null): KostProfileFormValues {
  if (!profile) return { ...EMPTY_KOST_PROFILE_FORM, sharedFacilities: [] };
  return {
    gender: profile.gender,
    electricityIncluded: profile.electricityIncluded,
    sharedFacilities: [...profile.sharedFacilities],
    nearestCampus: profile.nearestCampus ?? "",
    distNearestCampusKm: profile.distNearestCampusKm == null ? "" : String(profile.distNearestCampusKm),
    officialDataFrom: profile.officialDataFrom ?? "",
  };
}
