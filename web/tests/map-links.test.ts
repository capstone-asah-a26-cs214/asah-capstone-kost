import { describe, expect, it } from "vitest";
import { googleMapsUrl, MAP_BBOX_MARGIN, OSM_COPYRIGHT_URL, osmEmbedUrl } from "@/lib/map-links";

// public-catalog task 7: the map links (R5.2, R5.3; C10). The point is a
// labelled test value in the sea, never the kost (R5.6).

const LAT = -0.25;
const LNG = 0.75;

describe("googleMapsUrl (R5.2)", () => {
  it("uses the official Maps URLs format without a key", () => {
    expect(googleMapsUrl(LAT, LNG)).toBe("https://www.google.com/maps/search/?api=1&query=-0.25,0.75");
    expect(googleMapsUrl(LAT, LNG)).not.toMatch(/key=/);
  });
});

describe("osmEmbedUrl (R5.3, C10)", () => {
  it("frames the point with a margin of 0.005 degrees and puts a marker on it", () => {
    expect(MAP_BBOX_MARGIN).toBe(0.005);
    expect(osmEmbedUrl(LAT, LNG)).toBe(
      "https://www.openstreetmap.org/export/embed.html?bbox=0.745,-0.255,0.755,-0.245&layer=mapnik&marker=-0.25,0.75",
    );
  });

  it("rounds the box to six decimals", () => {
    const url = new URL(osmEmbedUrl(-7.123456789, 112.987654321));
    expect(url.searchParams.get("bbox")).toBe("112.982654,-7.128457,112.992654,-7.118457");
    for (const value of (url.searchParams.get("bbox") ?? "").split(",")) {
      expect(value.split(".")[1]?.length ?? 0).toBeLessThanOrEqual(6);
    }
  });

  it("stays on openstreetmap.org over HTTPS, without a key", () => {
    const url = new URL(osmEmbedUrl(LAT, LNG));
    expect(url.origin).toBe("https://www.openstreetmap.org");
    expect(url.pathname).toBe("/export/embed.html");
    expect(url.search).not.toMatch(/key=/);
  });

  it("links the attribution to the copyright page", () => {
    expect(OSM_COPYRIGHT_URL).toBe("https://www.openstreetmap.org/copyright");
  });
});
