import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatWidget } from "@/components/catalog/chat-widget";
import { summarizeChatEventsWindow } from "@/lib/business-indicators";
import {
  CHAT_EMPTY_MESSAGE_ERROR,
  CHAT_MESSAGE_LIMIT,
  CHAT_PRIVACY_NOTICE,
  CHAT_TOO_LONG_ERROR,
  CHAT_WIDGET_SUBTITLE,
  CHAT_WIDGET_TITLE,
  countUnicodeCodePoints,
  validateChatDraft,
} from "@/lib/chat-text";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// Spec 11 unit tests: Unicode code point counter (T48), collapsed ChatWidget
// invariants (CB6), no storage / no ml-client import, and 30-day chat summary.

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

describe("ChatWidget static render and source guards (R4, R5, CB6)", () => {
  it("renders collapsed by default without standalone AC, Tersedia, Rp, wa.me, or role=note", () => {
    const html = renderToStaticMarkup(
      createElement(ChatWidget, {
        whatsappNumber: "620000000000",
        kostName: "Kost Umik Susi",
      }),
    );
    expect(html).toContain('data-testid="chat-widget"');
    expect(html).toContain(CHAT_WIDGET_TITLE);
    expect(html).toContain(CHAT_WIDGET_SUBTITLE);
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('data-testid="chat-widget-panel"');
    expect(html).not.toContain('data-testid="chat-privacy-notice"');
    expect(CHAT_PRIVACY_NOTICE).toBe(
      "Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp.",
    );
    expect(html).not.toMatch(/\bac\b/i);
    expect(html).not.toContain("Tersedia");
    expect(html).not.toMatch(/Rp\d/);
    expect(html).not.toContain("wa.me");
    expect(html).not.toContain('role="note"');
  });

  it("never uses localStorage, sessionStorage, IndexedDB, or ml-client", () => {
    const widgetSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"),
    );
    const wrapperSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "catalog-chat.tsx"), "utf8"),
    );
    expect(widgetSource).not.toMatch(/localStorage|sessionStorage|indexedDB|ml-client/i);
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
