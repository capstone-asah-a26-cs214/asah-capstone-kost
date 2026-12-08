import { afterEach, describe, expect, it, vi } from "vitest";
import { recordChatAnswerSafe } from "@/lib/server/chat-answers";

// Spec owner-insights R4.6: a failed chatAnswers write never disrupts the
// chatbot answer and never logs the answer text.

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getDb: () => {
      throw new Error("Firestore down");
    },
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("recordChatAnswerSafe", () => {
  it("resolves without throwing and logs a fixed line without the text", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const text = "Penanda-jawaban-5e1c tidak boleh tercatat di log.";
    await expect(
      recordChatAnswerSafe({ text, replyType: "answer", answerPath: "retrieval", sourceIds: [] }, null),
    ).resolves.toBeUndefined();
    const logged = errors.mock.calls.flat().map(String).join("\n");
    expect(logged).toBe("Chat answer not recorded.");
    expect(logged).not.toContain("Penanda-jawaban-5e1c");
  });
});
