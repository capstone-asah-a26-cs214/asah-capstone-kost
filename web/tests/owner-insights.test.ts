import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatAnswersView } from "@/components/chat-answers/chat-answers-view";
import { IndicatorsView } from "@/components/indicators/indicators-view";
import {
  OWNER_SUMMARY_NO_CHAT_TEXT,
  OWNER_SUMMARY_NO_ROOMS_TEXT,
  OWNER_SUMMARY_NO_TRAFFIC_TEXT,
  OWNER_SUMMARY_PRINT_LABEL,
  OwnerSummaryView,
} from "@/components/owner-summary/owner-summary-view";
import {
  computeOccupancyIndicators,
  DEFAULT_INDICATOR_FILTER,
  INDICATOR_UNANSWERED_EMPTY_MESSAGE,
  INDICATOR_UNANSWERED_NOTE,
  summarizeTrafficWindow,
  summarizeUnansweredTopics,
  type ChatEventRecord,
  type IndicatorRoom,
  type IndicatorStatusEvent,
} from "@/lib/business-indicators";
import { ADDRESS_MASK, MAX_CHAT_ANSWER_LENGTH, PRIVATE_MASK, redactChatAnswer } from "@/lib/chat-answer-redact";
import { SIDE_MENU_ITEMS } from "@/lib/panel-nav";
import {
  answerPathLabel,
  CHAT_ANSWERS_EMPTY_MESSAGE,
  CHAT_ANSWERS_ROUTE,
  NEAREST_TOPICS,
  nearestTopicLabel,
  normalizeNearestTopic,
  replyTypeLabel,
} from "@/lib/chat-topics";
import {
  computeOwnerSummary,
  OWNER_SUMMARY_INVALID_MONTH_MESSAGE,
  OWNER_SUMMARY_ROUTE,
  parseSummaryMonth,
  summaryMonthHref,
  trialFlagForDay,
  trialNote,
  trialStatusForMonth,
  type OwnerSummaryInput,
} from "@/lib/owner-summary";
import {
  formValuesFromKostProfile,
  kostProfileInputFromForm,
  kostProfileSchema,
  OFFICIAL_DATA_FROM_FUTURE_MESSAGE,
  OFFICIAL_DATA_FROM_INVALID_MESSAGE,
} from "@/lib/schemas/kost-profile";
import { chatAnswerSourceIds, CHAT_ANSWER_RETENTION_DAYS, type ChatAnswerRecord } from "@/lib/server/chat-answers";
import { webRoot } from "./helpers/repo-files";

// Spec owner-insights (keputusan pemilik repo 8 Desember 2026, contract
// 0.22): pure logic and views of the monthly summary, unanswered topics, and
// chatbot answer history. Every address, number, and link here is fake.

const NOW = new Date("2026-12-08T05:00:00.000Z"); // 8 Dec 2026, 12:00 WIB

function room(overrides: Partial<IndicatorRoom> = {}): IndicatorRoom {
  return {
    code: "A-01",
    roomType: "Standar",
    houseLocation: "front",
    hasAc: true,
    status: "available",
    statusUpdatedAt: "2026-10-01T03:00:00.000Z",
    verificationStatus: "verified",
    isActive: true,
    dataSource: "manager",
    statusSource: "manager",
    ...overrides,
  };
}

function statusEvent(roomCode: string, from: string, to: string, at: string, id: string, isSimulated = false): IndicatorStatusEvent {
  return { id, roomCode, kind: "status", from, to, at, isSimulated };
}

function chatEvent(overrides: Partial<ChatEventRecord> = {}): ChatEventRecord {
  return {
    day: "2026-11-10",
    intent: null,
    isConfident: null,
    generatedBy: "generative",
    fallbackReason: null,
    roomCodesCount: 0,
    replyType: "answer",
    partial: false,
    nearestTopic: null,
    ...overrides,
  };
}

