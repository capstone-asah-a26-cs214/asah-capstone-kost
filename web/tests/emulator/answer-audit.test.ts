import { afterEach, expect, it, vi } from "vitest";
import { auditAnswers } from "@/lib/server/answer-audit";
import { listRecentChatAnswers } from "@/lib/server/chat-answers";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { auditKostMlAnswers } from "@/lib/server/ml-client";
import { clearEmulatorBeforeEach } from "./helpers";

vi.mock("@/lib/server/ml-client", () => ({ auditKostMlAnswers: vi.fn() }));
clearEmulatorBeforeEach();
afterEach(() => { vi.clearAllMocks(); });

it("checks only facts that existed for that answer and never sends unverified records or visitor data", async () => {
  const db = getDb();
  const before = Timestamp.fromMillis(1000);
  const after = Timestamp.fromMillis(9000);
  const faq = {
    topic: "hewan", question: "Pertanyaan FAQ rahasia uji", answer: "Hewan boleh kecuali anjing.",
    sourceNote: "Catatan privat uji", active: true, status: "verified", updatedAt: before,
  };
  const room = {
    isActive: true, verificationStatus: "verified", dataSource: "manager", statusSource: "manager",
    status: "occupied", monthlyPrice: 900000, updatedAt: before, hasAc: true,
    facilities: ["bed"], otherFacilities: ["Tambahan"], roomType: "Standar", houseLocation: "front",
  };
  await db.doc("faqEntries/VER").set(faq);
  await db.doc("faqEntries/DRAFT").set({ ...faq, status: "draft" });
  await db.doc("faqEntries/OFF").set({ ...faq, active: false });
  await db.doc("faqEntries/LATE").set({ ...faq, updatedAt: after });
  await db.doc("faqEntries/OTHER").set({ ...faq, topic: "survei" });
  await db.doc("rooms/C-1").set(room);
  await db.doc("rooms/C-2").set({ ...room, dataSource: "simulated" });
  await db.doc("rooms/C-3").set({ ...room, statusUpdatedAt: after });
  await db.doc("rooms/C-4").set({ ...room, updatedAt: null });
  const refs = [
    ["faq:VER"], ["faq:DRAFT"], ["faq:OFF"], ["faq:LATE"], ["faq:VER", "faq:DELETED"],
    [], ["profile-gender"], ["C-2"], ["C-3"], ["C-4"], ["faq:OTHER"], ["C-1"],
  ];
  for (const [index, sourceIds] of refs.entries()) {
    await db.doc(`chatAnswers/A${index}`).set({
      sourceIds, createdAt: Timestamp.fromMillis(5000 - index),
      text: index === 0 ? "Anjing boleh. uji@example.test" : "Kamar C-1 terisi.",
    });
  }
  const answers = await listRecentChatAnswers();
  vi.mocked(auditKostMlAnswers).mockResolvedValueOnce([
    { label: "review", topic: "pets", source_index: 0 },
    { label: "consistent", topic: "status", source_index: 0 },
  ]);
  const report = await auditAnswers(answers);
  expect(auditKostMlAnswers).toHaveBeenCalledTimes(1);
  expect(auditKostMlAnswers).toHaveBeenCalledWith([
    { answer: "Anjing boleh. [disamarkan]", sources: [{ kind: "faq", topic: "hewan", text: faq.answer }] },
    { answer: "Kamar C-1 terisi.", sources: [{
      kind: "room", code: "C-1", status: "occupied", monthly_price: 900000, has_ac: true, facilities: ["bed"],
    }] },
  ]);
  expect(report.rows[0]).toMatchObject({ label: "review", detail: faq.answer });
  expect(report.rows.slice(1, 10).every((r) => r.label === "historical")).toBe(true);
  expect(report.rows[10]).toEqual({ label: "insufficient" });
  expect(report.rows[11]).toMatchObject({ label: "consistent", detail: "Terisi" });
  expect(await listRecentChatAnswers()).toEqual(answers);

  await db.doc("faqEntries/VER").update({ updatedAt: after });
  expect((await auditAnswers([answers[0]])).rows).toEqual([{ label: "historical" }]);
  expect(auditKostMlAnswers).toHaveBeenCalledTimes(1);
});
