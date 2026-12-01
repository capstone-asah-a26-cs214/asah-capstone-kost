import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatWidget } from "@/components/catalog/chat-widget";
import { OpenChatButton } from "@/components/catalog/open-chat-button";
import { summarizeChatEventsWindow } from "@/lib/business-indicators";
import {
  CHAT_CLOSE_ARIA_LABEL,
  CHAT_EMPTY_MESSAGE_ERROR,
  CHAT_LAUNCHER_ARIA_LABEL,
  CHAT_MESSAGE_LIMIT,
  CHAT_PRIVACY_NOTICE,
  CHAT_ROOM_TRIGGER_LABEL,
  CHAT_TOO_LONG_ERROR,
  CHAT_WIDGET_TITLE,
  countUnicodeCodePoints,
  validateChatDraft,
} from "@/lib/chat-text";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// Spec 11 & responsive-public revision unit tests: Unicode code point counter
// (T48), floating ChatWidget SSR empty guard (no dead buttons without JS),
// no storage / no ml-client import, and 30-day chat summary.

describe("Unicode code point counter and draft validation (T48, R4.3, R4.4)", () => {
  it("counts trimmed Unicode code points identically to Zod 4.6.7, including single-code-point emoji", () => {
    const smile = String.fromCodePoint(0x1f642);
    expect(smile.length).toBe(2); // UTF-16 code units
    expect(countUnicodeCodePoints(`  ${smile}  `)).toBe(1);
    expect(countUnicodeCodePoints(smile.repeat(500))).toBe(500);
    expect(validateChatDraft(smile.repeat(500))).toEqual({
      ok: true,
      trimmed: smile.repeat(500),
      count: 500,
    });
    expect(validateChatDraft(smile.repeat(501))).toEqual({
      ok: false,
      error: CHAT_TOO_LONG_ERROR,
      count: 501,
    });
    expect(validateChatDraft("   \n\t  ")).toEqual({
      ok: false,
      error: CHAT_EMPTY_MESSAGE_ERROR,
      count: 0,
    });
    expect(CHAT_MESSAGE_LIMIT).toBe(500);
  });
});

describe("Floating ChatWidget SSR guard and source invariants (R4, R5, RP8)", () => {
  it("renders nothing during SSR so there are no dead chatbot buttons when JavaScript is disabled", () => {
    const widgetHtml = renderToStaticMarkup(
      createElement(ChatWidget, {
        whatsappNumber: "620000000000",
        kostName: "Kost Umik Susi",
      }),
    );
    const triggerHtml = renderToStaticMarkup(
      createElement(OpenChatButton, {
        label: CHAT_ROOM_TRIGGER_LABEL,
      }),
    );
    expect(widgetHtml).toBe("");
    expect(triggerHtml).toBe("");
    expect(CHAT_WIDGET_TITLE).toBe("Tanya chatbot");
    expect(CHAT_LAUNCHER_ARIA_LABEL).toBe("Buka chatbot");
    expect(CHAT_CLOSE_ARIA_LABEL).toBe("Tutup chatbot");
    expect(CHAT_PRIVACY_NOTICE).toBe(
      "Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp.",
    );
  });

  it("never uses localStorage, sessionStorage, IndexedDB, or ml-client and hides when printing", () => {
    const widgetSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"),
    );
    const wrapperSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "catalog-chat.tsx"), "utf8"),
    );
    expect(widgetSource).not.toMatch(/localStorage|sessionStorage|indexedDB|ml-client/i);
    expect(widgetSource).toContain("print:hidden");
    expect(widgetSource).toContain('event.key === "Escape"');
    expect(widgetSource).toContain("OPEN_CHATBOT_EVENT");
    expect(wrapperSource).not.toMatch(/ml-client/);
    expect(wrapperSource).toContain("getConfig().mlBaseUrl === null");
  });
});

describe("summarizeChatEventsWindow (R7.5)", () => {
  const period = { start: "2026-11-02", end: "2026-12-01", days: 30 };

  it("returns null percentages when empty (no division by zero)", () => {
    const summary = summarizeChatEventsWindow([], period);
    expect(summary.totalQuestions).toBe(0);
    expect(summary.generativeRate).toBeNull();
    expect(summary.fallbackOrFaqRate).toBeNull();
    expect(summary.byIntent.every((row) => row.count === 0)).toBe(true);
  });

  it("computes Gemini vs FAQ/fallback shares and counts per intent accurately", () => {
    const summary = summarizeChatEventsWindow(
      [
        {
          day: "2026-12-01",
          intent: "price",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 1,
        },
        {
          day: "2026-12-01",
          intent: "facilities",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 2,
        },
        {
          day: "2026-12-01",
          intent: "house_rules",
          isConfident: true,
          generatedBy: "static_faq",
          fallbackReason: "no_data",
          roomCodesCount: 0,
        },
        {
          day: "2026-12-01",
          intent: null,
          isConfident: null,
          generatedBy: "web_fallback",
          fallbackReason: "ml_unavailable",
          roomCodesCount: 0,
        },
      ],
      period,
    );

    expect(summary.totalQuestions).toBe(4);
    expect(summary.generativeCount).toBe(2);
    expect(summary.fallbackOrFaqCount).toBe(2);
    expect(summary.generativeRate).toBe(0.5);
    expect(summary.fallbackOrFaqRate).toBe(0.5);
    const byKey = Object.fromEntries(summary.byIntent.map((r) => [r.intent, r.count]));
    expect(byKey.price).toBe(1);
    expect(byKey.facilities).toBe(1);
    expect(byKey.house_rules).toBe(1);
    expect(byKey.unavailable).toBe(1);
    expect(byKey.out_of_scope).toBe(0);
  });
});
