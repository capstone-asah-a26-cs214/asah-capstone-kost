import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIMULATED_DATA_LABEL } from "@/lib/room-format";
import {
  buildRoomMetadata,
  FALLBACK_PREVIEW_IMAGE_PATH,
  PARTLY_SIMULATED_LABEL,
  roomDescription,
  roomPreviewImageUrl,
  roomTitle,
} from "@/lib/server/room-metadata";
import type { PublicRoom } from "@/lib/server/rooms";
import { robotsRules } from "@/lib/server/seo";
import { KOST_NAME } from "@/lib/server/site";
import { webRoot } from "./helpers/repo-files";

// Task 19: requirements 18.1 to 18.4, 18.8, and 18.9. Prices are made up for
// the tests and are not Kost Umik Susi rates.

const BASE = "https://kost.example.test";

function room(overrides: Partial<PublicRoom> = {}): PublicRoom {
  return {
    code: "B-01",
    name: null,
    roomType: "Standar",
    monthlyPrice: 750_000,
    facilities: ["Kasur", "Lemari"],
    houseLocation: "front",
    hasAc: true,
    status: "available",
    statusUpdatedAt: "2026-11-18T03:00:00.000Z",
    roomLengthM: null,
    roomWidthM: null,
    availableFrom: null,
    photos: [],
    isDataSimulated: false,
    isStatusSimulated: false,
    ...overrides,
  };
}

const photo = (id: string) => ({ id, altText: null, width: 1280, height: 960 });

// Every URL in the metadata, wherever it sits.
function urlsIn(value: unknown): string[] {
  if (typeof value === "string") return /^https?:\/\//.test(value) ? [value] : [];
  if (value instanceof URL) return [value.href];
  if (Array.isArray(value)) return value.flatMap(urlsIn);
  if (value && typeof value === "object") return Object.values(value).flatMap(urlsIn);
  return [];
}

describe("title (18.1, 18.11)", () => {
  it("has the code and room type, followed by the kost name", () => {
    const title = roomTitle(room());
    expect(title).toBe(`Kamar B-01 (Standar) | ${KOST_NAME}`);
    expect(title.endsWith(KOST_NAME)).toBe(true);
  });
});

describe("description (18.1, 18.2, 18.4)", () => {
  it("starts with the monthly price, then the room facts", () => {
    expect(roomDescription(room())).toBe(
      "Rp750.000 per bulan. Tipe Standar, rumah depan, ber-AC. Fasilitas: Kasur, Lemari.",
    );
    expect(roomDescription(room({ hasAc: false, houseLocation: "back", facilities: [] }))).toBe(
      "Rp750.000 per bulan. Tipe Standar, rumah belakang, tanpa AC.",
    );
  });

  it("never mentions the occupancy status, whatever the status is", () => {
    for (const status of ["available", "occupied", "unconfirmed"] as const) {
      const description = roomDescription(room({ status, isStatusSimulated: true }));
      expect(description).not.toMatch(
        /tersedia|terisi|belum terkonfirmasi|available|occupied|unconfirmed|kosong|penuh/i,
      );
    }
  });

  it("says when data or status is simulated", () => {
    expect(roomDescription(room({ isDataSimulated: true }))).toContain(SIMULATED_DATA_LABEL);
    expect(roomDescription(room({ isDataSimulated: true, isStatusSimulated: true }))).toContain(
      SIMULATED_DATA_LABEL,
    );
    expect(roomDescription(room({ isStatusSimulated: true }))).toContain(PARTLY_SIMULATED_LABEL);
    expect(roomDescription(room())).not.toMatch(/simulasi/i);
  });
});

describe("preview image (18.3)", () => {
  it("is og.jpg of the first photo, as an absolute URL", () => {
    expect(roomPreviewImageUrl(BASE, room({ photos: [photo("p1"), photo("p2")] }))).toBe(
      `${BASE}/foto/B-01/p1/og.jpg`,
    );
  });

  it("is the fallback image when the room has no photo", () => {
    expect(roomPreviewImageUrl(BASE, room())).toBe(`${BASE}${FALLBACK_PREVIEW_IMAGE_PATH}`);
  });

  it("is 1200 x 630 in the metadata", () => {
    const images = buildRoomMetadata(BASE, room({ photos: [photo("p1")] })).openGraph?.images;
    expect(images).toEqual([
      { url: `${BASE}/foto/B-01/p1/og.jpg`, width: 1200, height: 630, alt: "Foto kamar B-01" },
    ]);
  });

  it("takes the alternative text of the cover when it has one (room-management R7.10)", () => {
    const cover = { ...photo("p1"), altText: "Kamar dengan jendela besar" };
    const images = buildRoomMetadata(BASE, room({ photos: [cover, photo("p2")] })).openGraph?.images;
    expect(images).toEqual([
      { url: `${BASE}/foto/B-01/p1/og.jpg`, width: 1200, height: 630, alt: "Kamar dengan jendela besar" },
    ]);
  });
});

describe("public links only (18.8)", () => {
  it("starts every URL with PUBLIC_BASE_URL and never points to /pengelola", () => {
    for (const base of ["https://kost.example.test", "http://localhost:3000", "https://contoh.test/kost"]) {
      for (const sample of [room(), room({ photos: [photo("p1")] }), room({ code: "PENGELOLA" })]) {
        const metadata = buildRoomMetadata(base, sample);
        const urls = urlsIn(metadata);
        expect(urls.length).toBeGreaterThanOrEqual(3);
        for (const url of urls) {
          expect(url.startsWith(`${base}/`), url).toBe(true);
          expect(new URL(url).pathname.startsWith(new URL(base).pathname.replace(/\/$/, "") + "/pengelola")).toBe(false);
        }
        expect(metadata.alternates?.canonical).toBe(`${base}/kamar/${sample.code}`);
      }
    }
  });
});

describe("robots.txt (18.9)", () => {
  it("keeps crawlers out of /pengelola", () => {
    expect(robotsRules(BASE).rules).toEqual({ userAgent: "*", allow: "/", disallow: "/pengelola" });
  });

  it("names the sitemap under the base URL (catalog-reach R6.5)", () => {
    expect(robotsRules(BASE)).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: "/pengelola" },
      sitemap: `${BASE}/sitemap.xml`,
    });
  });

  it("reads the base URL at request time in app/robots.ts", () => {
    const source = readFileSync(path.join(webRoot, "app/robots.ts"), "utf8");
    expect(source).toMatch(/await connection\(\);\s*return robotsRules\(getConfig\(\)\.publicBaseUrl\);/);
  });
});
