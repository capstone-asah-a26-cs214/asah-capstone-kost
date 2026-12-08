import { describe, expect, it } from "vitest";
import {
  CHAT_ANSWERS_COLLECTION,
  listRecentChatAnswers,
  recordChatAnswer,
  RECENT_CHAT_ANSWERS_LIMIT,
} from "@/lib/server/chat-answers";
import { listChatEventsForDays, recordChatEvent } from "@/lib/server/chat-events";
import { getDb } from "@/lib/server/firebase";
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
