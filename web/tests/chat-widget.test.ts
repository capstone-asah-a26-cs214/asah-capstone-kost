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
  CHAT_COUNTER_VISIBLE_AT,
  CHAT_EMPTY_MESSAGE_ERROR,
  CHAT_GREETING_MESSAGE,
  CHAT_INPUT_PLACEHOLDER,
  CHAT_LAUNCHER_ARIA_LABEL,
  CHAT_MANAGER_LINK_LABEL,
  CHAT_MAPS_LINK_LABEL,
  CHAT_MESSAGE_LIMIT,
  CHAT_PRIVACY_INFO_LABEL,
  CHAT_PRIVACY_NOTICE,
  CHAT_PRIVACY_SHORT_NOTICE,
  CHAT_REPLY_TYPES,
  CHAT_ROOM_TRIGGER_LABEL,
  CHAT_SEND_ARIA_LABEL,
  CHAT_TOO_LONG_ERROR,
  CHAT_WARMUP_INTERVAL_MS,
  CHAT_WIDGET_TITLE,
  chatMapsUrl,
  chatReplyBadge,
  chatWhatsappStyle,
  cleanChatSuggestions,
  countUnicodeCodePoints,
  normalizeChatReplyType,
  validateChatDraft,
} from "@/lib/chat-text";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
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
    expect(CHAT_GREETING_MESSAGE).toBe("Halo kak, mau tanya apa soal kamar?");
    expect(CHAT_INPUT_PLACEHOLDER).toBe("Tulis pertanyaan…");
    expect(CHAT_SEND_ARIA_LABEL).toBe("Kirim");
    expect(CHAT_COUNTER_VISIBLE_AT).toBe(400);
    expect(CHAT_LAUNCHER_ARIA_LABEL).toBe("Buka chatbot");
    expect(CHAT_CLOSE_ARIA_LABEL).toBe("Tutup chatbot");
    expect(CHAT_PRIVACY_SHORT_NOTICE).toBe(
      "Jangan tulis data pribadi. Diproses AI Google di luar Indonesia.",
    );
    expect(CHAT_PRIVACY_INFO_LABEL).toBe("Info");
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