describe("redactChatAnswer (R4.3)", () => {
  const ADDRESS = "Jl. Contoh Uji No. 9, Surabaya";

  it("masks the configured address regardless of case and spacing", () => {
    expect(redactChatAnswer("Alamatnya jl. contoh   UJI no. 9,\nSurabaya ya.", ADDRESS)).toBe(
      `Alamatnya ${ADDRESS_MASK} ya.`,
    );
  });

  it("masks phone and account numbers with or without separators", () => {
    for (const number of ["081234567890", "0812-3456-7890", "+62 812 3456 7890", "0812.3456.7890", "1234567890123"]) {
      expect(redactChatAnswer(`Hubungi ${number} sekarang.`, null)).toBe(`Hubungi ${PRIVATE_MASK} sekarang.`);
    }
  });

  it("keeps prices, room codes, dates, and short numbers", () => {
    const text = "Kamar A-01 Rp750.000 per bulan, tersedia 12 Januari 2027, ukuran 3 x 4 m.";
    expect(redactChatAnswer(text, ADDRESS)).toBe(text);
  });

  it("masks email addresses, map links, and wa.me links, and keeps other links", () => {
    const text =
      "Email pengelola@contoh.test, peta https://maps.example.test/abc dan https://goo.gl/maps/xyz, chat wa.me/6200000, info https://kost.example.test/kamar/A-01";
    expect(redactChatAnswer(text, null)).toBe(
      `Email ${PRIVATE_MASK}, peta ${PRIVATE_MASK} dan ${PRIVATE_MASK}, chat ${PRIVATE_MASK}, info https://kost.example.test/kamar/A-01`,
    );
    expect(redactChatAnswer("Buka maps.app.goo.gl/AbC12 atau g.page/contoh.", null)).toBe(
      `Buka ${PRIVATE_MASK} atau ${PRIVATE_MASK}.`,
    );
  });

  it("caps the length at 2000 characters with an ellipsis", () => {
    const long = "a".repeat(MAX_CHAT_ANSWER_LENGTH + 50);
    const result = redactChatAnswer(long, null);
    expect(Array.from(result)).toHaveLength(MAX_CHAT_ANSWER_LENGTH);
    expect(result.endsWith("…")).toBe(true);
    expect(redactChatAnswer("b".repeat(MAX_CHAT_ANSWER_LENGTH), null)).toBe("b".repeat(MAX_CHAT_ANSWER_LENGTH));
  });

  it("leaves text alone when the address is empty or missing", () => {
    expect(redactChatAnswer("Halo, ada yang bisa dibantu?", "")).toBe("Halo, ada yang bisa dibantu?");
    expect(redactChatAnswer("Halo", undefined)).toBe("Halo");
  });
});

describe("chatAnswerSourceIds (R4.4)", () => {
  const FAQ = [
    { id: "faqDocA", topic: "hewan", question: "q", answer: "a" },
    { id: "faqDocB", topic: "tamu", question: "q", answer: "a" },
  ] as unknown as Parameters<typeof chatAnswerSourceIds>[1];

  it("maps faq-NN to the FAQ document sent, keeps other ids, dedupes, and caps at 10", () => {
    expect(chatAnswerSourceIds(["faq-02", "A-01", "faq-01", "faq-02", "faq-09"], FAQ)).toEqual([
      "faq:faqDocB",
      "A-01",
      "faq:faqDocA",
    ]);
    const many = Array.from({ length: 15 }, (_, index) => `R-${index}`);
    expect(chatAnswerSourceIds(many, FAQ)).toHaveLength(10);
    expect(chatAnswerSourceIds(undefined, FAQ)).toEqual([]);
    expect(CHAT_ANSWER_RETENTION_DAYS).toBe(90);
  });
});

