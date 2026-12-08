import { z } from "zod";
import {
  type AdminFaqEntry,
  faqSeedCreateSchema,
  type FaqSeedCreateInput,
  faqSourceNoteSchema,
  normalizeFaqKey,
} from "@/lib/schemas/faq";
import {
  inKostProfileFacilityOrder,
  isKostProfileFacilityKey,
  KOST_ELECTRICITY_KEYS,
  KOST_GENDER_KEYS,
  KOST_PROFILE_FACILITY_KEYS,
  type KostProfileData,
  type KostProfileFacilityKey,
  type StoredKostProfile,
} from "@/lib/schemas/kost-profile";
import { HOUSE_LOCATIONS } from "@/lib/schemas/room";
import type { AdminRoom } from "@/lib/server/rooms";

// Pure schema, additive planning, and report formatting for
// `web/scripts/seed-from-interview.ts` (spec kost-faq R5).
// Strictly additive and idempotent: never overwrites existing fields, never
// deletes documents, and never modifies room prices or occupancy statuses.

const dimensionSchema = z
  .number({ error: "Ukuran kamar harus berupa angka dalam meter." })
  .finite("Ukuran kamar harus berupa angka yang sah.")
  .gt(0, "Ukuran kamar harus lebih besar dari 0 meter.")
  .max(50, "Ukuran kamar paling besar 50 meter.");

export const seedInterviewFileSchema = z.strictObject({
  sourceNote: faqSourceNoteSchema.optional(),
  faqEntries: z.array(faqSeedCreateSchema).min(1, "Berkas seed harus memuat minimal 1 entri FAQ."),
  kostProfile: z.strictObject({
    gender: z.enum(KOST_GENDER_KEYS).optional(),
    electricityIncluded: z.enum(KOST_ELECTRICITY_KEYS).optional(),
    sharedFacilities: z.array(z.enum(KOST_PROFILE_FACILITY_KEYS)).default([]),
  }),
  roomDimensions: z.strictObject({
    houseLocation: z.enum(HOUSE_LOCATIONS),
    roomLengthM: dimensionSchema,
    roomWidthM: dimensionSchema,
  }),
});

export type SeedInterviewFile = z.output<typeof seedInterviewFileSchema>;

export type ExistingSeedState = {
  faqEntries: readonly AdminFaqEntry[];
  kostProfile: StoredKostProfile | null;
  rooms: readonly AdminRoom[];
};

export type RoomDimensionUpdatePlan = {
  code: string;
  roomLengthM: number;
  roomWidthM: number;
};

export type RoomSkipPlan = {
  code: string;
  reason: string;
};

export type InterviewSeedPlan = {
  faqToCreate: FaqSeedCreateInput[];
  faqToCreateVerified: number;
  faqToCreateDraft: number;
  faqSkipped: Array<{ topic: string; question: string }>;
  nextProfile: KostProfileData | null;
  profileFieldsToFill: string[];
  profileFieldsSkipped: string[];
  roomsToUpdate: RoomDimensionUpdatePlan[];
  roomsSkipped: RoomSkipPlan[];
};

