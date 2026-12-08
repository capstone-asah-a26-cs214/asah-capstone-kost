import { describe, expect, it, vi } from "vitest";
import {
  CHAT_EVENTS_COLLECTION,
  listChatEventsWindow,
  recordChatEvent,
  recordChatEventSafe,
} from "@/lib/server/chat-events";
import { getDb } from "@/lib/server/firebase";
import { clearEmulatorBeforeEach } from "./helpers";

// Spec 11 R7: metadata-only chatEvents collection (no message text, reply text,
// visitor ID, or IP; 30-day single-field range query without composite index).

clearEmulatorBeforeEach();

describe("chatEvents collection (spec 11 R7)", () => {
  it("stores only approved metadata fields and filters the 30-day WIB window", async () => {
    const now = new Date("2026-12-01T05:00:00Z"); // 2026-12-01 WIB
    const inWindow = new Date("2026-11-02T05:00:00Z"); // 30th day back (included)
    const outsideWindow = new Date("2026-11-01T05:00:00Z"); // 31st day back (excluded)

    await recordChatEvent(
      {
        intent: "price",
        isConfident: true,
        generatedBy: "generative",
        fallbackReason: null,
        roomCodesCount: 2,
        answerPath: "retrieval",
      },
      now,
    );
    await recordChatEvent(
      {
        intent: "out_of_scope",
        isConfident: true,
        generatedBy: "static_faq",
        fallbackReason: "out_of_scope",
        roomCodesCount: 0,
        answerPath: "fallback",
      },
      inWindow,
    );
    await recordChatEvent(
      {
        intent: "facilities",
        isConfident: true,
        generatedBy: "generative",
        fallbackReason: null,
        roomCodesCount: 1,
        answerPath: "keyword",
      },
      outsideWindow,
    );

    const allSnap = await getDb().collection(CHAT_EVENTS_COLLECTION).get();
    expect(allSnap.size).toBe(3);
    for (const doc of allSnap.docs) {
      expect(Object.keys(doc.data()).sort()).toEqual([
        "answerPath",
        "createdAt",
        "day",
        "fallbackReason",
        "generatedBy",
        "intent",
        "isConfident",
        "nearestTopic",
        "partial",
        "replyType",
        "roomCodesCount",
      ]);
    }

    const { window, records } = await listChatEventsWindow(now);
    expect(window.start).toBe("2026-11-02");
    expect(window.end).toBe("2026-12-01");
    expect(records).toHaveLength(2);
    expect(records.map((r) => r.intent).sort()).toEqual(["out_of_scope", "price"]);
    expect(records.map((r) => r.answerPath).sort()).toEqual(["fallback", "retrieval"]);
  });

  it("reads events written before contract 0.10 with answerPath null and drops unknown paths", async () => {
    const now = new Date("2026-12-03T05:00:00Z");
    await getDb().collection(CHAT_EVENTS_COLLECTION).add({
      day: "2026-12-02",
      intent: "price",
      isConfident: true,
      generatedBy: "generative",
      fallbackReason: null,
      roomCodesCount: 1,
    });
    await recordChatEvent(
      {
        intent: "price",
        isConfident: true,
        generatedBy: "generative",
        fallbackReason: null,
        roomCodesCount: 1,
        answerPath: "lainnya" as never,
      },
      now,
    );
    const { records } = await listChatEventsWindow(now);
    expect(records.map((r) => r.answerPath)).toEqual([null, null]);
  });

  // Contract 0.16 (chatbot-conversation R18.4): the partial flag and the computed path.
  it("stores partial and the computed path, and reads older events with partial null", async () => {
    const now = new Date("2026-12-04T05:00:00Z");
    await getDb().collection(CHAT_EVENTS_COLLECTION).add({
      day: "2026-12-03",
      intent: "price",
      isConfident: true,
      generatedBy: "generative",
      fallbackReason: null,
      roomCodesCount: 1,
      answerPath: "retrieval",
      replyType: "answer",
    });
    await recordChatEvent(
      {
        intent: "price",
        isConfident: true,
        generatedBy: "generative",
        fallbackReason: null,
        roomCodesCount: 2,
        answerPath: "computed",
        replyType: "answer",
        partial: true,
      },
      now,
    );
    const { records } = await listChatEventsWindow(now);
    const byPath = Object.fromEntries(records.map((r) => [r.answerPath, r.partial]));
    expect(byPath).toEqual({ retrieval: null, computed: true });
  });

  it("recordChatEventSafe swallows write errors without throwing or leaking details", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const dbSpy = vi.spyOn(getDb(), "collection").mockImplementation(() => {
      throw new Error("secret-visitor-id secret-message-text");
    });
    try {
      await expect(
        recordChatEventSafe({
          intent: "price",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 1,
          answerPath: "retrieval",
        }),
      ).resolves.toBeUndefined();
      expect(spy).toHaveBeenCalledWith("Chat event not recorded.");
      const logged = spy.mock.calls.flat().join(" ");
      expect(logged).not.toContain("secret-visitor-id");
      expect(logged).not.toContain("secret-message-text");
    } finally {
      dbSpy.mockRestore();
      spy.mockRestore();
    }
  });
});
