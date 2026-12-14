import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { selectOwnerActions } from "@/lib/owner-action-brief";
import { ownerDemoSchema, readDemo } from "@/lib/schemas/panel-demo";
import { webRoot } from "./helpers/repo-files";

const source = readFileSync(path.join(webRoot, "../data/simulated/owner-action-demo.json"), "utf8");

describe("isolated action demo (R4)", () => {
  it("uses the same ordered actions on a labelled local snapshot", () => {
    const counts = readDemo(source, ownerDemoSchema);
    if (!counts) throw new Error("Missing example");
    expect(counts.is_simulated).toBe(true);
    expect(selectOwnerActions({ ...counts, unconfirmed: 0, visitsWithoutClicks: 0 })).toEqual([
      { kind: "maintenance", count: counts.pending },
      { kind: "promotion", count: counts.available },
      { kind: "faq", count: counts.unanswered },
    ]);
  });

  it.each(["", "{", "{}", "null"])("rejects an unavailable or corrupt file %s", (raw) => {
    expect(readDemo(raw, ownerDemoSchema)).toBeNull();
  });

  it.each([
    { seed: 7 }, { label: "" }, { is_simulated: false }, { end: "2026-11-31" },
    { pending: -1 }, { available: 2.5 }, { unanswered: 0 }, { officialDataFrom: "2026-11-01" },
  ])("rejects untrusted fields %j", (change) => {
    expect(readDemo(JSON.stringify({ ...JSON.parse(source), ...change }), ownerDemoSchema)).toBeNull();
  });
});