describe("nearest topics (R3.1, R3.4)", () => {
  it("accepts only the closed list and labels every value in Indonesian", () => {
    expect(NEAREST_TOPICS).toHaveLength(19);
    expect(normalizeNearestTopic("faq:hewan")).toBe("faq:hewan");
    expect(normalizeNearestTopic("faq:rahasia")).toBeNull();
    expect(normalizeNearestTopic(42)).toBeNull();
    for (const topic of NEAREST_TOPICS) expect(nearestTopicLabel(topic)).not.toMatch(/^faq:|_/);
    expect(nearestTopicLabel("faq:hewan")).toBe("FAQ: Hewan peliharaan");
    expect(nearestTopicLabel(null)).toBe("Tidak tercatat");
    expect(replyTypeLabel("no_data")).toBe("Belum ada info");
    expect(replyTypeLabel("aneh")).toBe("Tidak tercatat");
    expect(answerPathLabel("fallback")).toBe("Jawaban tetap (tanpa Gemini)");
  });

  it("counts only no_data, partial answers, and handoff per topic, old events as Tidak tercatat", () => {
    const rows = summarizeUnansweredTopics([
      chatEvent({ replyType: "no_data", nearestTopic: "faq:hewan" }),
      chatEvent({ replyType: "no_data", nearestTopic: "faq:hewan" }),
      chatEvent({ replyType: "answer", partial: true, nearestTopic: "faq:hewan" }),
      chatEvent({ replyType: "handoff", nearestTopic: null }),
      chatEvent({ replyType: "answer", partial: false, nearestTopic: "room" }),
      chatEvent({ replyType: "greeting", nearestTopic: null }),
      chatEvent({ replyType: "no_data", nearestTopic: "shared_facility" }),
    ]);
    expect(rows.map((row) => [row.topic, row.noData, row.partial, row.handoff])).toEqual([
      ["faq:hewan", 2, 1, 0],
      ["shared_facility", 1, 0, 0],
      [null, 0, 0, 1],
    ]);
    expect(rows[2].label).toBe("Tidak tercatat");
    expect(summarizeUnansweredTopics([])).toEqual([]);
  });
});

describe("parseSummaryMonth (R1.1, R1.2)", () => {
  it("defaults to the current WIB month", () => {
    const month = parseSummaryMonth(undefined, NOW);
    expect(month).toMatchObject({
      month: "2026-12",
      start: "2026-12-01",
      end: "2026-12-31",
      referenceDay: "2026-12-08",
      isCurrent: true,
      invalidRequested: false,
      previous: "2026-11",
      next: null,
    });
    expect(parseSummaryMonth({ bulan: "" }, NOW).invalidRequested).toBe(false);
  });

  it("accepts a past month with its last day as reference", () => {
    expect(parseSummaryMonth({ bulan: "2026-02" }, NOW)).toMatchObject({
      month: "2026-02",
      end: "2026-02-28",
      referenceDay: "2026-02-28",
      isCurrent: false,
      previous: "2026-01",
      next: "2026-03",
    });
    expect(parseSummaryMonth({ bulan: ["2025-12", "2026-01"] }, NOW).month).toBe("2025-12");
  });

  it("falls back to the current month for a future, malformed, or impossible month", () => {
    for (const bulan of ["2027-01", "2026-13", "2026-00", "12-2026", "2026-1", "x", "1999-12"]) {
      const month = parseSummaryMonth({ bulan }, NOW);
      expect(month.month, bulan).toBe("2026-12");
      expect(month.invalidRequested, bulan).toBe(true);
    }
    expect(OWNER_SUMMARY_INVALID_MONTH_MESSAGE).toMatch(/bulan ini/);
    expect(summaryMonthHref("2026-11")).toBe("/pengelola/ringkasan?bulan=2026-11");
  });

  it("uses the WIB month at the turn of a month", () => {
    // 30 Nov 2026 18:00 UTC is 1 Dec 2026 01:00 WIB.
    expect(parseSummaryMonth(undefined, new Date("2026-11-30T18:00:00.000Z")).month).toBe("2026-12");
  });
});

describe("trial period (R2.4 to R2.6)", () => {
  const NOVEMBER = { start: "2026-11-01", end: "2026-11-30" };

  it("classifies a month against the official data start date", () => {
    expect(trialStatusForMonth(NOVEMBER, null)).toBe("unset");
    expect(trialStatusForMonth(NOVEMBER, "2026-12-01")).toBe("trial");
    expect(trialStatusForMonth(NOVEMBER, "2026-11-15")).toBe("partial");
    expect(trialStatusForMonth(NOVEMBER, "2026-11-01")).toBe("official");
    expect(trialFlagForDay("2026-11-14", "2026-11-15")).toBe("ya");
    expect(trialFlagForDay("2026-11-15", "2026-11-15")).toBe("tidak");
    expect(trialFlagForDay("2026-11-15", null)).toBe("");
    expect(trialFlagForDay(null, "2026-11-15")).toBe("");
  });

  it("writes a plain note for each case", () => {
    expect(trialNote({ trial: "unset", officialDataFrom: null })).toMatch(/belum diisi/);
    expect(trialNote({ trial: "trial", officialDataFrom: "2026-12-01" })).toMatch(/^Masa uji coba/);
    expect(trialNote({ trial: "partial", officialDataFrom: "2026-11-15" })).toMatch(/15 November 2026/);
    expect(trialNote({ trial: "official", officialDataFrom: "2026-11-01" })).toBeNull();
  });
});

