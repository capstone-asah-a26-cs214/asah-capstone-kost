import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/parse-room-query/route";
import {
  activeRoomFilterChips, catalogSearchHref, filterPublicRooms, parseRoomFilter, roomFilterQuery,
} from "@/lib/room-filter";
import { criteriaSchema, type CatalogCriteria } from "@/lib/schemas/catalog-search";

vi.mock("@/lib/server/config", () => ({
  getConfig: () => ({ mlBaseUrl: "http://127.0.0.1:3190", mlTimeoutSeconds: 2 }),
}));

const origin = "https://katalog.example.test";
const criteria: CatalogCriteria = {
  status: "parsed", ac: null, bathroom: "inside", price_limit: 1_000_000, operator: "lt", available_only: false,
};
const query = "kamar toilet dalam di bawah 1 juta";

function request(body: string, from: string | null = origin, type = "application/json") {
  return new Request(origin + "/api/parse-room-query", {
    method: "POST", headers: { ...(from ? { origin: from } : {}), "content-type": type }, body,
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("public search translator", () => {
  it("accepts a sessionless same-host query, passing no cookies or room facts to the private API", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(criteria));
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(request(JSON.stringify({ query: " " + query })));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: criteria });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.has("set-cookie")).toBe(false);
    expect(fetcher).toHaveBeenCalledWith("http://127.0.0.1:3190/parse-room-query", expect.objectContaining({
      method: "POST", body: JSON.stringify({ query }), redirect: "error", cache: "no-store",
      headers: { "Content-Type": "application/json; charset=utf-8" },
    }));
  });

  it("rejects untrusted origins, contacts, invalid JSON and oversize input without forwarding or echoing", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const marker = "PENANDA";
    for (const [req, status] of [
      [request("{}", null), 403], [request("{}", "https://other.test"), 403],
      [request("{}", origin, "text/plain"), 415], [request("{"), 400], [request(""), 400],
      [request("x".repeat(2049)), 413], [request(JSON.stringify({ query: "  " })), 422],
      [request(JSON.stringify({ query: marker.repeat(30) })), 422],
      [request(JSON.stringify({ query: marker, extra: 1 })), 422],
      [request(JSON.stringify({ query: marker + "@example.test" })), 422],
      [request(JSON.stringify({ query: marker + " 123456789" })), 422],
    ] as const) {
      const res = await POST(req);
      expect(res.status).toBe(status);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.text()).not.toContain(marker);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects an unknown, partial or internally inconsistent response", async () => {
    for (const invalid of [
      { ...criteria, url: "https://other.test" }, { ...criteria, status: "ambiguous" },
      { ...criteria, price_limit: null }, { ...criteria, operator: null }, { ...criteria, price_limit: -1 },
      { ...criteria, price_limit: 100_000_000 }, { ...criteria, price_limit: null, operator: null, bathroom: null },
    ]) {
      expect(criteriaSchema.safeParse(invalid).success).toBe(false);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(Response.json(invalid)));
      expect((await POST(request(JSON.stringify({ query })))).status).toBe(503);
    }
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("offline")));
    expect((await POST(request(JSON.stringify({ query })))).status).toBe(503);
  });
});

describe("catalogue constraints", () => {
  const base = {
    hasAc: true, facilities: ["Kamar mandi dalam"], houseLocation: "front" as const, status: "available",
  };
  const rooms = [950_000, 1_000_000, 1_100_000, null].map((monthlyPrice) => ({ ...base, monthlyPrice }));

  it("compares the exact monthly amount and keeps missing prices out", () => {
    const filter = parseRoomFilter({ kmd: "1", harga: "1000000", batas: "lt" });
    expect(catalogSearchHref(criteria)).toBe("/?kmd=1&harga=1000000&batas=lt#kamar");
    expect(roomFilterQuery(filter)).toBe("?kmd=1&harga=1000000&batas=lt");
    expect(filterPublicRooms(rooms, filter)).toEqual(rooms.slice(0, 1));
    expect(filterPublicRooms(rooms, parseRoomFilter({ harga: "1000000", batas: "lte" }))).toEqual(rooms.slice(0, 2));
    expect(activeRoomFilterChips(filter).at(-1)?.removeHref).toBe("/?kmd=1#kamar");
  });

  it("never assumes missing facilities imply an outside bathroom and preserves availability checks", () => {
    const outside = { ...base, facilities: ["Kamar mandi luar"] };
    const samples = [base, { ...base, facilities: [] }, outside, { ...outside, status: "unconfirmed" }];
    const filter = parseRoomFilter({ kmd: "luar", tersedia: "1" });
    expect(roomFilterQuery(filter)).toBe("?kmd=luar&tersedia=1");
    expect(filterPublicRooms(samples, filter)).toEqual([outside]);
  });

  it("ignores malformed, repeated, incomplete or non-integer price limits", () => {
    for (const harga of ["", "0", "+12", "-1", "001", "100000000", "1.5", ["1", "2"], "NaN"]) {
      expect(parseRoomFilter({ harga, batas: "lt" }).budget).toBeUndefined();
    }
    expect(parseRoomFilter({ harga: "750000" }).budget).toBeUndefined();
    expect(parseRoomFilter({ harga: "750000", batas: "gt" }).budget).toBeUndefined();
  });
});
