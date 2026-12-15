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
  CHAT_LIMIT_CODES,
  CHAT_LIMIT_TITLE,
  CHAT_WIDGET_TITLE,
  chatErrorKind,
  chatMapsUrl,
  chatReplyBadge,
  chatReplyBadgeTone,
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
    // Owner's request of 11 December 2026 (WCAG 2.5.3): the name holds the
    // visible "Tanya chatbot" (was "Buka chatbot").
    expect(CHAT_LAUNCHER_ARIA_LABEL).toBe("Tanya chatbot");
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

  // public-figma-v4 Task 14 (R14.6, owner 11 December 2026): `hideLauncher`
  // drops the launcher at every width, with no breakpoint class, and the
  // room page passes it.
  it("drops the launcher at every width with hideLauncher, and the room page passes it (R14.6)", () => {
    expect(source).toMatch(/hideLauncher\?: boolean/);
    expect(source).not.toMatch(/hideLauncherBelow/);
    expect(source).toMatch(/const launcherHidden = hideLauncher;/);
    expect(source).toMatch(/\{!launcherHidden && \(/);
    const room = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "room-detail-view.tsx"), "utf8"));
    expect(room).toMatch(/<ChatWidget [^>]*\bhideLauncher \/>/);
  });

  // public-figma-v4 Task 12 (R15.1, R15.13; design.md 6.6 [asumsi Task 12])
  // replaced the four navy-sign tests of public-redesign R9.1–R9.5 below with
  // their v4 equivalents; "no accent" stays as it was.
  it("gives the closed launcher the outlined look and the open one a navy fill, 56 px round (R15.13; was R9.1)", () => {
    const launcher = classesOf('data-testid="chat-widget-toggle"');
    for (const name of ["h-14", "w-14", "rounded-full", "border-[1.5px]", "shadow-card"]) {
      expect(has(launcher, name), name).toBe(true);
    }
    expect(source).toContain('"border-navy bg-navy text-surface hover:bg-ink"');
    // The strong blue under the pointer: panel-figma-v4 K20, T13-4.
    expect(source).toContain('"border-primary bg-surface text-primary hover:bg-primary-soft hover:text-primary-strong lg:w-auto lg:px-5"');
    // The absence of the old navy board classes is checked for every public
    // file in design-tokens.test.ts (public-figma-v4 Task 21).
  });

  it("makes the header blue with a white title, a white underlined link, and a 44 px close button (R15.1, R15.5; was R9.2)", () => {
    const header = classesOf('data-testid="chat-widget-header"');
    for (const name of ["on-primary", "bg-primary"]) expect(has(header, name), name).toBe(true);
    expect(has(classesOf("id={titleId}"), "text-surface")).toBe(true);
    const link = classesOf('data-testid="chat-manager-link"');
    for (const name of ["text-surface", "underline", "min-h-11"]) expect(has(link, name), name).toBe(true);
    const close = classesOf('data-testid="chat-widget-close"');
    for (const name of ["text-surface", "h-11", "w-11", "rounded-full"]) expect(has(close, name), name).toBe(true);
  });

  it("uses blue user bubbles, white chatbot bubbles, wrapping text, outlined 6 px pills, and a 48 px round send button (R15.1, R15.4, R15.9; was R9.3, R9.4)", () => {
    expect(has(classesOf('data-testid="chat-message-user"'), "justify-end")).toBe(true);
    expect(source).toContain('const BUBBLE_TEXT = "text-sm break-words [overflow-wrap:anywhere]"');
    expect(source).toMatch(/rounded-2xl rounded-br-sm bg-primary px-3\.5 py-2\.5 text-surface \$\{BUBBLE_TEXT\}/);
    // The greeting and every chatbot bubble wrap too.
    expect(source.match(/border border-card-line bg-surface [^`"]*\$\{BUBBLE_TEXT\}/g)?.length).toBeGreaterThanOrEqual(2);
    const pill = classesOf('data-testid="chat-suggestion"');
    for (const name of ["rounded-md", "border", "border-control-line", "min-h-11", "text-primary-strong"]) {
      expect(has(pill, name), name).toBe(true);
    }
    expect(has(pill, "rounded-full")).toBe(false);
    const send = classesOf('data-testid="chat-submit"');
    for (const name of ["h-12", "w-12", "rounded-full"]) expect(has(send, name), name).toBe(true);
    expect(source).toContain('"bg-primary text-surface hover:bg-primary-strong"');
    expect(source).toContain('"border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong"');
  });

  it("disables the send button only while sending, so an empty message still shows its note (R15.9, Q9)", () => {
    const tag = source.slice(source.indexOf('type="submit"') - 20, source.indexOf('data-testid="chat-submit"'));
    expect(tag).toContain("disabled={isSending}");
    expect(tag).not.toMatch(/disabled=\{[^}]*draft/);
  });

  it("writes the WhatsApp option as a strong blue underlined link and the prominent one as the outlined medium button (R15.1; was R9.5)", () => {
    const option = classesOf('data-variant="option"');
    for (const name of ["text-primary-strong", "underline", "min-h-11"]) expect(has(option, name), name).toBe(true);
    expect(has(option, "border")).toBe(false);
    expect(source).toMatch(/data-variant="prominent"\s+className=\{`\$\{publicButtonClass\(\{ variant: "outline", size: "md" \}\)\} w-full`\}/);
  });

  it("gives every badge its colour pair and the 28 px avatar to every chatbot bubble (R15.1, R15.7)", () => {
    expect(chatReplyBadgeTone("handoff")).toBe("bg-unconfirmed-bg text-unconfirmed-ink");
    expect(chatReplyBadgeTone("no_data")).toBe("bg-occupied-soft-bg text-occupied-soft-ink");
    expect(chatReplyBadgeTone("out_of_scope")).toBe("bg-occupied-soft-bg text-occupied-soft-ink");
    expect(chatReplyBadgeTone("clarify")).toBe("bg-primary-soft text-primary-strong");
    expect(chatReplyBadgeTone("fallback")).toBe("bg-primary-soft text-primary-strong");
    for (const type of ["greeting", "thanks", "smalltalk", "answer", "location"] as const) {
      expect(chatReplyBadgeTone(type)).toBeNull();
      expect(chatReplyBadge(type)).toBeNull();
    }
    expect(source).toMatch(/function BotAvatar\(\)[\s\S]*?aria-hidden="true"[\s\S]*?h-7 w-7/);
    // Greeting, every chatbot reply, and the loading bubble.
    expect(source.match(/<BotAvatar \/>/g)).toHaveLength(3);
  });

  it("moves the loading dots only inside prefers-reduced-motion: no-preference (R15.12, Q11)", () => {
    expect(source.match(/className="chat-dot /g)).toHaveLength(3);
    const css = readFileSync(path.join(webRoot, "app", "globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const block = css.match(/@media \(prefers-reduced-motion: no-preference\)\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(block).toContain("@keyframes chat-dot");
    expect(block).toMatch(/\.chat-dot\s*\{\s*animation: chat-dot/);
    expect(css.replace(block, "")).not.toContain("chat-dot");
  });

  it("has no accent fill, accent text, or accent edge anywhere (R9.4, R2.2)", () => {
    expect(source).not.toMatch(/(^|[\s:"`])(bg|text|border|ring)-accent/);
  });

  it("uses BotIcon for chatbot controls and keeps MessageIcon for WhatsApp links (15 December 2026)", () => {
    expect(source).toMatch(/function BotAvatar\(\)[\s\S]*?<BotIcon /);
    expect(source).toMatch(/data-testid="chat-widget-toggle"[\s\S]*?<BotIcon /);
    expect(source).toMatch(/data-testid="chat-widget-header"[\s\S]*?<BotIcon /);
    expect(source).toMatch(/data-testid="chat-whatsapp-link"[\s\S]*?<MessageIcon /);
    const openBtn = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "open-chat-button.tsx"), "utf8"),
    );
    expect(openBtn).toContain("<BotIcon");
    expect(openBtn).not.toContain("MessageIcon");
    const header = stripComments(
      readFileSync(path.join(webRoot, "components", "catalog", "catalog-header.tsx"), "utf8"),
    );
    expect(header).toMatch(/testId="header-chatbot-button"[\s\S]*?showIcon|showIcon[\s\S]*?testId="header-chatbot-button"/);
    expect(header).toMatch(/data-testid="header-whatsapp-link"[\s\S]*?<MessageIcon /);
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
// public-figma-v4 Task 13 (R15.6, R15.10, R15.11; design.md 6.6 [asumsi
// Task 13]): the limit notice is picked from the 429 code of the contract,
// and the related rooms are one card per code.
describe("limit notice and related room cards (public-figma-v4 Task 13)", () => {
  const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "chat-widget.tsx"), "utf8"));

  it("picks the limit notice only for a 429 with RATE_LIMITED or CHAT_DAILY_LIMIT_REACHED (R15.10)", () => {
    expect(CHAT_LIMIT_CODES).toEqual(["RATE_LIMITED", "CHAT_DAILY_LIMIT_REACHED"]);
    expect(CHAT_LIMIT_TITLE).toBe("Batas chat hari ini tercapai");
    expect(chatErrorKind(429, "RATE_LIMITED")).toBe("limit");
    expect(chatErrorKind(429, "CHAT_DAILY_LIMIT_REACHED")).toBe("limit");
    // A 429 without a known code, another status, or no response at all keeps the error box.
    expect(chatErrorKind(429, undefined)).toBe("error");
    expect(chatErrorKind(429, "SOMETHING_ELSE")).toBe("error");
    expect(chatErrorKind(503, "RATE_LIMITED")).toBe("error");
    expect(chatErrorKind(400, "VALIDATION_ERROR")).toBe("error");
    expect(chatErrorKind(null, undefined)).toBe("error");
  });

  it("renders the notice as an alert with the server's message and the general WhatsApp action, and never disables the input for a limit (R15.10, R15.11)", () => {
    const notice = source.slice(source.indexOf('data-testid="chat-limit-notice"') - 40, source.indexOf('requestError?.kind === "error"'));
    expect(notice).toContain('role="alert"');
    expect(notice).toContain("<ClockIcon");
    expect(notice).toContain("{CHAT_LIMIT_TITLE}");
    expect(notice).toContain("{requestError.message}");
    expect(notice).toContain("{renderWhatsappAction()}");
    // The input and the send button are disabled only while sending.
    expect(source.match(/disabled=\{[^}]*\}/g)?.filter((attr) => attr !== "disabled={isSending}" && attr !== "disabled={disabled}")).toEqual([]);
    // The plain error box stays for every other failure.
    expect(source).toMatch(/requestError\?\.kind === "error" && \(\s*<div\s+role="alert"\s+data-testid="chat-error"/);
  });

  it("links each related room as one card to /kamar/{code}, without price, size, or type (R15.6, Q2 A)", () => {
    const card = source.slice(source.indexOf('data-testid="chat-room-links"'), source.indexOf("{turn.mapsUrl &&"));
    expect(card).toContain("href={`/kamar/${encodeURIComponent(code)}`}");
    expect(card).toContain('data-testid="chat-room-card"');
    expect(card).toContain("<ImageIcon");
    // public-figma-v4 Task 21: the code is marked translate="no".
    expect(card).toContain('Kamar <span translate="no">{code}</span>');
    expect(card).toContain("{CHAT_ROOM_CARD_ACTION}");
    expect(card).not.toMatch(/monthlyPrice|formatRupiah|roomType|Size/);
  });
});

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
