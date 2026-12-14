import { describe, expect, it } from "vitest";
import { addWibDaysTo, type VisitDayRecord } from "@/lib/business-indicators";
import { channelPeriods, compareChannels, firstComparisonDay, type ReadyChannelPeriods } from "@/lib/promotion-channel-insights";

const now = new Date("2027-02-28T17:00:00.000Z"); // 1 March WIB

describe("profile preview (official-data-start R1)", () => {
  it.each([null, "", "2027-02-29", "2027-03-02", "invalid"])("withholds a date for %s", (start) => {
    expect(firstComparisonDay(start, "2027-03-01")).toBeNull();
  });

  it("agrees with the first complete period across year and leap boundaries", () => {
    expect(firstComparisonDay("2026-12-01", "2026-12-01")).toBe("2027-01-26");
    expect(firstComparisonDay("2024-02-01", "2024-02-29")).toBe("2024-03-28");
    expect(firstComparisonDay("2027-01-04", "2027-03-01")).toBe("2027-03-01");
    expect(channelPeriods(now, "2027-01-04").state).toBe("ready");
  });
});

const ready: ReadyChannelPeriods = {
  state: "ready",
  previous: { start: "2027-01-04", end: "2027-01-31", days: 28 },
  recent: { start: "2027-02-01", end: "2027-02-28", days: 28 },
};

function visit(day: string, sources: VisitDayRecord["sources"]): VisitDayRecord {
  return { day, sources, rooms: { A: 123 }, pages: { katalog: 200 }, filters: { rumah: 100 } };
}

describe("compareChannels (R1.4, R2)", () => {
  it("counts each date once, only by source, with signed deltas and an uncapped ratio", () => {
    const visits = [
      visit("2027-01-03", { poster: 99 }),
      visit(ready.previous.start, { poster: 5, bagikan: 2, langsung: 1, tautan: 2 }),
      visit(ready.previous.end, { poster: 2 }),
      visit(ready.previous.end, { poster: 2 }),
      visit(ready.recent.start, { poster: 2, bagikan: 1, langsung: 1, tautan: 3 }),
      visit("2027-03-01", { poster: 99 }),
    ];
    const clicks = [
      { day: ready.previous.start, bySource: { poster: 1, tautan: 1, bagikan: 5 } },
      { day: ready.recent.start, bySource: { poster: 3, tautan: 2 } },
      { day: ready.recent.end, bySource: { poster: 2, langsung: 1 } },
      { day: ready.recent.end, bySource: { poster: 2, langsung: 1 } },
      { day: "2027-03-01", bySource: { poster: 99 } },
    ];
    const snapshot = structuredClone({ visits, clicks });
    const { rows } = compareChannels(ready, visits, clicks);
    expect(rows.map((row) => row.source)).toEqual(["poster", "bagikan", "tautan", "langsung"]);
    expect(rows[0]).toMatchObject({
      previous: { visits: 7, whatsappClicks: 1, clicksPerVisit: 1 / 7, recordedDays: 2 },
      recent: { visits: 2, whatsappClicks: 5, clicksPerVisit: 2.5, recordedDays: 2 },
      visitDelta: -5, clickDelta: 4, suggestion: null,
    });
    expect(rows[1]).toMatchObject({ visitDelta: -1, clickDelta: -5, suggestion: "reviewListing" });
    expect(rows[2]).toMatchObject({ visitDelta: 1, clickDelta: 1, suggestion: "shareLink" });
    expect(rows[3]).toMatchObject({ visitDelta: 0, clickDelta: 1, suggestion: null });
    expect({ visits, clicks }).toEqual(snapshot);
  });

  it("keeps clicks with a zero denominator and holds comparisons without visits in both periods", () => {
    const { rows } = compareChannels(ready, [
      visit(ready.previous.start, { poster: 1, tautan: 1 }),
      visit(ready.recent.start, { bagikan: 2, tautan: 1 }),
    ], [
      { day: ready.recent.end, bySource: { poster: 8, langsung: 1, tautan: 1 } },
    ]);
    expect(rows[0].recent).toEqual({ visits: 0, whatsappClicks: 8, clicksPerVisit: null, recordedDays: 1 });
    expect(rows[0].suggestion).toBe("checkPoster");
    expect(rows.slice(1).map((row) => row.suggestion)).toEqual([null, null, null]);
    expect(rows[3].recent.whatsappClicks).toBe(1);
    expect(rows[3].recent.clicksPerVisit).toBeNull();
  });

  it("rejects invalid counts, unknown keys, malformed dates and legacy room-only clicks", () => {
    const invalid = { poster: -1, bagikan: 2.3, tautan: Number.NaN, langsung: Number.MAX_SAFE_INTEGER + 1, unknown: 9 };
    const legacy = { day: ready.previous.start, counts: { A: 20 }, bySource: {} };
    const actual = compareChannels(ready, [
      visit(ready.previous.start, invalid), visit("2027-01-1x", { poster: 2 }),
    ], [legacy, { day: ready.recent.start, bySource: invalid }]);
    expect(actual).toEqual(compareChannels(ready, [], []));
    expect(actual.rows).toHaveLength(4);
    for (const row of actual.rows) {
      expect(row.previous).toEqual({ visits: 0, whatsappClicks: 0, clicksPerVisit: null, recordedDays: 0 });
      expect(row.recent).toEqual(row.previous);
      expect(row.visitDelta).toBe(0);
      expect(row.clickDelta).toBe(0);
    }
  });

  it("never counts more than 28 distinct days even with daily clicks and visits", () => {
    const visits = Array.from({ length: 56 }, (_, i) => visit(addWibDaysTo(ready.previous.start, i), { poster: 1 }));
    const clicks = visits.map(({ day }) => ({ day, bySource: { poster: 1 } }));
    const [poster] = compareChannels(ready, visits, clicks).rows;
    expect(poster.previous.recordedDays).toBe(28);
    expect(poster.recent.recordedDays).toBe(28);
    expect(poster.suggestion).toBeNull();
  });
});

