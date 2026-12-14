import { describe, expect, it } from "vitest";
import { computeOwnerSummary, parseSummaryMonth } from "@/lib/owner-summary";
import {
  CHAT_ANSWERS_COLLECTION,
  listRecentChatAnswers,
  recordChatAnswer,
  RECENT_CHAT_ANSWERS_LIMIT,
} from "@/lib/server/chat-answers";
import { listChatEventsForDays, recordChatEvent } from "@/lib/server/chat-events";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { createMaintenanceLog, listMaintenanceLogsForMonth, updateMaintenanceStatus } from "@/lib/server/maintenance-logs";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";
import { listAllVisitDays } from "@/lib/server/visits";
import { listAllWhatsappClickDays } from "@/lib/server/whatsapp-clicks";
import { getKostProfile, KOST_PROFILE_DOC_ID, saveKostProfile, SITE_SETTINGS_COLLECTION } from "@/lib/server/kost-profile";
import { clearEmulatorBeforeEach } from "./helpers";

// Spec owner-insights against the Firestore emulator: chatAnswers storage
// and reading (R4.1, R4.2, R4.7), the month range of chatEvents (R1.7), and
// the optional officialDataFrom field of the kost profile (R2.1 to R2.3).

clearEmulatorBeforeEach();

describe("chatAnswers (R4.1, R4.2, R4.7)", () => {
  it("lists the latest 50 answers, newest first", async () => {
    for (let index = 0; index < RECENT_CHAT_ANSWERS_LIMIT + 2; index += 1) {
      await recordChatAnswer(
        { text: `Jawaban ${index}`, replyType: "answer", answerPath: "retrieval", sourceIds: [`R-${index}`] },
        null,
      );
    }
    const answers = await listRecentChatAnswers();
    expect(answers).toHaveLength(RECENT_CHAT_ANSWERS_LIMIT);
    expect(answers[0].text).toBe(`Jawaban ${RECENT_CHAT_ANSWERS_LIMIT + 1}`);
    expect(answers.at(-1)?.text).toBe("Jawaban 2");
    expect(answers[0]).toMatchObject({ replyType: "answer", answerPath: "retrieval", sourceIds: ["R-51"] });
    expect(answers[0].createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("drops an unknown answer path and skips a damaged document", async () => {
    await recordChatAnswer({ text: "Halo", replyType: "greeting", answerPath: "lain", sourceIds: [] }, null);
    await getDb().collection(CHAT_ANSWERS_COLLECTION).add({ text: 42, replyType: "answer" });
    const answers = await listRecentChatAnswers();
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ text: "Halo", answerPath: null });
  });

  it("is empty before any answer", async () => {
    expect(await listRecentChatAnswers()).toEqual([]);
  });
});

describe("chatEvents for a month (R1.7)", () => {
  it("returns the events of the inclusive WIB day range only", async () => {
    const base = { intent: null, isConfident: null, generatedBy: "generative" as const, fallbackReason: null, roomCodesCount: 0, answerPath: "retrieval" as const };
    await recordChatEvent({ ...base, replyType: "answer" }, new Date("2026-10-31T16:59:00.000Z")); // 31 Oct 23:59 WIB
    await recordChatEvent({ ...base, replyType: "answer" }, new Date("2026-10-31T17:00:00.000Z")); // 1 Nov 00:00 WIB
    await recordChatEvent({ ...base, replyType: "no_data", nearestTopic: "faq:hewan" }, new Date("2026-11-30T16:59:00.000Z"));
    await recordChatEvent({ ...base, replyType: "answer" }, new Date("2026-11-30T17:00:00.000Z")); // 1 Dec WIB
    const records = await listChatEventsForDays("2026-11-01", "2026-11-30");
    expect(records.map((record) => record.day).sort()).toEqual(["2026-11-01", "2026-11-30"]);
    expect(records.find((record) => record.replyType === "no_data")?.nearestTopic).toBe("faq:hewan");
  });
});

describe("officialDataFrom (R2.1 to R2.3)", () => {
  const PROFILE = {
    gender: "putra",
    electricityIncluded: "tidak_diketahui",
    sharedFacilities: [],
    nearestCampus: null,
    distNearestCampusKm: null,
  };

  it("builds actions from the same monthly reads, across the trial boundary (owner-action-brief R1–R2)", async () => {
    const db = getDb();
    const month = parseSummaryMonth({ bulan: "2026-11" }, new Date("2026-12-09T05:00:00Z"));
    await saveKostProfile({ ...PROFILE, officialDataFrom: "2026-11-15" });
    const fields = {
      roomType: "Standar", isActive: true, verificationStatus: "verified", status: "occupied",
      statusUpdatedAt: Timestamp.fromDate(new Date("2026-12-01T00:00:00Z")),
      dataSource: "manager", statusSource: "manager", houseLocation: "front",
    };
    await db.doc("rooms/BR-01").set(fields);
    await db.doc("rooms/BR-SIM").set({ ...fields, status: "available", dataSource: "simulated" });
    for (const [from, to, at] of [
      ["unconfirmed", "available", "2026-11-01T08:00:00Z"], ["available", "occupied", "2026-12-01T00:00:00Z"],
    ]) {
      await db.collection("roomStatusEvents").add({
        roomCode: "BR-01", kind: "status", from, to, at: Timestamp.fromDate(new Date(at)), isSimulated: false,
      });
    }
    const report = { category: "water", location: "BR-01", reportedDay: "2026-11-15", note: "Laporan uji." };
    const closed = await createMaintenanceLog(report);
    await updateMaintenanceStatus({ ...closed, status: "done", doneDay: "2026-11-30" });
    const later = await createMaintenanceLog(report);
    await updateMaintenanceStatus({ ...later, status: "done", doneDay: "2026-12-03" });
    await createMaintenanceLog({ ...report, location: "shared" });
    await createMaintenanceLog({ ...report, location: "BR-SIM" });
    await createMaintenanceLog({ ...report, reportedDay: "2026-11-14" });
    const chat = {
      intent: null, isConfident: null, generatedBy: "generative" as const, fallbackReason: null, roomCodesCount: 0,
      answerPath: "retrieval" as const,
    };
    await recordChatEvent({ ...chat, replyType: "no_data" }, new Date("2026-11-14T16:59:59Z"));
    await recordChatEvent({ ...chat, replyType: "answer", partial: true }, new Date("2026-11-14T17:00:00Z"));
    await recordChatEvent({ ...chat, replyType: "handoff" }, new Date("2026-11-30T16:59:59Z"));
    const summary = computeOwnerSummary({
      rooms: await listAdminRooms(), events: await listRoomStatusEvents(),
      visitDays: await listAllVisitDays(), clickDays: await listAllWhatsappClickDays(),
      officialDataFrom: (await getKostProfile())?.officialDataFrom ?? null,
      maintenanceLogs: await listMaintenanceLogsForMonth(month.start, month.end),
      chatEvents: await listChatEventsForDays(month.start, month.end),
    }, month);
    expect(summary.rooms.available).toBe(1);
    expect(summary.maintenance).toMatchObject({ received: 5, done: 1 });
    expect(summary.chat.total).toBe(3);
    expect(summary.actionBrief).toEqual({
      state: "official", start: "2026-11-15", end: "2026-11-30", partial: true,
      actions: [{ kind: "maintenance", count: 2 }, { kind: "promotion", count: 1 }, { kind: "faq", count: 2 }],
    });
  });

  it("saves and reads back the date, and null when left out", async () => {
    expect((await saveKostProfile({ ...PROFILE, officialDataFrom: "2026-11-15" })).officialDataFrom).toBe("2026-11-15");
    expect((await getKostProfile())?.officialDataFrom).toBe("2026-11-15");
    expect((await saveKostProfile(PROFILE)).officialDataFrom).toBeNull();
  });

  it("reads a profile saved before the field existed, or with a damaged value, as null", async () => {
    const ref = getDb().collection(SITE_SETTINGS_COLLECTION).doc(KOST_PROFILE_DOC_ID);
    await ref.set({ ...PROFILE, gender: "putri" });
    expect(await getKostProfile()).toMatchObject({ gender: "putri", officialDataFrom: null });
    await ref.set({ ...PROFILE, officialDataFrom: "2026-02-30" });
    expect((await getKostProfile())?.officialDataFrom).toBeNull();
  });

  it("refuses a future date", async () => {
    await expect(saveKostProfile({ ...PROFILE, officialDataFrom: "2999-01-01" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });
});