describe("officialDataFrom in the kost profile (R2.1 to R2.3)", () => {
  const BASE = {
    gender: "putra",
    electricityIncluded: "tidak_diketahui",
    sharedFacilities: [],
    nearestCampus: null,
    distNearestCampusKm: null,
  };

  it("is optional: absent and null both become null", () => {
    expect(kostProfileSchema.parse(BASE).officialDataFrom).toBeNull();
    expect(kostProfileSchema.parse({ ...BASE, officialDataFrom: null }).officialDataFrom).toBeNull();
    expect(kostProfileSchema.parse({ ...BASE, officialDataFrom: "2026-11-15" }).officialDataFrom).toBe("2026-11-15");
  });

  it("refuses an impossible date, another format, and a future date with a clear message", () => {
    for (const value of ["2026-02-30", "15-11-2026", "2026-11-15T00:00", ""]) {
      const result = kostProfileSchema.safeParse({ ...BASE, officialDataFrom: value });
      expect(result.success, value).toBe(false);
      expect(result.error?.issues[0].message, value).toBe(OFFICIAL_DATA_FROM_INVALID_MESSAGE);
    }
    const future = kostProfileSchema.safeParse({ ...BASE, officialDataFrom: "2999-01-01" });
    expect(future.success).toBe(false);
    expect(future.error?.issues[0].message).toBe(OFFICIAL_DATA_FROM_FUTURE_MESSAGE);
  });

  it("maps an empty form field to null and back", () => {
    const values = formValuesFromKostProfile(null);
    expect(values.officialDataFrom).toBe("");
    expect(kostProfileInputFromForm(values).officialDataFrom).toBeNull();
    expect(kostProfileInputFromForm({ ...values, officialDataFrom: "2026-11-15" }).officialDataFrom).toBe("2026-11-15");
  });
});

