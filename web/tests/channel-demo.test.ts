import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compareDemoDays } from "@/lib/promotion-channel-insights";
import { channelDemoSchema, readDemo } from "@/lib/schemas/panel-demo";
import { webRoot } from "./helpers/repo-files";

const source = readFileSync(path.join(webRoot, "../data/simulated/channel-demo.json"), "utf8");
const snapshot = channelDemoSchema.parse(JSON.parse(source));

describe("isolated channel demo (R4)", () => {
  it("uses the same counts, deltas, denominators and advice as the live algorithm", () => {
    expect(readDemo(source, channelDemoSchema)).toEqual(snapshot);
    const result = compareDemoDays(snapshot.records);
    expect(result?.previous).toEqual({ start: "2026-10-06", end: "2026-11-02", days: 28 });
    expect(result?.recent).toEqual({ start: "2026-11-03", end: "2026-11-30", days: 28 });
    expect(result?.rows).toHaveLength(4);
    for (const row of result!.rows) {
      const periods = [snapshot.records.slice(0, 28), snapshot.records.slice(28)];
      const visits = periods.map((p) => p.reduce((sum, r) => sum + r.visits[row.source], 0));
      const clicks = periods.map((p) => p.reduce((sum, r) => sum + r.clicks[row.source], 0));
      expect(row.visitDelta).toBe(visits[1] - visits[0]);
      expect(row.clickDelta).toBe(clicks[1] - clicks[0]);
      expect(row.recent.recordedDays).toBe(periods[1].filter((d) => d.visits[row.source] || d.clicks[row.source]).length);
    }
    expect(result?.rows.map((r) => r.suggestion)).toEqual(["checkPoster", "reviewListing", "shareLink", null]);
    expect(result?.rows[0].recent.clicksPerVisit).toBeNull();
  });

  it("rejects missing, duplicate, unordered and non-simulated days as a whole", () => {
    expect(compareDemoDays([])).toBeNull();
    const rows = snapshot.records;
    for (const records of [[], rows.slice(1), [...rows, rows[0]], rows.toReversed(),
      ...[{ day: rows[1].day }, { is_simulated: false }, { clicks: {} },
        { visits: { ...rows[0].visits, poster: -1 } }, { visits: { ...rows[0].visits, unknown: 10 } },
      ].map((change) => [{ ...rows[0], ...change }, ...rows.slice(1)]),
    ]) {
      expect(readDemo(JSON.stringify({ ...snapshot, records }), channelDemoSchema)).toBeNull();
    }
  });
});
