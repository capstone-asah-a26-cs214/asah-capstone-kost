import { describe, expect, it } from "vitest";
import { parseRoomFilter } from "@/lib/room-filter";
import { catalogSearchHref, roomFilterQuery } from "@/lib/room-filter-url";
import type { CatalogCriteria } from "@/lib/schemas/catalog-search";

const criteria: CatalogCriteria = {
  status: "parsed", ac: false, bathroom: "outside", price_limit: 900000, operator: "lt", available_only: true,
};

describe("the search destination and server filters share one URL format", () => {
  it("round trips a translated sentence without persisting free text", () => {
    const href = catalogSearchHref(criteria);
    expect(href).toBe("/?ac=tidak&kmd=luar&tersedia=1&harga=900000&batas=lt#kamar");
    const url = new URL(href!, "http://localhost");
    const parsed = parseRoomFilter(Object.fromEntries(url.searchParams));
    expect(parsed).toMatchObject({
      ac: false, privateBathroom: false, outsideBathroom: true, availableOnly: true,
      budget: { limit: 900000, operator: "lt" },
    });
    expect(roomFilterQuery(parsed)).toBe(url.search);
  });

  it.each(["ambiguous", "out_of_scope"] as const)("keeps the current location for %s", (status) => {
    expect(catalogSearchHref({
      status, ac: null, bathroom: null, available_only: false, price_limit: null, operator: null,
    })).toBeNull();
  });

  it("preserves the manual house filter and has no trailing question mark on reset", () => {
    expect(roomFilterQuery(parseRoomFilter({ rumah: "belakang", kmd: "1" }))).toBe("?kmd=1&rumah=belakang");
    expect(roomFilterQuery(parseRoomFilter())).toBe("");
  });
});
