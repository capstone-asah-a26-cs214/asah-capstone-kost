import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MAP_SOURCE_TEXT, MAP_SOURCE_TEXT_GOOGLE, SHOW_MAP_LABEL } from "@/components/catalog/map-preview";
import { OPEN_IN_MAPS_LABEL, SiteLocation } from "@/components/catalog/site-location";
import { googleMapsUrl, OSM_COPYRIGHT_URL } from "@/lib/map-links";
import type { SiteInfo } from "@/lib/server/site";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-catalog task 14: SiteLocation and MapPreview across configured and
// fallback branches (R5.1 to R5.8, R6.4; C10, C23). Made-up values only.

const TEST_MAPS_URL = "https://maps.app.goo.gl/contohTempatUji";
const TEST_EMBED_URL = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0!2d0.75!3d-0.25";
const TEST_POINT = { lat: -0.25, lng: 0.75 };

function renderLocation(overrides: Partial<SiteInfo> = {}): string {
  const site: SiteInfo = {
    name: "Kost Umik Susi",
    address: "Alamat uji lokasi",
    mapLocation: null,
    mapsUrl: null,
    mapsEmbedUrl: null,
    whatsappNumber: null,
    ...overrides,
  };
  return renderToStaticMarkup(createElement(SiteLocation, { site }));
}

describe("SiteLocation (R5.1 to R5.8)", () => {
  it("uses KOST_MAPS_URL and Google Maps opt-in placeholder when both are configured", () => {
    const html = renderLocation({
      mapLocation: TEST_POINT,
      mapsUrl: TEST_MAPS_URL,
      mapsEmbedUrl: TEST_EMBED_URL,
    });
    expect(html).toContain("Alamat uji lokasi");
    expect(html).toContain(SHOW_MAP_LABEL);
    expect(html).toContain(MAP_SOURCE_TEXT_GOOGLE);
    expect(html).not.toContain(MAP_SOURCE_TEXT);
    expect(html).toContain("<img");
    expect(html).not.toContain("<iframe");
    expect(html).toContain(OSM_COPYRIGHT_URL);
    expect(html).toContain(`href="${TEST_MAPS_URL}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(`>${OPEN_IN_MAPS_LABEL}</a>`);
  });

  it("falls back to coordinate search and OpenStreetMap when Maps URLs are empty", () => {
    const html = renderLocation({ mapLocation: TEST_POINT });
    expect(html).toContain("Alamat uji lokasi");
    expect(html).toContain(SHOW_MAP_LABEL);
    expect(html).toContain(MAP_SOURCE_TEXT);
    expect(html).not.toContain(MAP_SOURCE_TEXT_GOOGLE);
    expect(html).toContain("<img");
    expect(html).not.toContain("<iframe");
    expect(html).toContain(OSM_COPYRIGHT_URL);
    expect(html).toContain(`href="${googleMapsUrl(TEST_POINT.lat, TEST_POINT.lng).replace(/&/g, "&amp;")}"`);
  });

  it("renders KOST_MAPS_URL without a map preview when coordinates and embed are empty", () => {
    const html = renderLocation({ mapsUrl: TEST_MAPS_URL });
    expect(html).toContain("Alamat uji lokasi");
    expect(html).not.toContain(SHOW_MAP_LABEL);
    expect(html).not.toContain("<iframe");
    expect(html).toContain(`href="${TEST_MAPS_URL}"`);
  });

  it("renders Google Maps opt-in preview without a link when only KOST_MAPS_EMBED_URL is set", () => {
    const html = renderLocation({ mapsEmbedUrl: TEST_EMBED_URL });
    expect(html).toContain("Alamat uji lokasi");
    expect(html).toContain(SHOW_MAP_LABEL);
    expect(html).toContain(MAP_SOURCE_TEXT_GOOGLE);
    expect(html).not.toContain(OPEN_IN_MAPS_LABEL);
    expect(html).toContain("<img");
    expect(html).toContain(OSM_COPYRIGHT_URL);
    expect(html).not.toContain("<iframe");
  });

  it("renders only the address when all map settings are empty (R5.5)", () => {
    const html = renderLocation();
    expect(html).toContain("Alamat uji lokasi");
    expect(html).not.toContain(SHOW_MAP_LABEL);
    expect(html).not.toContain(OPEN_IN_MAPS_LABEL);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("map-attribution");
  });
});

describe("MapPreview static guards (R5.3, R5.8, R6.4)", () => {
  const source = stripComments(readFileSync(path.join(webRoot, "components", "catalog", "map-preview.tsx"), "utf8"));

  it("sets lazy loading and clear title on the iframe, without API keys or NEXT_PUBLIC vars", () => {
    expect(source).toContain('loading="lazy"');
    expect(source).toContain("title={title}");
    expect(source).not.toContain("NEXT_PUBLIC_");
    expect(source).not.toMatch(/maps\.googleapis\.com|embed\/v1|API_KEY/i);
  });
});