describe("computeOwnerSummary (R1.3 to R1.9)", () => {
  const NOVEMBER = parseSummaryMonth({ bulan: "2026-11" }, NOW);

  function input(overrides: Partial<OwnerSummaryInput> = {}): OwnerSummaryInput {
    return {
      rooms: [
        // Available since before November; occupied on 20 Nov, free again on 3 Dec.
        room({ code: "A-01", status: "available", statusUpdatedAt: "2026-12-03T03:00:00.000Z" }),
        // Available the whole time.
        room({ code: "A-02", status: "available", statusUpdatedAt: "2026-10-05T03:00:00.000Z" }),
        // Occupied the whole time.
        room({ code: "B-01", status: "occupied", statusUpdatedAt: "2026-10-01T03:00:00.000Z" }),
        // Unconfirmed.
        room({ code: "B-02", status: "unconfirmed", statusUpdatedAt: "2026-10-01T03:00:00.000Z" }),
        // Simulated, never counted.
        room({ code: "CONTOH-01", status: "occupied", dataSource: "simulated", statusSource: "simulated" }),
        // Draft, never counted.
        room({ code: "D-01", verificationStatus: "draft" }),
      ],
      events: [
        statusEvent("A-01", "available", "occupied", "2026-11-20T03:00:00.000Z", "e1"),
        statusEvent("A-01", "occupied", "available", "2026-12-03T03:00:00.000Z", "e2"),
        statusEvent("A-02", "unconfirmed", "available", "2026-10-05T03:00:00.000Z", "e3"),
        statusEvent("CONTOH-01", "available", "occupied", "2026-11-10T03:00:00.000Z", "e4", true),
      ],
      visitDays: [
        { day: "2026-11-02", sources: { poster: 4, langsung: 1 }, pages: {}, rooms: {}, filters: {} },
        { day: "2026-12-02", sources: { poster: 100 }, pages: {}, rooms: {}, filters: {} },
      ],
      clickDays: [
        { day: "2026-11-03", bySource: { poster: 2 } },
        { day: "2026-10-31", bySource: { poster: 50 } },
      ],
      chatEvents: [
        chatEvent({ day: "2026-11-10", replyType: "answer" }),
        chatEvent({ day: "2026-11-11", replyType: "answer" }),
        chatEvent({ day: "2026-11-12", replyType: "no_data" }),
        chatEvent({ day: "2026-11-12", replyType: null }),
        chatEvent({ day: "2026-12-01", replyType: "handoff" }),
      ],
      officialDataFrom: "2026-11-15",
      ...overrides,
    };
  }

  it("counts real verified rooms at the end of the month and the moves in it", () => {
    const summary = computeOwnerSummary(input(), NOVEMBER);
    expect(summary.rooms).toEqual({ counted: 4, occupied: 2, available: 1, unconfirmed: 1 });
    expect(summary.movements).toEqual({ moveIns: 1, moveOuts: 0 });
    expect(summary.longestVacant).toEqual([{ code: "A-02", since: "2026-10-05", days: 56 }]);
    expect(summary.trial).toBe("partial");
  });

  it("uses the historical snapshot and only official events for actions, leaving monthly totals intact", () => {
    const partial = computeOwnerSummary(input(), NOVEMBER);
    expect(partial.actionBrief).toEqual({
      state: "official", start: "2026-11-15", end: "2026-11-30", partial: true,
      actions: [{ kind: "unconfirmed", count: 1 }, { kind: "promotion", count: 1 }],
    });
    const official = computeOwnerSummary(input({ officialDataFrom: "2026-11-01" }), NOVEMBER);
    expect(official.actionBrief.actions).toEqual([...partial.actionBrief.actions, { kind: "faq", count: 1 }]);
    for (const officialDataFrom of [null, "2026-12-01", "2026-11-01"]) {
      const summary = computeOwnerSummary(input({ officialDataFrom }), NOVEMBER);
      if (officialDataFrom !== "2026-11-01") expect(summary.actionBrief.actions).toEqual([]);
      for (const key of ["rooms", "movements", "longestVacant", "traffic", "chat", "maintenance"] as const) {
        expect(summary[key]).toEqual(partial[key]);
      }
    }
  });

  it("excludes simulated status changes and rooms from the action counts", () => {
    const summary = computeOwnerSummary(input({
      rooms: [room(), room({ code: "SIM", statusSource: "simulated" }), room({ code: "EX", dataSource: "simulated" })],
      events: [statusEvent("A-01", "available", "occupied", "2026-11-28T15:00:00.000Z", "s", true)],
    }), NOVEMBER);
    expect(summary.actionBrief.actions).toEqual([{ kind: "promotion", count: 1 }]);
  });

  it("uses today for the current month", () => {
    const december = parseSummaryMonth(undefined, NOW);
    const summary = computeOwnerSummary(input(), december);
    expect(summary.rooms).toEqual({ counted: 4, occupied: 1, available: 2, unconfirmed: 1 });
    expect(summary.movements).toEqual({ moveIns: 0, moveOuts: 1 });
    expect(summary.longestVacant.map((row) => [row.code, row.days])).toEqual([
      ["A-02", 64],
      ["A-01", 5],
    ]);
    expect(summary.trial).toBe("official");
    expect(summary.actionBrief).toEqual({
      state: "official", start: "2026-12-01", end: "2026-12-08", partial: false,
      actions: [{ kind: "unconfirmed", count: 1 }, { kind: "promotion", count: 2 }, { kind: "faq", count: 1 }],
    });
  });

  it("keeps visits, clicks, and chatbot questions inside the month", () => {
    const summary = computeOwnerSummary(input(), NOVEMBER);
    expect(summary.traffic.totalVisits).toBe(5);
    expect(summary.traffic.totalClicks).toBe(2);
    expect(summary.traffic.rows.find((row) => row.source === "poster")).toMatchObject({ visits: 4, clicks: 2 });
    expect(summary.chat.total).toBe(4);
    expect(summary.chat.rows.map((row) => [row.replyType, row.count])).toEqual([
      ["answer", 2],
      ["no_data", 1],
      [null, 1],
    ]);
  });

  // room-management R12.9 (owner, 8 December 2026): the history of a deleted
  // room stays in Firestore, but the summary never names it as an empty room
  // or counts its moves.
  it("ignores the events of a room whose document was deleted", () => {
    const deleted = [
      statusEvent("UJI-01", "unconfirmed", "available", "2026-10-02T03:00:00.000Z", "d1"),
      statusEvent("UJI-01", "available", "occupied", "2026-11-05T03:00:00.000Z", "d2"),
      statusEvent("UJI-01", "occupied", "available", "2026-11-25T03:00:00.000Z", "d3"),
    ];
    for (const month of [NOVEMBER, parseSummaryMonth(undefined, NOW)]) {
      const before = computeOwnerSummary(input(), month);
      const after = computeOwnerSummary(input({ events: [...input().events, ...deleted] }), month);
      expect(after).toEqual(before);
      expect(after.longestVacant.map((row) => row.code)).not.toContain("UJI-01");
    }
  });

  it("agrees with the indicator page on the rooms it counts", () => {
    const occupancy = computeOccupancyIndicators(input().rooms, input().events, DEFAULT_INDICATOR_FILTER, NOW);
    const summary = computeOwnerSummary(input(), parseSummaryMonth(undefined, NOW));
    expect(occupancy.vacantRooms.map((row) => row.code).sort()).toEqual(["A-01", "A-02"]);
    expect(summary.rooms.available).toBe(occupancy.vacantRooms.length);
    const traffic = summarizeTrafficWindow([], [], { start: "2026-11-01", end: "2026-11-30", days: 30 });
    expect(traffic.totalVisits).toBe(0);
  });

  it("is empty without rooms or records", () => {
    const summary = computeOwnerSummary(
      { rooms: [], events: [], visitDays: [], clickDays: [], chatEvents: [], officialDataFrom: null },
      NOVEMBER,
    );
    expect(summary.rooms.counted).toBe(0);
    expect(summary.longestVacant).toEqual([]);
    expect(summary.chat).toEqual({ total: 0, rows: [] });
    expect(summary.trial).toBe("unset");
  });
});

