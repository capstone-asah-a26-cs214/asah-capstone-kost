import { describe, expect, it } from "vitest";
import type { ChatEventRecord } from "@/lib/business-indicators";
import { buildOwnerActionBrief, ownerActionPeriod, ownerActionText } from "@/lib/owner-action-brief";
import { parseSummaryMonth } from "@/lib/owner-summary";

const now = new Date("2026-12-13T17:00:00.000Z"); // 14 December WIB
const current = parseSummaryMonth(undefined, now);
const past = parseSummaryMonth({ bulan: "2026-11" }, now);

const start = "2026-11-15";
const end = past.referenceDay;
const empty = { officialDataFrom: start, chatEvents: [], visitDays: [], clickDays: [] };
const rooms = { available: 0, unconfirmed: 0 };
const codes = new Set(["A"]);
const report = { id: "a", reportedDay: start, location: "A", status: "reported", doneDay: null } as const;
const visit = { day: start, sources: { langsung: 2, poster: 3 }, pages: {}, rooms: {}, filters: {} };
const chat: ChatEventRecord = {
  day: end, replyType: "no_data", intent: null, isConfident: null, generatedBy: "static_faq",
  nearestTopic: "faq:hewan", fallbackReason: null, roomCodesCount: 0,
};

describe("evidence for owner actions (R2, R3.5)", () => {
  it.each([null, "invalid", "2026-12-01"])("withholds all suggestions for %s despite activity", (officialDataFrom) => {
    const input = { ...empty, officialDataFrom, maintenanceLogs: [report], chatEvents: [chat], visitDays: [visit] };
    expect(buildOwnerActionBrief(input, past, { available: 1, unconfirmed: 1 }, codes).actions).toEqual([]);
  });

  it("selects one action per group in order, without notes, codes or topics", () => {
    const input = {
      ...empty,
      maintenanceLogs: [{ ...report, note: "internal" }, report],
      chatEvents: [
        chat, { ...chat, replyType: "handoff", partial: true }, { ...chat, day: start, replyType: "answer", partial: true },
        { ...chat, replyType: "answer", partial: false }, { ...chat, day: "2026-11-14" }, { ...chat, day: "2026-12-01" },
      ],
      visitDays: [visit],
    };
    const snapshot = structuredClone(input);
    const build = () => buildOwnerActionBrief(input, past, { available: 4, unconfirmed: 2 }, codes);
    const brief = build();
    expect(brief).toEqual({
      state: "official", start, end, partial: true,
      actions: [{ kind: "maintenance", count: 1 }, { kind: "promotion", count: 4 }, { kind: "faq", count: 3 }],
    });
    expect(build()).toEqual(brief);
    expect(input).toEqual(snapshot);
    expect(brief.actions.map((action) => ownerActionText(action, false))).toEqual([
      "Periksa tindak lanjut 1 laporan yang belum tercatat selesai.",
      "Cek ulang ketersediaan 4 kamar yang saat itu kosong di Bagikan sebelum promosi.",
      "Tinjau informasi kamar dan FAQ. Ada 3 pertanyaan yang belum terjawab tuntas atau dialihkan.",
    ]);
    expect(ownerActionText(brief.actions[1], true)).toContain("Cek kesiapan 4 kamar tersedia di Bagikan");
  });

  it("does not subtract closures of earlier reports, double count IDs, or count simulated and unknown locations", () => {
    const done = { ...report, status: "done", doneDay: end } as const;
    const brief = buildOwnerActionBrief({
      ...empty,
      maintenanceLogs: [
        report, report, { ...done, id: "old", reportedDay: "2026-10-30" },
        { ...done, id: "closed" }, { ...done, id: "later", doneDay: "2026-12-01" },
        { ...done, id: "unknown", doneDay: null }, { ...done, id: "bad", doneDay: "2026-11-31" },
        { ...report, id: "shared", location: "shared", reportedDay: end, status: "in_progress" },
        { ...report, id: "sim", location: "SIM" }, { ...report, id: "missing", location: "X" },
        { ...report, id: "trial", reportedDay: "2026-11-14" },
      ],
    }, past, rooms, codes);
    expect(brief.actions).toEqual([{ kind: "maintenance", count: 3 }]);
  });

  it("uses fallbacks only for unconfirmed rooms and official visits with no attributed clicks", () => {
    const legacy = { day: end, bySource: {}, counts: { A: 7 } };
    const input = {
      ...empty,
      maintenanceLogs: [{ ...report, status: "done" as const, doneDay: end }],
      chatEvents: [{ ...chat, replyType: null, fallbackReason: "unavailable" }],
      visitDays: [visit, { ...visit, day: "2026-11-14" }, { ...visit, day: end }],
      clickDays: [legacy, { day: "2026-11-14", bySource: { bagikan: 3 } }],
    };
    const brief = buildOwnerActionBrief(input, past, { available: 0, unconfirmed: 2 }, codes);
    expect(brief.actions).toEqual([{ kind: "unconfirmed", count: 2 }, { kind: "visitsWithoutClicks", count: 10 }]);
    expect(ownerActionText(brief.actions[0], false)).toContain("2 kamar yang belum terkonfirmasi");
    expect(ownerActionText(brief.actions[1], false)).toContain("10 kunjungan dan 0 klik WhatsApp");
    const withClick = { ...input, clickDays: [{ day: end, bySource: { tautan: 1 } }] };
    expect(buildOwnerActionBrief(withClick, past, rooms, codes).actions).toEqual([]);
  });

  it("skips unsupported actions and events after today's reference day", () => {
    const day = "2026-12-15";
    expect(buildOwnerActionBrief({
      ...empty, visitDays: [{ ...visit, day }], chatEvents: [{ ...chat, day }],
      maintenanceLogs: [{ ...report, reportedDay: day }],
    }, current, rooms, codes)).toEqual({
      state: "official", start: "2026-12-01", end: "2026-12-14", partial: false, actions: [],
    });
  });
});

