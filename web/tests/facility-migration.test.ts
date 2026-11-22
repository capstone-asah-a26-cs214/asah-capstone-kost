import { describe, expect, it } from "vitest";
import { roomUpdateSchema } from "@/lib/schemas/room";
import {
  AC_CONFLICT_REASON,
  type FacilityPlan,
  type FacilityRecord,
  NOT_TEXT_REASON,
  planFacilityMigration,
} from "@/scripts/facility-migration";

// room-management task 3: the plan of `npm run migrate-facilities` (R11.6,
// design "Rencana migrasi", K10, K11, KP7). Rooms are made up.

const record = (facilities: unknown, hasAc = false, otherFacilities?: unknown): FacilityRecord => ({
  code: "M-01",
  facilities,
  otherFacilities,
  hasAc,
});

// What the room holds after the plan is written, as the script writes it.
function applied(before: FacilityRecord, plan: FacilityPlan): FacilityRecord {
  if (plan.action !== "update") return before;
  return { ...before, facilities: plan.facilities, otherFacilities: plan.otherFacilities };
}

describe("planFacilityMigration", () => {
  it("turns CONTOH-01 into bed, wardrobe, desk with no other facilities", () => {
    expect(planFacilityMigration({ ...record(["Kasur", "Lemari", "Meja belajar"]), code: "CONTOH-01" })).toEqual({
      code: "CONTOH-01",
      action: "update",
      facilities: ["bed", "wardrobe", "desk"],
      otherFacilities: [],
    });
  });

  it("matches labels in any case and with spaces around them, and keeps the order of the list", () => {
    expect(planFacilityMigration(record(["  wi-fi", "KASUR ", "kamar Mandi dalam"]))).toMatchObject({
      action: "update",
      facilities: ["bed", "private_bathroom", "wifi"],
      otherFacilities: [],
    });
  });

  it("keeps other texts as other facilities, trimmed, in their order", () => {
    expect(planFacilityMigration(record(["Rak sepatu", "Kasur", " Cermin "]))).toMatchObject({
      facilities: ["bed"],
      otherFacilities: ["Rak sepatu", "Cermin"],
    });
  });

  it("drops duplicates, of labels and of other texts", () => {
    expect(planFacilityMigration(record(["Kasur", "kasur", "bed", "Rak", "rak", "Rak "]))).toMatchObject({
      facilities: ["bed"],
      otherFacilities: ["Rak"],
    });
  });

  it("drops empty texts", () => {
    expect(planFacilityMigration(record(["", "  ", "Lemari"]))).toMatchObject({
      facilities: ["wardrobe"],
      otherFacilities: [],
    });
  });

  it("drops the text AC when the room has AC (K11)", () => {
    expect(planFacilityMigration(record(["Kasur", "AC", " ac "], true))).toEqual({
      code: "M-01",
      action: "update",
      facilities: ["bed"],
      otherFacilities: [],
    });
  });

  it("skips a room that writes AC but is stored without AC, as a conflict, without touching hasAc (K11)", () => {
    for (const hasAc of [false, undefined, "true"]) {
      expect(planFacilityMigration({ ...record(["Kasur", "AC"]), hasAc })).toEqual({
        code: "M-01",
        action: "conflict",
        reason: AC_CONFLICT_REASON,
      });
    }
  });

  it("skips a room whose facilities hold something that is not text, as a conflict", () => {
    expect(planFacilityMigration(record(["Kasur", 7]))).toEqual({ code: "M-01", action: "conflict", reason: NOT_TEXT_REASON });
  });

  it("skips a room already in the new shape", () => {
    expect(planFacilityMigration(record(["bed", "desk"], false, ["Rak"]))).toEqual({ code: "M-01", action: "skip" });
    expect(planFacilityMigration(record([], false, []))).toEqual({ code: "M-01", action: "skip" });
  });

  it("moves a room without facilities, or with keys but no otherFacilities, to the new shape", () => {
    expect(planFacilityMigration(record(undefined))).toMatchObject({ action: "update", facilities: [], otherFacilities: [] });
    expect(planFacilityMigration(record(["desk", "bed"]))).toMatchObject({
      action: "update",
      facilities: ["bed", "desk"],
      otherFacilities: [],
    });
  });

  it("gives a result that the repository accepts", () => {
    const plan = planFacilityMigration(record(["Kasur", "Rak sepatu", "AC"], true));
    if (plan.action !== "update") throw new Error("expected an update");
    expect(roomUpdateSchema.safeParse({ facilities: plan.facilities, otherFacilities: plan.otherFacilities }).success).toBe(true);
  });
});

// KP7: running the plan twice is the same as once, and every old text ends
// up exactly once, as a key or as another facility (or dropped as AC).
describe("the plan run twice (KP7)", () => {
  const cases: FacilityRecord[] = [
    record(["Kasur", "Lemari", "Meja belajar"]),
    record(["Rak sepatu", "kasur", "Kasur", "Wi-Fi", " Cermin "]),
    record(["AC", "Kipas angin"], true),
    record(["desk"]),
    record(undefined),
  ];

  it.each(cases)("skips the room on the second run (%j)", (before) => {
    const first = planFacilityMigration(before);
    expect(first.action).toBe("update");
    expect(planFacilityMigration(applied(before, first))).toEqual({ code: before.code, action: "skip" });
  });

  it("keeps every text once", () => {
    const before = record(["Rak sepatu", "Kasur", "Wi-Fi", "Cermin", "Lemari"]);
    const plan = planFacilityMigration(before);
    if (plan.action !== "update") throw new Error("expected an update");
    expect(plan.facilities).toEqual(["bed", "wardrobe", "wifi"]);
    expect(plan.otherFacilities).toEqual(["Rak sepatu", "Cermin"]);
    expect(plan.facilities.length + plan.otherFacilities.length).toBe(5);
  });
});