// public-redesign R9.1-R9.5 (design.md 6.7): the widget is part of the navy
// sign system and never adds an accent fill (Q1: the send button is ink).
describe("ChatWidget in the public style (public-redesign R9)", () => {
  const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"));
  const classesOf = (marker: string): string => {
    const index = source.indexOf(marker);
    expect(index, marker).toBeGreaterThan(-1);
    const match = source.slice(index).match(/className=(?:"([^"]*)"|\{`([^`]*)`)/);
    expect(match, marker).not.toBeNull();
    return match?.[1] ?? match?.[2] ?? "";
  };
  const has = (classes: string, name: string) => classes.split(/\s+/).includes(name);

  it("gives the launcher a navy fill with a 2 px white edge (R9.1)", () => {
    const launcher = classesOf('data-testid="chat-widget-toggle"');
    for (const name of ["bg-sign", "border-2", "border-surface", "text-surface", "h-14", "w-14", "rounded-full"]) {
      expect(has(launcher, name), name).toBe(true);
    }
  });

  it("makes the header a navy sign with a white title, a white underlined link, and a light 44 px close button (R9.2)", () => {
    const header = classesOf('data-testid="chat-widget-header"');
    expect(has(header, "on-sign")).toBe(true);
    expect(has(header, "bg-sign")).toBe(true);
    expect(has(classesOf("id={titleId}"), "text-surface")).toBe(true);
    const link = classesOf('data-testid="chat-manager-link"');
    for (const name of ["text-surface", "underline", "min-h-11"]) expect(has(link, name), name).toBe(true);
    const close = classesOf('data-testid="chat-widget-close"');
    for (const name of ["border-sign-ink-2", "text-surface", "h-11", "w-11"]) expect(has(close, name), name).toBe(true);
  });

  it("uses navy user bubbles, outlined 6 px question pills, and an ink send button (R9.3, R9.4)", () => {
    expect(has(classesOf('data-testid="chat-message-user"'), "justify-end")).toBe(true);
    const userBubble = source.match(/max-w-\[85%\] rounded-2xl (bg-\S+) px-3\.5 py-2\.5 text-sm break-words text-surface/);
    expect(userBubble?.[1]).toBe("bg-sign");
    const pill = classesOf('data-testid="chat-suggestion"');
    for (const name of ["rounded-md", "border", "border-control-line", "min-h-11"]) expect(has(pill, name), name).toBe(true);
    expect(has(pill, "rounded-full")).toBe(false);
    const send = classesOf('data-testid="chat-submit"');
    for (const name of ["bg-ink", "text-surface", "h-11", "w-11"]) expect(has(send, name), name).toBe(true);
  });

  it("writes the WhatsApp option as an ink underlined link and keeps the prominent one outlined (R9.5, design 6.7)", () => {
    const option = classesOf('data-variant="option"');
    for (const name of ["text-ink", "underline", "min-h-11"]) expect(has(option, name), name).toBe(true);
    expect(has(option, "border")).toBe(false);
    const prominent = classesOf('data-variant="prominent"');
    for (const name of ["border", "border-ink", "bg-surface", "text-ink"]) expect(has(prominent, name), name).toBe(true);
  });

  it("has no accent fill, accent text, or accent edge anywhere (R9.4, R2.2)", () => {
    expect(source).not.toMatch(/(^|[\s:"`])(bg|text|border|ring)-accent/);
  });
});

// Spec chatbot-conversation (contract 0.11): WhatsApp, badges, and pills per reply type.
describe("reply types and pills of the widget (chatbot-conversation R1, R3.4, R4.6, R6.4)", () => {
  it("shows WhatsApp only for no_data (as an option), handoff, and fallback (prominent)", () => {
    const styles = Object.fromEntries(CHAT_REPLY_TYPES.map((type) => [type, chatWhatsappStyle(type)]));
    expect(styles).toEqual({
      greeting: "none",
      thanks: "none",
      smalltalk: "none",
      answer: "none",
      clarify: "none",
      no_data: "option",
      out_of_scope: "none",
      handoff: "prominent",
      fallback: "prominent",
      location: "none",
    });
  });

  // Contract 0.16 (chatbot-conversation R18.2): a partial answer offers WhatsApp among the pills.
  it("shows WhatsApp as an option for a partial answer only", () => {
    expect(chatWhatsappStyle("answer", true)).toBe("option");
    expect(chatWhatsappStyle("answer", false)).toBe("none");
    expect(chatWhatsappStyle("greeting", true)).toBe("none");
    expect(chatWhatsappStyle("handoff", true)).toBe("prominent");
  });

  it("puts no badge on small talk and answers, and a distinct badge on the rest", () => {
    for (const type of ["greeting", "thanks", "smalltalk", "answer", "location"] as const) {
      expect(chatReplyBadge(type)).toBeNull();
    }
    const badges = (["clarify", "no_data", "out_of_scope", "handoff", "fallback"] as const).map(chatReplyBadge);
    expect(badges).toEqual(["Klarifikasi", "Info belum tersedia", "Di luar topik", "Perlu pengelola", "Jawaban cadangan"]);
  });

  it("shows an unknown reply type as a fallback", () => {
    expect(normalizeChatReplyType("greeting")).toBe("greeting");
    expect(normalizeChatReplyType("clarification")).toBe("fallback");
    expect(normalizeChatReplyType(undefined)).toBe("fallback");
    expect(normalizeChatReplyType("location")).toBe("location");
  });

  it("keeps a map link only on a location reply and only over https (contract 0.15, R14.4)", () => {
    const link = "https://maps.example.test/kost-e2e";
    expect(chatMapsUrl("location", link)).toBe(link);
    expect(chatMapsUrl("answer", link)).toBeNull();
    expect(chatMapsUrl("location", null)).toBeNull();
    expect(chatMapsUrl("location", 7)).toBeNull();
    expect(chatMapsUrl("location", "javascript:alert(1)")).toBeNull();
    expect(chatMapsUrl("location", "http://maps.example.test/x")).toBeNull();
    expect(CHAT_MAPS_LINK_LABEL).toBe("Buka di Google Maps");
    const widgetSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"),
    );
    expect(widgetSource).toContain('data-testid="chat-maps-link"');
    expect(widgetSource).toContain('rel="noopener noreferrer"');
  });

  it("keeps at most 4 short distinct pills and never the old static ones", () => {
    expect(cleanChatSuggestions(null)).toEqual([]);
    expect(cleanChatSuggestions(["Harga kamar AC", " Harga kamar AC ", "", 3, "y".repeat(41), "a", "b", "c"])).toEqual([
      "Harga kamar AC",
      "a",
      "b",
      "c",
    ]);
    const widgetSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"),
    );
    expect(widgetSource).not.toMatch(/CHAT_QUICK_PROMPTS|Di mana lokasi kostnya/);
    expect(CHAT_WARMUP_INTERVAL_MS).toBe(30_000);
  });
});

// Round 2 of chatbot-conversation (3 December 2026): "Chat pengelola" in the widget header.
describe("Chat pengelola link in the widget header (chatbot-conversation R1.9)", () => {
  it("uses the general template without a room link and is never recorded", () => {
    expect(CHAT_MANAGER_LINK_LABEL).toBe("Chat pengelola");
    const url = whatsappGeneralUrl("620000000000", "Kost Umik Susi");
    expect(url).not.toBeNull();
    expect(url).toMatch(/^https:\/\/wa\.me\/620000000000\?text=/);
    expect(decodeURIComponent(url ?? "")).not.toContain("/kamar/");
    expect(whatsappGeneralUrl(null, "Kost Umik Susi")).toBeNull();

    const widgetSource = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"),
    );
    const header = widgetSource.slice(
      widgetSource.indexOf('data-testid="chat-manager-link"') - 400,
      widgetSource.indexOf("{CHAT_MANAGER_LINK_LABEL}"),
    );
    expect(header).toContain("whatsappUrl !== null &&");
    expect(header).toContain("href={whatsappUrl}");
    expect(header).toContain('target="_blank"');
    expect(header).toContain('rel="noopener noreferrer"');
    expect(header).toContain("min-h-11");
    expect(header).not.toMatch(/onClick|sendBeacon|fetch\(/);
    expect(widgetSource).not.toMatch(/sendBeacon|whatsapp-click/);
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
