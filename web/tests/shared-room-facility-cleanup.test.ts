import { describe, expect, it } from "vitest";
import {
  NOT_A_LIST_REASON,
  isRemovedEntry,
  planSharedFacilityCleanup,
} from "@/scripts/shared-room-facility-cleanup";

// The plan of `npm run remove-shared-room-facilities` (owner decision,
// 4 December 2026; chatbot-conversation design 12.7). Rooms are made up.

describe("isRemovedEntry", () => {
  it.each(["Parkir", "parkir", "PARKIR", " Parkir ", "Parki", "parki  "])("removes %j", (value) => {
    expect(isRemovedEntry(value)).toBe(true);
  });

  it.each(["Parkir motor", "Parkiran", "Parkir mobil", "Tempat parkir", "Park", "Rak buku", ""])(
    "keeps %j: only an exact match counts",
    (value) => {
      expect(isRemovedEntry(value)).toBe(false);
    },
  );
});

describe("planSharedFacilityCleanup", () => {
  it("removes Parkir and Parki and keeps every other entry in order", () => {
    expect(
      planSharedFacilityCleanup({ code: "M-1", otherFacilities: ["Rak buku", "Parkir", "Parkir motor", "Parki"] }),
    ).toEqual({ code: "M-1", action: "update", removed: ["Parkir", "Parki"], otherFacilities: ["Rak buku", "Parkir motor"] });
  });

  it("skips a room without the entries, so a second run changes nothing", () => {
    expect(planSharedFacilityCleanup({ code: "M-2", otherFacilities: ["Rak buku", "Parkir motor"] })).toEqual({
      code: "M-2",
      action: "skip",
    });
    expect(planSharedFacilityCleanup({ code: "M-3", otherFacilities: [] })).toEqual({ code: "M-3", action: "skip" });
    expect(planSharedFacilityCleanup({ code: "M-4", otherFacilities: undefined })).toEqual({ code: "M-4", action: "skip" });
  });

  it("reports a list that is not text as a conflict", () => {
    expect(planSharedFacilityCleanup({ code: "M-5", otherFacilities: ["Parkir", 3] })).toEqual({
      code: "M-5",
      action: "conflict",
      reason: NOT_A_LIST_REASON,
    });
    expect(planSharedFacilityCleanup({ code: "M-6", otherFacilities: "Parkir" })).toEqual({
      code: "M-6",
      action: "conflict",
      reason: NOT_A_LIST_REASON,
    });
  });
});