describe("OwnerSummaryView (R1.6, R1.9 to R1.11)", () => {
  const NOVEMBER = parseSummaryMonth({ bulan: "2026-11" }, NOW);

  it("shows big numbers in plain words, no money, and hides navigation in print", () => {
    const summary = computeOwnerSummary(
      {
        rooms: [room({ code: "A-02" }), room({ code: "B-01", status: "occupied" })],
        events: [],
        visitDays: [{ day: "2026-11-02", sources: { poster: 3 }, pages: {}, rooms: {}, filters: {} }],
        clickDays: [],
        chatEvents: [chatEvent({ replyType: "no_data" })],
        officialDataFrom: "2026-12-01",
      },
      NOVEMBER,
    );
    const html = renderToStaticMarkup(createElement(OwnerSummaryView, { summary }));
    expect(html).toContain("November 2026");
    expect(html).toContain("kamar terisi");
    expect(html).toContain("Belum ada info");
    expect(html).toContain('data-trial="trial"');
    expect(html).toContain(OWNER_SUMMARY_PRINT_LABEL.replace("/", "/"));
    expect(html).toContain('href="/pengelola/ringkasan?bulan=2026-10"');
    expect(html).toContain('href="/pengelola/ringkasan?bulan=2026-12"');
    expect(html).toMatch(/data-testid="owner-summary-nav" class="[^"]*print:hidden/);
    expect(html).not.toMatch(/Rp|rupiah|harga|bayar|pembayaran|tagihan/i);
  });

  it("shows the empty states and the invalid month note", () => {
    const month = parseSummaryMonth({ bulan: "2099-01" }, NOW);
    const summary = computeOwnerSummary(
      { rooms: [], events: [], visitDays: [], clickDays: [], chatEvents: [], officialDataFrom: null },
      month,
    );
    const html = renderToStaticMarkup(createElement(OwnerSummaryView, { summary }));
    expect(html).toContain(OWNER_SUMMARY_NO_ROOMS_TEXT);
    expect(html).toContain(OWNER_SUMMARY_NO_TRAFFIC_TEXT);
    expect(html).toContain(OWNER_SUMMARY_NO_CHAT_TEXT);
    expect(html).toContain(OWNER_SUMMARY_INVALID_MONTH_MESSAGE);
    expect(html).toContain('data-trial="unset"');
    expect(html).not.toContain("Bulan berikutnya");
  });
});

