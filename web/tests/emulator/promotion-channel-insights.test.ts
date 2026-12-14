import { describe, expect, it, vi } from "vitest";
import { summarizeTrafficWindow } from "@/lib/business-indicators";
import { buildDailyRecapCsv } from "@/lib/indicators-csv";
import { additionalChannelDays, channelPeriods, compareChannels } from "@/lib/promotion-channel-insights";
import { dayWindow } from "@/lib/server/day";
import { getDb } from "@/lib/server/firebase";
import { getKostProfile } from "@/lib/server/kost-profile";
import { listAllVisitDays, listVisitDaysForDates, listVisitDaysWindow } from "@/lib/server/visits";
import {
  getMostAskedRooms, listAllWhatsappClickDays, listWhatsappClickDaysForDates, listWhatsappClickDaysWindow,
} from "@/lib/server/whatsapp-clicks";
import { clearEmulatorBeforeEach } from "./helpers";

clearEmulatorBeforeEach();

const now = new Date("2027-03-01T05:00:00Z");
const start = "2027-01-04";

describe("promotion channel day readers (R1, R2, R3.4)", () => {
  it("reads the 27 earlier dates once per collection and leaves the existing windows and exports intact", async () => {
    const db = getDb();
    await db.doc("rooms/CH-01").set({ isActive: true, verificationStatus: "verified", status: "available" });
    const batch = db.batch();
    for (const [day, count] of [
      ["2027-01-03", 1000], // before comparison
      ["2027-01-04", 1], ["2027-01-30", 2], // first and last extra reads
      ["2027-01-31", 4], // in recap AND previous period
      ["2027-02-01", 8], ["2027-02-28", 16], // recent period
      ["2027-03-01", 32], // today, recap only
    ] as const) {
      batch.set(db.doc("visitDays/" + day), { sources: { bagikan: count, poster: -10, unknown: 9 } });
      batch.set(db.doc("whatsappClickDays/" + day), {
        bySource: { bagikan: count, poster: 0.5, unknown: 9 }, counts: { "CH-01": count },
      });
    }
    batch.set(db.doc("whatsappClickDays/2027-01-05"), { counts: { "CH-01": 123 } });
    await batch.commit();
    const periods = channelPeriods(now, start);
    if (periods.state !== "ready") throw new Error("Expected complete periods");
    const visits = await listVisitDaysWindow(now);
    const clicks = await listWhatsappClickDaysWindow(now);
    const recap = summarizeTrafficWindow(visits.records, clicks, { start: visits.window.start, end: visits.window.end, days: 30 });
    expect(visits.window).toEqual(dayWindow(now));
    expect(recap).toMatchObject({ totalVisits: 60, totalWhatsappClicks: 60 });
    expect((await getMostAskedRooms(now)).rooms[0]).toMatchObject({ code: "CH-01", whatsappClicks: 60 });
    const csv = async () => buildDailyRecapCsv(await listAllVisitDays(), await listAllWhatsappClickDays(), start);
    const before = await csv();
    expect(before).toContain("2027-01-03,bagikan,1000,1000,,ya");
    expect(before).toContain("2027-03-01,bagikan,32,32,,tidak");

    const days = additionalChannelDays(periods, visits.window.start);
    expect(days).toHaveLength(27);
    expect(days[0]).toBe("2027-01-04");
    expect(days.at(-1)).toBe("2027-01-30");
    expect(new Set([...days, ...visits.window.days]).size).toBe(57);
    const getAll = vi.spyOn(db, "getAll");
    try {
      const [earlierVisits, earlierClicks] = await Promise.all([
        listVisitDaysForDates(days), listWhatsappClickDaysForDates(days),
      ]);
      expect(getAll.mock.calls.map((args) => args.length)).toEqual([27, 27]);
      expect(earlierVisits).toHaveLength(2);
      expect(earlierClicks).toHaveLength(3);
      expect(earlierClicks).toContainEqual({ day: "2027-01-05", bySource: {} });
      const { rows } = compareChannels(periods, [...earlierVisits, ...visits.records], [...earlierClicks, ...clicks]);
      expect(rows[1]).toMatchObject({
        source: "bagikan",
        previous: { visits: 7, whatsappClicks: 7, recordedDays: 3 },
        recent: { visits: 24, whatsappClicks: 24, recordedDays: 2 },
      });
      for (const row of rows.filter((row) => row.source !== "bagikan")) {
        expect(row.previous.recordedDays + row.recent.recordedDays).toBe(0);
      }
    } finally {
      getAll.mockRestore();
    }
    expect(await csv()).toBe(before);
    expect(await listVisitDaysWindow(now)).toEqual(visits);
    expect(await listWhatsappClickDaysWindow(now)).toEqual(clicks);
    expect((await getMostAskedRooms(now)).rooms[0].whatsappClicks).toBe(60);
  });

  it("accepts empty date lists without a Firestore batch and reads incomplete profiles as unset", async () => {
    await getDb().doc("siteSettings/kostProfile").set({ gender: "putra" });
    expect(channelPeriods(now, (await getKostProfile())?.officialDataFrom ?? null)).toEqual({ state: "unset" });
    expect(await listVisitDaysForDates([])).toEqual([]);
    expect(await listWhatsappClickDaysForDates([])).toEqual([]);
  });
});
