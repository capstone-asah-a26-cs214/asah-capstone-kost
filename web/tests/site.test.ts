import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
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
    stubEnv({ KOST_MAP_LAT: "-7.33", KOST_MAP_LNG: "112.79", WHATSAPP_NUMBER: "6280000000000" });
    expect(getSiteInfo()).toEqual({
      name: KOST_NAME,
      address: "Jalan Contoh Nomor 1",
      mapLocation: { lat: -7.33, lng: 112.79 },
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
    stubEnv({ KOST_MAP_LAT: undefined, KOST_MAP_LNG: undefined });
    expect(getSiteInfo()).toMatchObject({ mapLocation: null, whatsappNumber: null });
  });
});
