import type { KostGender } from "@/lib/schemas/kost-profile";

// Texts of the catalogue opening (spec public-refresh R1). Pure module, so the
// server components and the tests share it.

// public-refresh R1.1, R1.3: the H1 follows the kost profile gender. A mixed
// kost, a missing profile, or a profile that cannot be read all give the
// general title; the kind of kost is never guessed.
export const HERO_TITLE_GENERAL = "Kost dekat kampus UPN Surabaya";

export function heroTitle(gender: KostGender | null): string {
  if (gender === "putra") return "Kost putra dekat kampus UPN Surabaya";
  if (gender === "putri") return "Kost putri dekat kampus UPN Surabaya";
  return HERO_TITLE_GENERAL;
}

// R1.1a: at most 20 words.
export const HERO_DESCRIPTION =
  "Cek foto, harga bulanan, fasilitas, dan status setiap kamar sebelum datang atau menghubungi pengelola.";

// R1.2: shown only when electricityIncluded is "termasuk". The note on the
// extra charge for high-wattage appliances lives on /biaya-dan-aturan, reached
// through the one link of this fact (R1.5, answer Q3).
export const ELECTRICITY_FACT_TEXT = "Listrik termasuk harga kamar";

// public-figma-v4 R6 (design.md 6.2): the label of the starting price.
export const STARTING_PRICE_LABEL = "Mulai dari";
export const STARTING_PRICE_UNIT = "/bln";
