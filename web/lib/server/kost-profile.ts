import "server-only";

import { toFieldErrors } from "@/lib/schemas/errors";
import {
  inKostProfileFacilityOrder,
  isCalendarDate,
  isKostProfileFacilityKey,
  KOST_CAMPUS_KEYS,
  KOST_ELECTRICITY_KEYS,
  KOST_GENDER_KEYS,
  type KostCampus,
  type KostElectricityIncluded,
  type KostGender,
  kostProfileSchema,
  type StoredKostProfile,
} from "@/lib/schemas/kost-profile";
import { AppError } from "./errors";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";

// Repository for siteSettings/kostProfile (price-prediction Tahap 2, keputusan
// pemilik repo 2 Desember 2026). Edited only in the manager panel. Since spec
// public-refresh (owner decision of 9 December 2026) the public catalogue /
// shows two of its fields, gender and electricityIncluded, read only through
// lib/server/public-kost-facts.ts. Since spec chatbot-rag (keputusan pemilik repo 3 Desember 2026)
// POST /api/chat sends three of its fields (gender, shared facility labels,
// nearest campus with distance) to the private kost-ml chatbot as part of
// the knowledge base; electricityIncluded and updatedAt are never sent.
// Every Firestore call goes through firestoreRead or firestoreWrite.

export const SITE_SETTINGS_COLLECTION = "siteSettings";
export const KOST_PROFILE_DOC_ID = "kostProfile";

export const INVALID_KOST_PROFILE_MESSAGE =
  "Data profil kost belum lengkap atau tidak sah. Perbaiki kolom yang ditandai.";

function kostProfileRef() {
  return getDb().collection(SITE_SETTINGS_COLLECTION).doc(KOST_PROFILE_DOC_ID);
}

function toIsoString(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

function toStoredKostProfile(data: Record<string, unknown>): StoredKostProfile | null {
  if (!isOneOf(data.gender, KOST_GENDER_KEYS)) return null;
  const electricityIncluded: KostElectricityIncluded = isOneOf(
    data.electricityIncluded,
    KOST_ELECTRICITY_KEYS,
  )
    ? data.electricityIncluded
    : "tidak_diketahui";
  const rawFacilities = Array.isArray(data.sharedFacilities) ? data.sharedFacilities : [];
  const sharedFacilities = inKostProfileFacilityOrder(rawFacilities.filter(isKostProfileFacilityKey));
  const nearestCampus: KostCampus | null = isOneOf(data.nearestCampus, KOST_CAMPUS_KEYS)
    ? data.nearestCampus
    : null;
  const distNearestCampusKm =
    typeof data.distNearestCampusKm === "number" && Number.isFinite(data.distNearestCampusKm)
      ? data.distNearestCampusKm
      : null;

  return {
    gender: data.gender as KostGender,
    electricityIncluded,
    sharedFacilities,
    nearestCampus: nearestCampus !== null && distNearestCampusKm !== null ? nearestCampus : null,
    distNearestCampusKm: nearestCampus !== null && distNearestCampusKm !== null ? distNearestCampusKm : null,
    // owner-insights R2.3: a profile saved before this field reads as empty.
    officialDataFrom:
      typeof data.officialDataFrom === "string" && isCalendarDate(data.officialDataFrom) ? data.officialDataFrom : null,
    updatedAt: toIsoString(data.updatedAt),
  };
}

// Reads siteSettings/kostProfile, or returns null when not yet created.
export async function getKostProfile(): Promise<StoredKostProfile | null> {
  const ref = kostProfileRef();
  const snapshot = await firestoreRead(() => ref.get());
  const data = snapshot.data();
  if (!snapshot.exists || !data) return null;
  return toStoredKostProfile(data);
}

// Validates and saves siteSettings/kostProfile. Never touches rooms/{code}.
export async function saveKostProfile(input: unknown): Promise<StoredKostProfile> {
  const parsed = kostProfileSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", INVALID_KOST_PROFILE_MESSAGE, toFieldErrors(parsed.error));
  }
  const ref = kostProfileRef();
  const now = serverTimestamp();
  await firestoreWrite(() =>
    ref.set(
      {
        ...parsed.data,
        updatedAt: now,
      },
      { merge: false },
    ),
  );
  const updated = await getKostProfile();
  return updated ?? { ...parsed.data, updatedAt: null };
}
