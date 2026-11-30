import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getSiteInfo, KOST_NAME, SITE_DESCRIPTION, siteMetadata } from "@/lib/server/site";
import { webRoot } from "./helpers/repo-files";

// Task 14: requirement 18.11. Fake values only; none is the kost's real
// address, map point, or WhatsApp number.

const requiredEnv = {
  PUBLIC_BASE_URL: "https://kost.example.test",
  GOOGLE_CLOUD_PROJECT: "demo-kost-site",
  FIREBASE_WEB_API_KEY: "fake-web-key",
  FIREBASE_AUTH_DOMAIN: "demo-kost-site.example.test",
  STORAGE_BUCKET: "demo-kost-site-photos",
  KOST_ADDRESS: "Jalan Contoh Nomor 1",
};

function stubEnv(values: Record<string, string | undefined>): void {
  for (const [name, value] of Object.entries({ ...requiredEnv, ...values })) {
    vi.stubEnv(name, value);
  }
  vi.stubEnv("K_SERVICE", undefined);
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("kost name (18.11)", () => {
  it("is one constant", () => {
    expect(KOST_NAME).toBe("Kost Umik Susi");
  });

  it("does not follow environment variables that look like a name setting", () => {
    stubEnv({
      KOST_NAME: "Nama Lain",
      SITE_NAME: "Nama Lain",
      KOST_SITE_NAME: "Nama Lain",
      NEXT_PUBLIC_KOST_NAME: "Nama Lain",
    });
    expect(getSiteInfo().name).toBe(KOST_NAME);
  });

  it("is not read from the environment in the source of lib/server/site.ts", () => {
    const source = readFileSync(path.join(webRoot, "lib", "server", "site.ts"), "utf8");
    expect(source).not.toMatch(/process\.env|import\.meta\.env/);
  });
});

describe("address, map point, and WhatsApp number from the configuration", () => {
  it("passes the configured values through", () => {
    stubEnv({
      KOST_MAP_LAT: "-7.33",
      KOST_MAP_LNG: "112.79",
      KOST_MAPS_URL: "https://maps.app.goo.gl/contohUjiSite",
      KOST_MAPS_EMBED_URL: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0",
      WHATSAPP_NUMBER: "6280000000000",
    });
    expect(getSiteInfo()).toEqual({
      name: KOST_NAME,
      address: "Jalan Contoh Nomor 1",
      mapLocation: { lat: -7.33, lng: 112.79 },
      mapsUrl: "https://maps.app.goo.gl/contohUjiSite",
      mapsEmbedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0",
      whatsappNumber: "6280000000000",
    });
  });

  it("reads the configuration on every call", () => {
    stubEnv({ KOST_ADDRESS: "Alamat pertama" });
    expect(getSiteInfo().address).toBe("Alamat pertama");
    vi.stubEnv("KOST_ADDRESS", "Alamat kedua");
    expect(getSiteInfo().address).toBe("Alamat kedua");
  });

  it("has no map point unless both coordinates are set", () => {
    stubEnv({ KOST_MAP_LAT: "-7.33", KOST_MAP_LNG: undefined, WHATSAPP_NUMBER: undefined });
    expect(getSiteInfo().mapLocation).toBeNull();
    stubEnv({ KOST_MAP_LAT: undefined, KOST_MAP_LNG: "112.79" });
    expect(getSiteInfo().mapLocation).toBeNull();
    stubEnv({ KOST_MAP_LAT: undefined, KOST_MAP_LNG: undefined, KOST_MAPS_URL: undefined, KOST_MAPS_EMBED_URL: undefined });
    expect(getSiteInfo()).toMatchObject({
      mapLocation: null,
      mapsUrl: null,
      mapsEmbedUrl: null,
      whatsappNumber: null,
    });
  });
});

describe("root metadata with metadataBase (18.12)", () => {
  const bases = [
    "https://kost.example.test",
    "https://kost-dua.example.test",
    "http://localhost:3000",
    "https://contoh.example.test/katalog",
  ];

  it.each(bases)("sets metadataBase to %s", (base) => {
    const metadata = siteMetadata(base);
    expect(metadata.metadataBase).toBeInstanceOf(URL);
    expect((metadata.metadataBase as URL).href).toBe(`${base}/`);
  });

  it.each(bases)("makes the fallback preview image a full URL under %s", (base) => {
    const metadataBase = siteMetadata(base).metadataBase as URL;
    // Next.js joins a relative metadata URL onto metadataBase; the fallback
    // image is app/opengraph-image.
    expect(new URL("opengraph-image", metadataBase).href).toBe(`${base}/opengraph-image`);
  });

  it("uses the kost name constant as the title", () => {
    expect(siteMetadata("https://kost.example.test")).toMatchObject({
      title: KOST_NAME,
      description: SITE_DESCRIPTION,
    });
  });
});

describe("root layout reads PUBLIC_BASE_URL at request time (18.12, 2.7)", () => {
  const layout = () => readFileSync(path.join(webRoot, "app", "layout.tsx"), "utf8");

  it("builds its metadata with generateMetadata, not a static object", () => {
    expect(layout()).not.toMatch(/export const metadata\b/);
    expect(layout()).toMatch(/export async function generateMetadata\(/);
    expect(layout()).toMatch(/siteMetadata\(getConfig\(\)\.publicBaseUrl\)/);
  });

  it("waits for the request before reading the configuration", () => {
    const source = layout();
    const body = source.slice(source.indexOf("export async function generateMetadata("));
    expect(body.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(body.indexOf("await connection()")).toBeLessThan(body.indexOf("getConfig()"));
  });

  it("marks every page as rendered at request time inside Suspense", () => {
    expect(layout()).toMatch(/<Suspense>\s*<RequestTime \/>\s*<\/Suspense>/);
  });
});
