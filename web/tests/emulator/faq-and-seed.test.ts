import { describe, expect, it } from "vitest";
import {
  createFaqEntry,
  createFaqEntryFromSeed,
  listAdminFaqEntries,
  listPublicFaqEntries,
  setFaqActive,
  setFaqVerification,
  updateFaqEntry,
} from "@/lib/server/faq";
import { getKostProfile, saveKostProfile } from "@/lib/server/kost-profile";
import { createRoom, getAdminRoom, listAdminRooms, setRoomStatus, updateRoom } from "@/lib/server/rooms";
import {
  executeInterviewSeed,
  formatInterviewSeedReport,
  planInterviewSeed,
  type SeedInterviewFile,
} from "@/scripts/interview-seed";
import { clearEmulatorBeforeEach } from "./helpers";

clearEmulatorBeforeEach();

const SAMPLE_SEED: SeedInterviewFile = {
  sourceNote: "Wawancara tim dengan pengelola (rekaman), Desember 2026",
  faqEntries: [
    {
      topic: "jenis_kost",
      question: "Kost ini untuk putra atau putri?",
      answer: "Kost Umik Susi adalah kost putra.",
      status: "verified",
      active: true,
      sourceNote: "Wawancara tim dengan pengelola (rekaman), Desember 2026",
    },
    {
      topic: "jam_malam",
      question: "Apakah ada jam malam?",
      answer: "Tidak ada jam malam. Setiap penghuni mendapat kunci gerbang.",
      status: "verified",
      active: true,
      sourceNote: "Wawancara tim dengan pengelola (rekaman), Desember 2026",
    },
    {
      topic: "listrik",
      question: "Apakah listrik sudah termasuk harga?",
      answer: "[belum ditanyakan ke pengelola]",
      status: "draft",
      active: true,
      sourceNote: "Wawancara tim dengan pengelola (rekaman), Desember 2026",
    },
  ],
  kostProfile: {
    gender: "putra",
    electricityIncluded: "tidak_diketahui",
    sharedFacilities: ["shared_wifi", "cctv", "gate_key", "near_minimarket"],
  },
  roomDimensions: {
    houseLocation: "back",
    roomLengthM: 3,
    roomWidthM: 4,
  },
};

describe("faqEntries Firestore repository (kost-faq R1, R2, R3)", () => {
  it("supports create (draft), update, verify, deactivate, reactivate without deleting documents", async () => {
    const { id } = await createFaqEntry({
      topic: "hewan",
      question: "Boleh bawa kucing?",
      answer: "Boleh.",
      sourceNote: "Diisi pengelola",
    });

    // Draft entry is hidden from public list
    expect(await listPublicFaqEntries()).toEqual([]);

    const admin1 = await listAdminFaqEntries();
    expect(admin1).toHaveLength(1);
    expect(admin1[0]).toMatchObject({
      id,
      topic: "hewan",
      status: "draft",
      active: true,
    });

    await updateFaqEntry({
      id,
      topic: "hewan",
      question: "Boleh membawa hewan peliharaan?",
      answer: "Boleh, kecuali anjing.",
      sourceNote: "Diisi pengelola",
    });

    await setFaqVerification({ id, status: "verified" });
    const pub1 = await listPublicFaqEntries();
    expect(pub1).toEqual([
      {
        id,
        topic: "hewan",
        question: "Boleh membawa hewan peliharaan?",
        answer: "Boleh, kecuali anjing.",
      },
    ]);

    // Deactivating hides from public while keeping document in Firestore
    await setFaqActive({ id, active: false });
    expect(await listPublicFaqEntries()).toEqual([]);
    const admin2 = await listAdminFaqEntries();
    expect(admin2).toHaveLength(1);
    expect(admin2[0].active).toBe(false);

    await setFaqActive({ id, active: true });
    expect(await listPublicFaqEntries()).toHaveLength(1);
  });
});