describe("channelPeriods (promotion-channel-insights R1)", () => {
  it.each([null, "", "2027-02-29", "2026-12-32", "2026-1-4", "tomorrow", "2027-03-02"])(
    "requires a valid official start no later than today (%s)", (date) => {
      expect(channelPeriods(now, date)).toEqual({ state: "unset" });
    },
  );

  it("waits for the last day to finish at 55 days and gives the first eligible date", () => {
    expect(channelPeriods(now, "2027-01-05")).toEqual({ state: "waiting", availableFrom: "2027-03-02" });
    expect(channelPeriods(now, "2027-03-01")).toEqual({ state: "waiting", availableFrom: "2027-04-26" });
    expect(channelPeriods(new Date(now.getTime() - 1), "2027-01-04"))
      .toEqual({ state: "waiting", availableFrom: "2027-03-01" });
  });

  it("uses 56 complete days from midnight WIB, excluding today regardless of how early recording began", () => {
    expect(channelPeriods(now, "2027-01-04")).toEqual(ready);
    expect(channelPeriods(new Date("2027-03-01T16:59:59.999Z"), "2026-01-01")).toEqual(ready);
  });

  it("spans calendar years without an overlap", () => {
    expect(channelPeriods(new Date("2027-01-01T05:00:00Z"), "2026-10-01")).toEqual({
      state: "ready",
      previous: { start: "2026-11-06", end: "2026-12-03", days: 28 },
      recent: { start: "2026-12-04", end: "2026-12-31", days: 28 },
    });
  });

  it("includes leap day exactly once", () => {
    expect(channelPeriods(new Date("2024-03-01T01:00:00Z"), "2024-01-05")).toEqual({
      state: "ready",
      previous: { start: "2024-01-05", end: "2024-02-01", days: 28 },
      recent: { start: "2024-02-02", end: "2024-02-29", days: 28 },
    });
  });
});
