import { describe, expect, it } from "vitest";
import { getPriceContext } from "@/lib/server/price-context";
import snapshot from "@/lib/server/price-context.json";

const room: Parameters<typeof getPriceContext>[0] = {
  roomLengthM: 3,
  roomWidthM: 4,
  monthlyPrice: 950_000,
  dataSource: "manager",
  statusSource: "manager",
  hasAc: false,
  facilities: ["bed"],
  otherFacilities: [],
};

describe("saved-room market comparison", () => {
  it("keeps the listing date and median of per-room ratios separate from monthly quotes", () => {
    const result = getPriceContext(room, "rungkut");
    expect(result.date).toBe("2026-11-12");
    expect(result.saved).toEqual({ area: 12, monthly: 950_000, perM2: 79_167 });
    expect(result.market?.area.median).toBe(9);
    expect(result.market?.monthly.median).toBe(750_000);
    expect(result.market?.perM2.median).toBe(75_000);
    expect(result.market?.count).toBe(252);
  });

  it("selects only the matching AC and bathroom pair, ignoring free text", () => {
    for (const market of snapshot.segments) {
      const result = getPriceContext({
        ...room,
        facilities: market.privateBathroom ? ["private_bathroom"] : [],
        otherFacilities: ["Contoh fasilitas"],
        hasAc: market.hasAc,
      }, "Rungkut");
      expect(result.market).toEqual(market);
      expect(result.hasFreeText).toBe(true);
      expect(JSON.stringify(result)).not.toContain("Contoh fasilitas");
    }
  });

  it("never compares an unconfirmed area or simulated source", () => {
    for (const district of [null, "", "Daerah lain"]) {
      expect(getPriceContext(room, district).market).toBeUndefined();
    }
    for (const field of ["statusSource", "dataSource"]) {
      expect(getPriceContext({ ...room, [field]: "simulated" }, "Rungkut").reason).toMatch(/simulasi/);
    }
  });

  it("requires dimensions, a positive price and finite values", () => {
    for (const field of ["roomWidthM", "roomLengthM", "monthlyPrice"]) {
      for (const value of [0, -1, null, NaN, Infinity]) {
        const result = getPriceContext({ ...room, [field]: value }, "Rungkut");
        expect(result.market).toBeUndefined();
        expect(result.reason).toBeTruthy();
      }
    }
  });

  it("withholds incomplete, ambiguous or malformed segments and enforces the cutoff", () => {
    const item = snapshot.segments[0];
    for (const segments of [[], [null], [item, item], [{ ...item, count: 9, sized: 9 }],
      [{ ...item, sized: 9 }], [{ ...item, sized: item.count + 1 }],
      [{ ...item, area: { ...item.area, p25: 100 } }], [{ ...item, perM2: null }]]) {
      expect(getPriceContext(room, "Rungkut", { ...snapshot, segments }).market).toBeUndefined();
    }
    expect(getPriceContext(room, "Rungkut", null).market).toBeUndefined();
    expect(getPriceContext(room, "Rungkut", {
      ...snapshot, segments: [{ ...item, count: 10, sized: 10 }],
    }).market?.sized).toBe(10);
  });
});
