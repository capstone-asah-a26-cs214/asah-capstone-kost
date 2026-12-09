import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { heroTitle } from "@/lib/catalog-hero-text";
import { getDb } from "@/lib/server/firebase";
import { KOST_PROFILE_DOC_ID, saveKostProfile, SITE_SETTINGS_COLLECTION } from "@/lib/server/kost-profile";
import { NO_PUBLIC_KOST_FACTS, readPublicKostFacts } from "@/lib/server/public-kost-facts";
import { clearFirestore, TEST_ENV } from "./helpers";

// Spec public-refresh R1.1–R1.4 against the Firestore emulator: the catalogue
// reads only gender and electricityIncluded from siteSettings/kostProfile.

beforeAll(() => {
  Object.assign(process.env, TEST_ENV);
});

beforeEach(async () => {
  await clearFirestore();
});

const base = {
  sharedFacilities: ["motorcycle_parking"],
  nearestCampus: "UPN_Veteran",
  distNearestCampusKm: 1.5,
};

describe("readPublicKostFacts (emulator)", () => {
  it("gives nothing, and the general H1, before the profile is saved", async () => {
    const facts = await readPublicKostFacts();
    expect(facts).toEqual(NO_PUBLIC_KOST_FACTS);
    expect(heroTitle(facts.gender)).toBe("Kost dekat kampus UPN Surabaya");
  });

  it("reads a men's kost with electricity included", async () => {
    await saveKostProfile({ ...base, gender: "putra", electricityIncluded: "termasuk" });
    const facts = await readPublicKostFacts();
    expect(facts).toEqual({ gender: "putra", electricityIncluded: true });
    expect(heroTitle(facts.gender)).toBe("Kost putra dekat kampus UPN Surabaya");
  });

  it("reads a women's kost without the electricity fact when it is not included or unknown", async () => {
    await saveKostProfile({ ...base, gender: "putri", electricityIncluded: "tidak" });
    expect(await readPublicKostFacts()).toEqual({ gender: "putri", electricityIncluded: false });
    await saveKostProfile({ ...base, gender: "putri", electricityIncluded: "tidak_diketahui" });
    expect(await readPublicKostFacts()).toEqual({ gender: "putri", electricityIncluded: false });
  });

  it("gives the general H1 for a mixed kost", async () => {
    await saveKostProfile({ ...base, gender: "campur", electricityIncluded: "termasuk" });
    const facts = await readPublicKostFacts();
    expect(facts).toEqual({ gender: "campur", electricityIncluded: true });
    expect(heroTitle(facts.gender)).toBe("Kost dekat kampus UPN Surabaya");
  });

  it("does not guess the gender of a stored document with an unknown value", async () => {
    await getDb()
      .collection(SITE_SETTINGS_COLLECTION)
      .doc(KOST_PROFILE_DOC_ID)
      .set({ gender: "lainnya", electricityIncluded: "termasuk", sharedFacilities: [] });
    expect(await readPublicKostFacts()).toEqual(NO_PUBLIC_KOST_FACTS);
  });
});
