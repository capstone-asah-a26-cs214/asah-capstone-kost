import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { IndicatorStatusEvent } from "@/lib/business-indicators";
import { cycleWindow, roomCycles, summarizeCycleDays } from "@/lib/occupancy-cycles";
import type { MaintenanceCategory } from "@/lib/schemas/maintenance-log";
import type { RoomStatus } from "@/lib/schemas/room";
import { webRoot } from "./helpers/repo-files";

const room: Parameters<typeof roomCycles>[0][number] = {
  code: "A", roomType: "Standar", houseLocation: "front", hasAc: false, isActive: true,
  status: "occupied", verificationStatus: "verified", statusSource: "manager", dataSource: "manager",
  createdAt: "2024-11-01T00:00:00Z", statusUpdatedAt: "2025-01-01T01:00:00Z",
};
const period = cycleWindow(new Date("2025-01-10T17:00:00Z"), "2025-01-01")!;
function event(day: string, from: string, to: string, extra: Partial<IndicatorStatusEvent> = {}): IndicatorStatusEvent {
  return {
    id: day, roomCode: "A", at: `2025-01-${day}T00:00:00.000Z`, from, to,
    kind: "status", isSimulated: false, ...extra,
  };
}

describe("closed WIB days and room coverage", () => {
  it("uses yesterday in WIB, handles leap dates and rejects malformed or premature starts", () => {
    expect(period).toMatchObject({ end: "2025-01-10", start: "2025-01-01", yearDays: 366, trial: false });
    expect(cycleWindow(new Date("2024-02-28T17:00:00Z"), null)).toMatchObject({
      start: "2023-02-28", end: "2024-02-28", yearDays: 366, trial: true,
    });
    for (const bad of ["2025-02-30", "invalid", "2025-01-11", "2025-01-12"]) {
      expect(cycleWindow(new Date("2025-01-11T01:00:00Z"), bad)).toBeNull();
    }
  });

  it("flags reversals but counts only observed cycles and repeated reports in scope", () => {
    const events = [
      event("01", "occupied", "occupied"),
      event("02", "occupied", "available"), event("02", "available", "occupied", { at: "2025-01-02T08:00:00Z" }),
      event("03", "occupied", "available"), event("05", "available", "occupied"),
      event("06", "occupied", "available"), event("07", "available", "occupied"),
      event("09", "occupied", "available"),
    ];
    const logs = ["01", "05", "10", "11"].map((day) => ({
      location: "A", category: "water" as const, reportedDay: `2025-01-${day}`,
    }));
    const [row] = roomCycles([room], events.reverse(), [...logs, { ...logs[0], location: "shared" }], period);
    expect(row).toMatchObject({
      cycles: 2, available: 5, median: 1.5, ongoing: 2, ongoingTruncated: false,
      reports: 3, repeated: [{ category: "water", count: 3 }], reviewDays: ["2025-01-02"],
      annual: false, observed: 10,
    });
  });

  it("breaks at unconfirmed, inactive, unverified or simulated intervals", () => {
    const available = event("02", "occupied", "available");
    const occupied = event("06", "available", "occupied");
    for (const gap of [
      event("03", "available", "unconfirmed"),
      event("03", "available", "occupied", { isSimulated: true }),
      event("03", "active", "inactive", { kind: "active" }),
      event("03", "verified", "draft", { kind: "verified" }),
    ]) {
      const recovery = gap.kind === "status" ? event("04", gap.to, "available")
        : event("04", gap.to, gap.from!, { kind: gap.kind });
      const [row] = roomCycles([room], [available, gap, recovery, occupied], [], period);
      expect(row.cycles).toBe(0);
      expect(row.median).toBeNull();
      if (gap.to === "unconfirmed") expect(row.unconfirmed).toBe(1);
    }
  });

  it("excludes drafts, inactive and simulated rooms, start-of-window vacancies and events before creation", () => {
    expect(roomCycles([
      { ...room, isActive: false }, { ...room, statusSource: "simulated" },
      { ...room, dataSource: "simulated" }, { ...room, verificationStatus: "draft" },
    ], [], [], period)).toEqual([]);
    const [row] = roomCycles([{ ...room, createdAt: "2025-01-04T00:00:00Z" }], [
      event("01", "occupied", "available"), event("04", "available", "available"),
      event("08", "available", "occupied"),
    ], [], period);
    expect(row).toMatchObject({ observed: 7, cycles: 0, available: 4, median: null });
    const [open] = roomCycles([{ ...room, status: "available" }], [], [], period);
    expect(open).toMatchObject({ ongoing: 10, ongoingTruncated: true, cycles: 0 });
  });

  it("requires a complete official year even if the room is older", () => {
    for (const [start, full] of [[null, false], ["2025-01-01", true], ["2025-01-02", false]] as const) {
      const year = cycleWindow(new Date("2026-01-01T00:00:00Z"), start)!;
      expect(roomCycles([room], [], [], year)[0].annual).toBe(full);
      expect(roomCycles([{ ...room, status: "unconfirmed" }], [], [], year)[0].annual).toBe(false);
    }
  });

  it("matches all 20 offline summaries without shipping demo rows to the panel", () => {
    const file = (name: string) => readFileSync(path.join(webRoot, "../data/simulated/room-occupancy-cycles", name), "utf8");
    const rows = (name: string) => file(name).trim().split(/\r?\n/).slice(1).map((s) => s.split(","));
    const days = rows("daily.csv");
    const logs = rows("maintenance.csv");
    expect(days).toHaveLength(7300);
    expect(logs).toHaveLength(80);
    const data = JSON.parse(file("cycles.json"));
    expect(data.rooms).toHaveLength(20);
    for (const r of data.rooms) {
      const stats = summarizeCycleDays(
        days.filter((row) => row[2] === r.room_code).map((row) => ({
          day: row[3], status: row[4] as RoomStatus, changes: Number(row[7]),
        })),
        logs.filter((row) => row[2] === r.room_code).map((row) => ({
          location: row[2], category: row[3] as MaintenanceCategory, reportedDay: row[4],
        })),
      );
      expect(stats).toMatchObject({
        observed: r.observed, available: r.available, unconfirmed: r.unconfirmed, cycles: r.cycles,
        median: r.median_days, ongoing: r.ongoing, reports: r.reports, reviewDays: r.review_days,
      });
      expect(Object.fromEntries(stats.repeated.map((s) => [s.category, s.count]))).toEqual(r.repeated);
    }
  });
});
