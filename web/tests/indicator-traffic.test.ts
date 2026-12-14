import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { IndicatorsView } from "@/components/indicators/indicators-view";
import { computeOccupancyIndicators, parseIndicatorFilter, summarizeTrafficWindow } from "@/lib/business-indicators";
import { dayWindow } from "@/lib/server/day";
import { AppError } from "@/lib/server/errors";
import { readIndicatorTraffic } from "@/lib/server/indicator-traffic";

const now = new Date("2027-03-01T00:00:00.000Z");
const window = dayWindow(now);
const visit = (day: string) => ({ day, sources: { poster: 4 }, rooms: {}, pages: {}, filters: {} });
const today = { day: window.end, bySource: { poster: 6 } };
const visitWindow = { window, records: [visit(window.end), visit(window.start)] };
const unavailable = new AppError("SERVICE_UNAVAILABLE", "Sumber tidak tersedia.");
const down = async () => { throw unavailable; };

function sources() {
  return {
    profile: vi.fn(async () => ({ officialDataFrom: "2027-01-04" })),
    visitWindow: vi.fn(async () => visitWindow),
    clickWindow: vi.fn(async () => [today]),
    earlierVisits: vi.fn(async (days: readonly string[]) => [visit(days[0])]),
    earlierClicks: vi.fn(async (days: readonly string[]) => [{ day: days[0], bySource: { poster: 2 } }]),
  };
}

describe("optional promotion comparison reads (R1, R3)", () => {
  it.each([null, "", "illegal", "2027-03-02", "2027-01-05"])("skips earlier dates for %s", async (start) => {
    const readers = sources();
    const result = await readIndicatorTraffic(now, {
      ...readers, profile: async () => start === null ? null : { officialDataFrom: start },
    });
    expect(result.channels.state).toBe(start === "2027-01-05" ? "waiting" : "unset");
    expect(readers.earlierVisits).not.toHaveBeenCalled();
    expect(readers.earlierClicks).not.toHaveBeenCalled();
    expect(result.visitWindow).toEqual(visitWindow);
    expect(result.clickDays).toEqual([today]);
  });

  it("uses 27 extra days once only when ready and excludes today's contribution", async () => {
    const readers = sources();
    const result = await readIndicatorTraffic(now, readers);
    for (const reader of Object.values(readers)) expect(reader).toHaveBeenCalledTimes(1);
    const [days] = readers.earlierVisits.mock.calls[0];
    expect(days).toHaveLength(27);
    expect(days[0]).toBe("2027-01-04");
    expect(days[26]).toBe("2027-01-30");
    expect(readers.earlierClicks).toHaveBeenCalledWith(days);
    expect(result.visitWindow).toEqual(visitWindow);
    expect(result.clickDays).toEqual([today]);
    if (result.channels.state !== "ready") throw new Error("Missing comparison");
    expect(result.channels.rows[0]).toMatchObject({
      previous: { visits: 8, whatsappClicks: 2, recordedDays: 2 },
      recent: { visits: 0, whatsappClicks: 0, recordedDays: 0 },
    });
  });

  it.each(["profile", "earlierVisits", "earlierClicks"] as const)(
    "keeps the page and valid retry filters when %s is unavailable", async (failed) => {
      const readers = sources();
      readers[failed].mockImplementation(down);
      const { channels, clickDays } = await readIndicatorTraffic(now, readers);
      expect(channels).toEqual({ state: "failed" });
      if (failed === "profile") {
        expect(readers.earlierVisits).not.toHaveBeenCalled();
        expect(readers.earlierClicks).not.toHaveBeenCalled();
      }
      const filter = parseIndicatorFilter({ rumah: "depan", ac: "invalid", periode: "6-bulan" });
      const html = renderToStaticMarkup(createElement(IndicatorsView, {
        channels, filter, occupancy: computeOccupancyIndicators([], [], filter, now),
        traffic: summarizeTrafficWindow(visitWindow.records, clickDays, { ...window, days: 30 }),
      }));
      expect(html).toContain("Data perbandingan saluran promosi belum dapat dimuat");
      expect(html).toContain('href="/pengelola/indikator?rumah=depan&amp;periode=6-bulan"');
      expect(html).toContain('data-testid="traffic-source-table"');
      expect(html).toContain('id="chatbot-indicators-title"');
      expect(html).not.toContain("Belum ada aktivitas tercatat");
    },
  );

  it.each(["visitWindow", "clickWindow"] as const)("propagates a failure of the required %s", async (failed) => {
    const readers = sources();
    readers[failed].mockImplementation(down);
    await expect(readIndicatorTraffic(now, readers)).rejects.toBe(unavailable);
    expect(readers.earlierVisits).not.toHaveBeenCalled();
  });

  it("does not hide unexpected errors", async () => {
    const readers = sources();
    readers.earlierClicks.mockRejectedValue(new Error("unexpected"));
    await expect(readIndicatorTraffic(now, readers)).rejects.toThrow("unexpected");
  });
});
