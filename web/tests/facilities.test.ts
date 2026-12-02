import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  FACILITY_KEYS,
  FACILITY_OPTIONS,
  facilityLabel,
  inStandardOrder,
  isAirConditioningText,
  toAdminFacilities,
  toPublicFacilities,
} from "@/lib/schemas/facilities";
import { webRoot } from "./helpers/repo-files";

// room-management task 1: the standard facility list and the public text of
// a room's facilities (R11.1, R11.4, R11.8, R11.9; design K9, K11; KP6).

const LABELS = FACILITY_OPTIONS.map((option) => option.label);

describe("the standard facility list [asumsi] (R11.1)", () => {
  it("holds the starting list of the design, in its order", () => {
    expect(FACILITY_OPTIONS).toEqual([
      { key: "bed", label: "Kasur" },
      { key: "wardrobe", label: "Lemari" },
      { key: "desk", label: "Meja belajar" },
      { key: "chair", label: "Kursi" },
      { key: "private_bathroom", label: "Kamar mandi dalam" },
      { key: "fan", label: "Kipas angin" },
      { key: "wifi", label: "Wi-Fi" },
      { key: "hot_water", label: "Air panas" },
      { key: "tv", label: "TV" },
      { key: "shower", label: "Shower" },
      { key: "sitting_toilet", label: "Kloset duduk" },
    ]);
    expect(FACILITY_KEYS).toEqual(FACILITY_OPTIONS.map((option) => option.key));
  });

  it("has no key or label for air conditioning, which is hasAc (R11.9)", () => {
    for (const option of FACILITY_OPTIONS) {
      expect(isAirConditioningText(option.key), option.key).toBe(false);
      expect(option.key).not.toMatch(/^ac$|^air_?con|condition/i);
      expect(option.label).not.toMatch(/\bAC\b/i);
    }
  });

  it("has keys and labels that are each used once", () => {
    expect(new Set(FACILITY_KEYS).size).toBe(FACILITY_KEYS.length);
    expect(new Set(LABELS).size).toBe(LABELS.length);
  });

  it("lives in a module that imports nothing from lib/server", () => {
    const source = readFileSync(path.join(webRoot, "lib", "schemas", "facilities.ts"), "utf8");
    expect(source).not.toMatch(/^\s*import\b/m);
  });
});

describe("isAirConditioningText (K11)", () => {
  it.each(["AC", "ac", "Ac", " AC ", "\tac\n"])("counts %j as air conditioning", (text) => {
    expect(isAirConditioningText(text)).toBe(true);
  });

  it.each(["", "A C", "ACC", "AC portabel", "Jacket", "Rak"])("does not count %j", (text) => {
    expect(isAirConditioningText(text)).toBe(false);
  });
});

describe("toAdminFacilities (task 2, K9)", () => {
  it("gives keys in the order of the list and the other facilities as stored", () => {
    expect(toAdminFacilities(["wifi", "bed"], ["Rak buku"])).toEqual({
      facilities: ["bed", "wifi"],
      otherFacilities: ["Rak buku"],
    });
  });

  it("reads the texts of an old document as other facilities, without AC", () => {
    expect(toAdminFacilities(["Kasur", "desk", "AC", "Rak sepatu"], undefined)).toEqual({
      facilities: ["desk"],
      otherFacilities: ["Kasur", "Rak sepatu"],
    });
  });

  it("does not fail on a broken document", () => {
    expect(toAdminFacilities(null, "Rak")).toEqual({ facilities: [], otherFacilities: [] });
  });
});

describe("toPublicFacilities (R11.4, KP6)", () => {
  it("gives the labels in the order of the list, then the other facilities in their order", () => {
    expect(toPublicFacilities(["wifi", "bed", "desk"], ["Rak buku", "Cermin"])).toEqual([
      "Kasur",
      "Meja belajar",
      "Wi-Fi",
      "Rak buku",
      "Cermin",
    ]);
    expect(inStandardOrder(["wifi", "bed"])).toEqual(["bed", "wifi"]);
    expect(facilityLabel("private_bathroom")).toBe("Kamar mandi dalam");
  });

  it("gives an empty list for a room without facilities", () => {
    expect(toPublicFacilities([], [])).toEqual([]);
  });

  it("never gives a raw key", () => {
    const all = toPublicFacilities([...FACILITY_KEYS], []);
    expect(all).toEqual(LABELS);
    for (const key of FACILITY_KEYS) expect(all).not.toContain(key);
  });

  it("reads a document from before the change: free text after the labels, no otherFacilities (K9, R11.8)", () => {
    expect(toPublicFacilities(["Kasur", "Lemari", "Meja belajar"], undefined)).toEqual([
      "Kasur",
      "Lemari",
      "Meja belajar",
    ]);
    expect(toPublicFacilities(["Rak sepatu", "bed"], undefined)).toEqual(["Kasur", "Rak sepatu"]);
  });

  it("does not fail on a broken document", () => {
    expect(toPublicFacilities(undefined, undefined)).toEqual([]);
    expect(toPublicFacilities("Kasur", null)).toEqual([]);
    expect(toPublicFacilities([1, null, "", "  ", "bed"], [2, "Rak"])).toEqual(["Kasur", "Rak"]);
  });

  // R11.9: "AC" never appears twice on the public page or in the data for
  // kost-ml, which take AC only from hasAc.
  it.each([
    [["AC"], undefined],
    [["Kasur", "ac", " AC "], undefined],
    [["bed"], ["AC"]],
    [["bed"], ["Rak", "\tAc\n"]],
  ])("drops the text AC from %j and %j (K11)", (facilities, otherFacilities) => {
    const result = toPublicFacilities(facilities, otherFacilities);
    expect(result.filter((text) => isAirConditioningText(text))).toEqual([]);
    expect(result.join(" ")).not.toMatch(/\bac\b/i);
  });
});