describe("seed-from-interview additive & idempotent behavior (kost-faq R5)", () => {
  it("never overwrites existing data, skips front/simulated/sized rooms, and creates zero duplicates on second run", async () => {
    // Pre-existing FAQ with same topic+question (different answer) — MUST NOT be overwritten
    await createFaqEntryFromSeed({
      topic: "jenis_kost",
      question: "  Kost ini untuk putra atau putri? ",
      answer: "Jawaban yang sudah diisi pengelola.",
      status: "verified",
      active: true,
      sourceNote: "Diisi pengelola",
    });

    // Pre-existing kostProfile with gender="campur", nearestCampus, and car_parking
    await saveKostProfile({
      gender: "campur",
      electricityIncluded: "tidak",
      sharedFacilities: ["car_parking", "near_minimarket"],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.2,
    });

    // Seed 4 rooms:
    // 1. B-01: real back room, empty dims -> SHOULD be filled 3x4, keeping price & status
    await createRoom({
      code: "B-01",
      name: "Belakang 1",
      roomType: "Standar",
      monthlyPrice: 650_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      dataSource: "manager",
      statusSource: "manager",
      requestId: crypto.randomUUID(),
    });
    await setRoomStatus("B-01", "occupied");

    // 2. B-02: real back room, ALREADY has dims 3.5x4 -> MUST NOT be overwritten
    await createRoom({
      code: "B-02",
      name: "Belakang 2",
      roomType: "Standar",
      monthlyPrice: 700_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      roomLengthM: 3.5,
      roomWidthM: 4,
      dataSource: "manager",
      statusSource: "manager",
      requestId: crypto.randomUUID(),
    });

    // 3. D-01: real front room, empty dims -> MUST be skipped (front house)
    await createRoom({
      code: "D-01",
      name: "Depan 1",
      roomType: "Standar AC",
      monthlyPrice: 900_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "front",
      hasAc: true,
      dataSource: "manager",
      statusSource: "manager",
      requestId: crypto.randomUUID(),
    });

    // 4. CONTOH-01: simulated back room -> MUST be skipped
    await createRoom({
      code: "CONTOH-01",
      name: "Contoh Simulasi",
      roomType: "Standar",
      monthlyPrice: 750_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      dataSource: "simulated",
      statusSource: "simulated",
      requestId: crypto.randomUUID(),
    });

    const b01Before = await getAdminRoom("B-01");

    // Step 1: Dry-run plans accurately without writing anything
    const plan1 = planInterviewSeed(SAMPLE_SEED, {
      faqEntries: await listAdminFaqEntries(),
      kostProfile: await getKostProfile(),
      rooms: await listAdminRooms(),
    });
    expect(plan1.faqToCreate).toHaveLength(2);
    expect(plan1.faqToCreateVerified).toBe(1);
    expect(plan1.faqToCreateDraft).toBe(1);
    expect(plan1.faqSkipped).toHaveLength(1);
    expect(plan1.roomsToUpdate.map((r) => r.code)).toEqual(["B-01"]);
    expect(plan1.roomsSkipped.map((r) => r.code).sort()).toEqual(["B-02", "CONTOH-01", "D-01"]);
    expect(formatInterviewSeedReport(plan1, { dryRun: true })).toContain("DRY-RUN");

    // Step 2: First real execution
    const summary1 = await executeInterviewSeed(plan1, {
      createFaq: (entry) => createFaqEntryFromSeed(entry),
      saveProfile: (profile) => saveKostProfile(profile),
      updateRoomDimensions: (code, patch) => updateRoom(code, patch),
    });
    expect(summary1).toEqual({
      faqCreated: 2,
      faqCreatedVerified: 1,
      faqCreatedDraft: 1,
      profileUpdated: true,
      roomsUpdated: ["B-01"],
    });

    // Verify existing FAQ answer was NOT overwritten and draft is NOT public
    const allFaq = await listAdminFaqEntries();
    expect(allFaq).toHaveLength(3);
    expect(allFaq.find((f) => f.topic === "jenis_kost")?.answer).toBe(
      "Jawaban yang sudah diisi pengelola.",
    );
    const pubFaq = await listPublicFaqEntries();
    expect(pubFaq).toHaveLength(2);
    expect(pubFaq.some((f) => f.topic === "listrik")).toBe(false);

    // Verify kostProfile kept existing gender/electricity/campus & added missing shared facilities
    const profileAfter = await getKostProfile();
    expect(profileAfter).toMatchObject({
      gender: "campur",
      electricityIncluded: "tidak",
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.2,
    });
    expect(profileAfter?.sharedFacilities).toEqual(
      expect.arrayContaining(["car_parking", "near_minimarket", "shared_wifi", "cctv", "gate_key"]),
    );

    // Verify B-01 got 3x4 while price, status, and statusUpdatedAt stayed untouched
    const b01After = await getAdminRoom("B-01");
    expect(b01After?.roomLengthM).toBe(3);
    expect(b01After?.roomWidthM).toBe(4);
    expect(b01After?.monthlyPrice).toBe(650_000);
    expect(b01After?.status).toBe("occupied");
    expect(b01After?.statusUpdatedAt).toBe(b01Before?.statusUpdatedAt);

    // Verify B-02, D-01, CONTOH-01 were untouched
    expect((await getAdminRoom("B-02"))?.roomLengthM).toBe(3.5);
    expect((await getAdminRoom("D-01"))?.roomLengthM).toBeNull();
    expect((await getAdminRoom("CONTOH-01"))?.roomLengthM).toBeNull();

    // Step 3: Second run produces ZERO writes and ZERO duplicates
    const plan2 = planInterviewSeed(SAMPLE_SEED, {
      faqEntries: await listAdminFaqEntries(),
      kostProfile: await getKostProfile(),
      rooms: await listAdminRooms(),
    });
    expect(plan2.faqToCreate).toHaveLength(0);
    expect(plan2.faqSkipped).toHaveLength(3);
    expect(plan2.nextProfile).toBeNull();
    expect(plan2.roomsToUpdate).toHaveLength(0);
  });
});
