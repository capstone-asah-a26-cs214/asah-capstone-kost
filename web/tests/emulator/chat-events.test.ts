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
      },
      outsideWindow,
    );

    const allSnap = await getDb().collection(CHAT_EVENTS_COLLECTION).get();
    expect(allSnap.size).toBe(3);
    for (const doc of allSnap.docs) {
      expect(Object.keys(doc.data()).sort()).toEqual([
        "createdAt",
        "day",
        "fallbackReason",
        "generatedBy",
        "intent",
        "isConfident",
        "roomCodesCount",
      ]);
    }

    const { window, records } = await listChatEventsWindow(now);
    expect(window.start).toBe("2026-11-02");
    expect(window.end).toBe("2026-12-01");
    expect(records).toHaveLength(2);
    expect(records.map((r) => r.intent).sort()).toEqual(["out_of_scope", "price"]);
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
