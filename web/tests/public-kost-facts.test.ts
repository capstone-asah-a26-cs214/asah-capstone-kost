import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ELECTRICITY_FACT_TEXT,
  HERO_DESCRIPTION,
  HERO_TITLE_GENERAL,
  heroTitle,
} from "@/lib/catalog-hero-text";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";

// Spec public-refresh R1.1, R1.3, R1.4, R1.6: the H1 follows the kost profile
// gender, and only two fields of the profile reach the catalogue.

const getKostProfile = vi.fn<() => Promise<StoredKostProfile | null>>();
vi.mock("@/lib/server/kost-profile", () => ({ getKostProfile: () => getKostProfile() }));

const { NO_PUBLIC_KOST_FACTS, readPublicKostFacts, toPublicKostFacts } = await import(
  "@/lib/server/public-kost-facts"
);

function profile(fields: Partial<StoredKostProfile> = {}): StoredKostProfile {
  return {
    gender: "campur",
    electricityIncluded: "tidak_diketahui",
    sharedFacilities: ["shared_wifi", "motorcycle_parking"],
    nearestCampus: "UPN_Veteran",
    distNearestCampusKm: 1.2,
    officialDataFrom: "2026-12-01",
    updatedAt: "2026-12-08T03:00:00.000Z",
    ...fields,
  };
}

describe("heroTitle (R1.1, R1.3)", () => {
  it("names a kost for men or women when the profile says so", () => {
    expect(heroTitle("putra")).toBe("Kost putra dekat kampus UPN Surabaya");
    expect(heroTitle("putri")).toBe("Kost putri dekat kampus UPN Surabaya");
  });

  it("gives the general title for a mixed kost and for a missing profile", () => {
    expect(heroTitle("campur")).toBe("Kost dekat kampus UPN Surabaya");
    expect(heroTitle(null)).toBe("Kost dekat kampus UPN Surabaya");
    expect(HERO_TITLE_GENERAL).toBe("Kost dekat kampus UPN Surabaya");
  });
});

describe("opening texts (R1.1a, R1.5)", () => {
  it("keeps the paragraph at 20 words or fewer", () => {
    expect(HERO_DESCRIPTION.split(/\s+/).length).toBeLessThanOrEqual(20);
  });

  it("states only that electricity is included, never a charge", () => {
    expect(ELECTRICITY_FACT_TEXT).toBe("Listrik termasuk harga kamar");
    expect(`${ELECTRICITY_FACT_TEXT} ${HERO_DESCRIPTION}`).not.toMatch(/biaya|watt|setrika|tambahan/i);
  });
});

describe("toPublicKostFacts (R1.2, R1.4, R1.6)", () => {
  it("passes only the gender and whether electricity is included", () => {
    const facts = toPublicKostFacts(profile({ gender: "putri", electricityIncluded: "termasuk" }));
    expect(facts).toEqual({ gender: "putri", electricityIncluded: true });
    expect(Object.keys(facts).sort()).toEqual(["electricityIncluded", "gender"]);
  });

  it("shows no electricity fact unless it is 'termasuk'", () => {
    expect(toPublicKostFacts(profile({ electricityIncluded: "tidak" })).electricityIncluded).toBe(false);
    expect(toPublicKostFacts(profile({ electricityIncluded: "tidak_diketahui" })).electricityIncluded).toBe(false);
  });

  it("gives nothing for a missing profile", () => {
    expect(toPublicKostFacts(null)).toEqual(NO_PUBLIC_KOST_FACTS);
    expect(NO_PUBLIC_KOST_FACTS).toEqual({ gender: null, electricityIncluded: false });
  });
});

describe("readPublicKostFacts (R1.3, R1.4)", () => {
  beforeEach(() => {
    getKostProfile.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("reads the stored profile", async () => {
    getKostProfile.mockResolvedValue(profile({ gender: "putra", electricityIncluded: "termasuk" }));
    await expect(readPublicKostFacts()).resolves.toEqual({ gender: "putra", electricityIncluded: true });
  });

  it("gives nothing when the profile was never saved", async () => {
    getKostProfile.mockResolvedValue(null);
    await expect(readPublicKostFacts()).resolves.toEqual(NO_PUBLIC_KOST_FACTS);
  });

  it("gives nothing, and logs without details, when Firestore fails", async () => {
    getKostProfile.mockRejectedValue(new Error("unavailable: secret detail"));
    await expect(readPublicKostFacts()).resolves.toEqual(NO_PUBLIC_KOST_FACTS);
    expect(console.error).toHaveBeenCalledWith("Kost profile not read for the catalogue (Error).");
  });
});