describe("official days for owner actions (R1.1–R1.4)", () => {
  it.each([null, "", "2026-02-29", "2026-11-31", "01-12-2026", "2026-12-10T00:00:00Z"])(
    "does not infer a trial period from a missing or invalid start %s", (date) => {
      expect(ownerActionPeriod(current, date)).toEqual({ state: "unset" });
    },
  );

  it("withholds actions for a full trial month and a start later in the current month", () => {
    expect(ownerActionPeriod(past, "2026-12-01")).toEqual({ state: "trial" });
    expect(ownerActionPeriod(current, "2026-12-15")).toEqual({ state: "trial" });
  });

  it("uses the current WIB day and includes an official start exactly on that date", () => {
    const before = parseSummaryMonth(undefined, new Date(now.getTime() - 1));
    expect(ownerActionPeriod(before, "2026-12-14")).toEqual({ state: "trial" });
    expect(ownerActionPeriod(current, "2026-12-14")).toEqual({
      state: "official", start: "2026-12-14", end: "2026-12-14", partial: true,
    });
    expect(ownerActionPeriod(current, "2026-12-01")).toEqual({
      state: "official", start: "2026-12-01", end: "2026-12-14", partial: false,
    });
  });

  it("restricts a mixed past month and includes its last day", () => {
    expect(ownerActionPeriod(past, "2026-11-15")).toEqual({
      state: "official", start: "2026-11-15", end: "2026-11-30", partial: true,
    });
    const leap = parseSummaryMonth({ bulan: "2024-02" }, now);
    expect(ownerActionPeriod(leap, "2023-12-31")).toEqual({
      state: "official", start: "2024-02-01", end: "2024-02-29", partial: false,
    });
  });

  it.each(["2026-13", "2027-01", "bad"])("follows the summary month fallback for %s", (bulan) => {
    const month = parseSummaryMonth({ bulan }, now);
    expect(month.invalidRequested).toBe(true);
    expect(ownerActionPeriod(month, "2026-11-01")).toEqual(ownerActionPeriod(current, "2026-11-01"));
  });
});