export function planInterviewSeed(
  seed: SeedInterviewFile,
  existing: ExistingSeedState,
): InterviewSeedPlan {
  // 1. FAQ entries: create only when normalized (topic, question) does not exist.
  const existingKeys = new Set(
    existing.faqEntries.map((entry) => normalizeFaqKey(entry.topic, entry.question)),
  );
  const faqToCreate: FaqSeedCreateInput[] = [];
  const faqSkipped: Array<{ topic: string; question: string }> = [];

  for (const entry of seed.faqEntries) {
    const key = normalizeFaqKey(entry.topic, entry.question);
    if (existingKeys.has(key)) {
      faqSkipped.push({ topic: entry.topic, question: entry.question });
      continue;
    }
    existingKeys.add(key);
    faqToCreate.push(entry);
  }

  const faqToCreateVerified = faqToCreate.filter((entry) => entry.status === "verified").length;
  const faqToCreateDraft = faqToCreate.filter((entry) => entry.status === "draft").length;

  // 2. Kost profile: fill only missing fields; merge sharedFacilities additively per key.
  const validSeedFacilities = inKostProfileFacilityOrder(
    seed.kostProfile.sharedFacilities.filter(isKostProfileFacilityKey),
  );
  const profileFieldsToFill: string[] = [];
  const profileFieldsSkipped: string[] = [];
  let nextProfile: KostProfileData | null = null;

  if (existing.kostProfile === null) {
    const gender = seed.kostProfile.gender ?? "putra";
    const electricityIncluded = seed.kostProfile.electricityIncluded ?? "tidak_diketahui";
    profileFieldsToFill.push(`gender=${gender}`);
    profileFieldsToFill.push(`electricityIncluded=${electricityIncluded}`);
    if (validSeedFacilities.length > 0) {
      profileFieldsToFill.push(`sharedFacilities+=[${validSeedFacilities.join(", ")}]`);
    }
    nextProfile = {
      gender,
      electricityIncluded,
      sharedFacilities: validSeedFacilities,
      nearestCampus: null,
      distNearestCampusKm: null,
      officialDataFrom: null,
    };
  } else {
    if (seed.kostProfile.gender !== undefined) {
      profileFieldsSkipped.push(`gender (sudah terisi: ${existing.kostProfile.gender})`);
    }
    if (seed.kostProfile.electricityIncluded !== undefined) {
      profileFieldsSkipped.push(
        `electricityIncluded (sudah terisi: ${existing.kostProfile.electricityIncluded})`,
      );
    }

    const existingFacSet = new Set<KostProfileFacilityKey>(existing.kostProfile.sharedFacilities);
    const toAdd: KostProfileFacilityKey[] = [];
    const alreadyChecked: KostProfileFacilityKey[] = [];
    for (const key of validSeedFacilities) {
      if (existingFacSet.has(key)) alreadyChecked.push(key);
      else toAdd.push(key);
    }

    if (alreadyChecked.length > 0) {
      profileFieldsSkipped.push(`sharedFacilities sudah ada: [${alreadyChecked.join(", ")}]`);
    }
    if (toAdd.length > 0) {
      profileFieldsToFill.push(`sharedFacilities+=[${toAdd.join(", ")}]`);
      nextProfile = {
        gender: existing.kostProfile.gender,
        electricityIncluded: existing.kostProfile.electricityIncluded,
        sharedFacilities: inKostProfileFacilityOrder([
          ...existing.kostProfile.sharedFacilities,
          ...toAdd,
        ]),
        nearestCampus: existing.kostProfile.nearestCampus,
        distNearestCampusKm: existing.kostProfile.distNearestCampusKm,
        officialDataFrom: existing.kostProfile.officialDataFrom,
      };
    }
  }

  // 3. Room dimensions: fill only real rooms matching houseLocation with both dimensions empty.
  const roomsToUpdate: RoomDimensionUpdatePlan[] = [];
  const roomsSkipped: RoomSkipPlan[] = [];

  for (const room of existing.rooms) {
    if (room.dataSource === "simulated") {
      roomsSkipped.push({ code: room.code, reason: "data simulasi" });
      continue;
    }
    if (room.houseLocation !== seed.roomDimensions.houseLocation) {
      roomsSkipped.push({
        code: room.code,
        reason:
          room.houseLocation === "front"
            ? "rumah depan (menunggu pengelola)"
            : "lokasi rumah tidak cocok",
      });
      continue;
    }
    if (room.roomLengthM !== null || room.roomWidthM !== null) {
      roomsSkipped.push({
        code: room.code,
        reason: `ukuran sudah terisi (${room.roomLengthM ?? "?"} m x ${room.roomWidthM ?? "?"} m)`,
      });
      continue;
    }
    roomsToUpdate.push({
      code: room.code,
      roomLengthM: seed.roomDimensions.roomLengthM,
      roomWidthM: seed.roomDimensions.roomWidthM,
    });
  }

  return {
    faqToCreate,
    faqToCreateVerified,
    faqToCreateDraft,
    faqSkipped,
    nextProfile,
    profileFieldsToFill,
    profileFieldsSkipped,
    roomsToUpdate,
    roomsSkipped,
  };
}

