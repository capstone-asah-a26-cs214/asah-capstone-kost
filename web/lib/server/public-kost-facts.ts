import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import type { KostGender, StoredKostProfile } from "@/lib/schemas/kost-profile";
import { getKostProfile } from "./kost-profile";

// The two fields of siteSettings/kostProfile that the public catalogue shows
// (spec public-refresh R1; owner decision of 9 December 2026): the gender in
// the H1 and whether electricity is included in the room price. No other
// field of the profile ever leaves this module.

export type PublicKostFacts = {
  gender: KostGender | null;
  electricityIncluded: boolean;
};

export const NO_PUBLIC_KOST_FACTS: PublicKostFacts = { gender: null, electricityIncluded: false };

export function toPublicKostFacts(profile: StoredKostProfile | null): PublicKostFacts {
  if (profile === null) return NO_PUBLIC_KOST_FACTS;
  return {
    gender: profile.gender,
    electricityIncluded: profile.electricityIncluded === "termasuk",
  };
}

// R1.3, R1.4: a profile that is missing or cannot be read shows nothing of
// it; the page never fails because of it.
export async function readPublicKostFacts(): Promise<PublicKostFacts> {
  try {
    return toPublicKostFacts(await getKostProfile());
  } catch (error) {
    console.error(`Kost profile not read for the catalogue (${error instanceof Error ? error.name : typeof error}).`);
    return NO_PUBLIC_KOST_FACTS;
  }
}

// Request-scoped, never cached across requests, like loadPublicRooms.
export const loadPublicKostFacts = cache(async (): Promise<PublicKostFacts> => {
  await connection();
  return readPublicKostFacts();
});