describe("ChatAnswersView (R4.7, R4.8, R4.12)", () => {
  it("shows answers as escaped plain text with labels and sources", () => {
    const answers: ChatAnswerRecord[] = [
      {
        id: "x1",
        text: "<script>alert(1)</script> Boleh, [alamat].",
        replyType: "answer",
        answerPath: "retrieval",
        sourceIds: ["faq:faqDocA", "A-01"],
        day: "2026-12-08",
        createdAt: "2026-12-08T05:00:00.000Z",
      },
    ];
    const html = renderToStaticMarkup(createElement(ChatAnswersView, { answers }));
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Dijawab");
    expect(html).toContain("Dari data dan FAQ (Gemini)");
    // Each source is its own element (panel-figma-v4 R16.6); the text is the same.
    expect(html.replace(/<[^>]+>/g, "")).toContain("Sumber: faq:faqDocA, A-01");
    expect(html).toContain("8 Desember 2026");
  });

  it("shows the empty state", () => {
    expect(renderToStaticMarkup(createElement(ChatAnswersView, { answers: [] }))).toContain(CHAT_ANSWERS_EMPTY_MESSAGE);
  });
});

describe("IndicatorsView unanswered topics table (R3.5 to R3.7)", () => {
  const occupancy = computeOccupancyIndicators([], [], DEFAULT_INDICATOR_FILTER, NOW);
  const traffic = summarizeTrafficWindow([], [], { start: "2026-11-09", end: "2026-12-08", days: 30 });

  it("shows the rows and the note, and the empty state without rows", () => {
    const rows = summarizeUnansweredTopics([chatEvent({ replyType: "no_data", nearestTopic: "faq:hewan" })]);
    const html = renderToStaticMarkup(
      createElement(IndicatorsView, { filter: DEFAULT_INDICATOR_FILTER, occupancy, traffic, unanswered: rows }),
    );
    expect(html).toContain('data-topic="faq:hewan"');
    expect(html).toContain("FAQ: Hewan peliharaan");
    expect(html).toContain(INDICATOR_UNANSWERED_NOTE);

    const empty = renderToStaticMarkup(
      createElement(IndicatorsView, { filter: DEFAULT_INDICATOR_FILTER, occupancy, traffic }),
    );
    expect(empty).toContain(INDICATOR_UNANSWERED_EMPTY_MESSAGE);
  });
});

describe("source guards (R1.12, R3.3, R4.5, R4.6)", () => {
  const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

  it("never stores the visitor's question, visitor id, or IP with an answer", () => {
    const source = read("lib/server/chat-answers.ts");
    const doc = source.slice(source.indexOf("const doc = {"), source.indexOf("};", source.indexOf("const doc = {")));
    expect(doc).not.toMatch(/message|history|visitor|cookie|ip|userAgent|question/i);
    expect(doc).toMatch(/expiresAt/);
  });

  it("records the answer after the event and never in the refused paths", () => {
    const route = read("app/api/chat/route.ts");
    expect(route.indexOf("recordChatAnswerSafe(")).toBeGreaterThan(route.indexOf("recordChatEventSafe({"));
    expect(route.match(/recordChatAnswerSafe\(/g)).toHaveLength(1);
  });

  it("keeps scripts/inspect-chat-log.ts read only and refusing key files", () => {
    const source = read("scripts/inspect-chat-log.ts").replace(/^\s*\/\/.*$/gm, "");
    expect(source).toContain("keyFileRefusal(process.env)");
    expect(source).toMatch(/startsWith\("demo-"\)/);
    expect(source).not.toMatch(/\.(set|update|delete|add|create|batch|bulkWriter|runTransaction|recursiveDelete)\(/);
    expect(read("package.json")).toContain('"inspect-chat-log": "node --env-file-if-exists=.env.local');
  });

  // panel-figma-v4 R5.6 (K10): the panel header and the dashboard links are
  // gone; the navigation list of lib/panel-nav.ts, which the tabs, the side
  // menu, and /pengelola/lainnya render, marks both pages as not prefetched,
  // and the navigation passes that on (tests/panel-nav.test.ts).
  it("does not prefetch the new panel pages", () => {
    for (const route of [OWNER_SUMMARY_ROUTE, CHAT_ANSWERS_ROUTE]) {
      const item = SIDE_MENU_ITEMS.find((entry) => entry.href === route);
      expect(item, route).toBeDefined();
      expect(item?.prefetch, route).toBe(false);
    }
    for (const file of ["components/panel/panel-nav.tsx", "app/pengelola/(panel)/lainnya/page.tsx"]) {
      expect(read(file), file).toMatch(/prefetch=\{item\.prefetch\}/);
    }
  });
});