export type SeedExecutionDeps = {
  createFaq: (input: FaqSeedCreateInput) => Promise<{ id: string }>;
  saveProfile: (input: KostProfileData) => Promise<unknown>;
  updateRoomDimensions: (code: string, patch: { roomLengthM: number; roomWidthM: number }) => Promise<void>;
};

export type SeedExecutionSummary = {
  faqCreated: number;
  faqCreatedVerified: number;
  faqCreatedDraft: number;
  profileUpdated: boolean;
  roomsUpdated: string[];
};

export async function executeInterviewSeed(
  plan: InterviewSeedPlan,
  deps: SeedExecutionDeps,
): Promise<SeedExecutionSummary> {
  let faqCreated = 0;
  let faqCreatedVerified = 0;
  let faqCreatedDraft = 0;

  for (const entry of plan.faqToCreate) {
    await deps.createFaq(entry);
    faqCreated += 1;
    if (entry.status === "verified") faqCreatedVerified += 1;
    else faqCreatedDraft += 1;
  }

  let profileUpdated = false;
  if (plan.nextProfile !== null) {
    await deps.saveProfile(plan.nextProfile);
    profileUpdated = true;
  }

  const roomsUpdated: string[] = [];
  for (const room of plan.roomsToUpdate) {
    await deps.updateRoomDimensions(room.code, {
      roomLengthM: room.roomLengthM,
      roomWidthM: room.roomWidthM,
    });
    roomsUpdated.push(room.code);
  }

  return {
    faqCreated,
    faqCreatedVerified,
    faqCreatedDraft,
    profileUpdated,
    roomsUpdated,
  };
}

export function formatInterviewSeedReport(
  plan: InterviewSeedPlan,
  options: { dryRun: boolean },
): string {
  const modeLabel = options.dryRun ? "DRY-RUN (tidak ada data yang ditulis)" : "EKSEKUSI NYATA";
  const lines: string[] = [
    `Mode: ${modeLabel}`,
    "",
    `1. FAQ (faqEntries):`,
    `   - Akan dibuat: ${plan.faqToCreate.length} (verified: ${plan.faqToCreateVerified}, draft: ${plan.faqToCreateDraft})`,
    `   - Dilewati (sudah ada): ${plan.faqSkipped.length}`,
    "",
    `2. Profil kost (siteSettings/kostProfile):`,
    `   - Field yang akan diisi: ${plan.profileFieldsToFill.length > 0 ? plan.profileFieldsToFill.join("; ") : "(tidak ada)"}`,
    `   - Field yang dilewati (sudah terisi): ${plan.profileFieldsSkipped.length > 0 ? plan.profileFieldsSkipped.join("; ") : "(tidak ada)"}`,
    "",
    `3. Ukuran kamar (rooms):`,
    `   - Kamar yang akan diisi ukurannya (${plan.roomsToUpdate.length}): ${
      plan.roomsToUpdate.length > 0
        ? plan.roomsToUpdate.map((r) => `${r.code} (${r.roomLengthM} m x ${r.roomWidthM} m)`).join(", ")
        : "(tidak ada)"
    }`,
    `   - Kamar yang dilewati (${plan.roomsSkipped.length}): ${
      plan.roomsSkipped.length > 0
        ? plan.roomsSkipped.map((r) => `${r.code} [${r.reason}]`).join(", ")
        : "(tidak ada)"
    }`,
  ];
  return lines.join("\n");
}
