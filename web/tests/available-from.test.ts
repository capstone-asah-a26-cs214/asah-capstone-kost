import { describe, expect, it } from "vitest";
import {
  addCalendarMonths,
  availableFromRange,
  availableFromRangeMessage,
  availableFromShortText,
  availableFromText,
  effectiveAvailableFrom,
  formatAvailableFrom,
  isCalendarDate,
  isExpiredAvailableFrom,
  isInAvailableFromRange,
  NO_BREAK_SPACE,
  savedAvailableFromText,
} from "@/lib/available-from";
import { setRoomStatusActionSchema } from "@/lib/schemas/room";

// catalog-reach task 2 (R2.6-R2.8, R3.3; CR2, CR12): the date rule shared
// by the panel, the repository, the public pages, and the dashboard.

describe("isCalendarDate (R2.6)", () => {
  it.each(["2027-01-12", "2028-02-29", "2026-12-31"])("accepts %s", (date) => {
    expect(isCalendarDate(date)).toBe(true);
  });

  it.each(["2027-02-29", "2027-13-01", "2027-1-12", "12-01-2027", "2027-01-12T00:00", "", null, 20270112])(
    "refuses %s",
    (date) => {
      expect(isCalendarDate(date)).toBe(false);
    },
  );
});

describe("the six-month range (R2.7, CR2)", () => {
  it("adds calendar months and clamps to the last day of the month", () => {
    expect(addCalendarMonths("2026-12-05", 6)).toBe("2027-06-05");
    expect(addCalendarMonths("2026-08-31", 6)).toBe("2027-02-28");
    expect(addCalendarMonths("2027-08-31", 6)).toBe("2028-02-29");
    expect(addCalendarMonths("2026-07-15", 6)).toBe("2027-01-15");
  });

  it("runs from today to today plus six months, both ends included", () => {
    expect(availableFromRange("2026-12-05")).toEqual({ min: "2026-12-05", max: "2027-06-05" });
    expect(isInAvailableFromRange("2026-12-05", "2026-12-05")).toBe(true);
    expect(isInAvailableFromRange("2027-06-05", "2026-12-05")).toBe(true);
    expect(isInAvailableFromRange("2026-12-04", "2026-12-05")).toBe(false);
    expect(isInAvailableFromRange("2027-06-06", "2026-12-05")).toBe(false);
    expect(isInAvailableFromRange("2027-02-30", "2026-12-05")).toBe(false);
  });

  it("names the range in the message", () => {
    expect(availableFromRangeMessage("2026-12-05")).toBe(
      "Tanggal tersedia harus antara 5 Desember 2026 dan 5 Juni 2027.",
    );
  });
});

describe("the date in effect (R3.2, R3.3)", () => {
  const today = "2026-12-05";
  const occupied = { status: "occupied", statusSource: "manager", availableFrom: "2027-01-12" };

  it("keeps the date of an occupied room with a real status from today on", () => {
    expect(effectiveAvailableFrom(occupied, today)).toBe("2027-01-12");
    expect(effectiveAvailableFrom({ ...occupied, availableFrom: today }, today)).toBe(today);
  });

  it.each([
    ["a past date", { ...occupied, availableFrom: "2026-12-04" }],
    ["an available room", { ...occupied, status: "available" }],
    ["an unconfirmed room", { ...occupied, status: "unconfirmed" }],
    ["a simulated status", { ...occupied, statusSource: "simulated" }],
    ["no date", { ...occupied, availableFrom: null }],
    ["a broken date", { ...occupied, availableFrom: "2027-02-30" }],
  ])("gives null for %s", (_, room) => {
    expect(effectiveAvailableFrom(room, today)).toBeNull();
  });

  it("calls only a passed date of an occupied, real room expired (R3.4)", () => {
    expect(isExpiredAvailableFrom({ ...occupied, availableFrom: "2026-12-04" }, today)).toBe(true);
    expect(isExpiredAvailableFrom(occupied, today)).toBe(false);
    expect(isExpiredAvailableFrom({ ...occupied, availableFrom: today }, today)).toBe(false);
    expect(isExpiredAvailableFrom({ ...occupied, status: "available", availableFrom: "2026-01-01" }, today)).toBe(
      false,
    );
    expect(
      isExpiredAvailableFrom({ ...occupied, statusSource: "simulated", availableFrom: "2026-01-01" }, today),
    ).toBe(false);
  });
});

describe("the text (R3.1, CR12)", () => {
  it("writes the long date on the room page and a short one with the year on a card", () => {
    expect(formatAvailableFrom("2027-01-12")).toBe("12 Januari 2027");
    expect(availableFromText("2027-01-12")).toBe("Tersedia mulai 12 Januari 2027");
    expect(availableFromShortText("2027-01-12")).toBe(`Tersedia mulai 12${NO_BREAK_SPACE}Jan 2027`);
    expect(NO_BREAK_SPACE.charCodeAt(0)).toBe(0xa0);
  });

  it("keeps the month name as written in the panel's success message", () => {
    expect(savedAvailableFromText("2027-01-12")).toBe("tersedia mulai 12 Januari 2027");
  });

  it("reads the date as a calendar day, whatever the time zone of the process", () => {
    expect(formatAvailableFrom("2027-03-01")).toBe("1 Maret 2027");
    expect(formatAvailableFrom("2026-12-31")).toBe("31 Desember 2026");
  });
});

describe("setRoomStatusActionSchema (R2.6, R2.8)", () => {
  it("accepts a date with occupied, and no date or null with any status", () => {
    const parse = (input: unknown) => setRoomStatusActionSchema.safeParse(input).success;
    expect(parse({ code: "A-1", status: "occupied", availableFrom: "2027-01-12" })).toBe(true);
    expect(parse({ code: "A-1", status: "available" })).toBe(true);
    expect(parse({ code: "A-1", status: "available", availableFrom: null })).toBe(true);
  });

  it("refuses a date with another status, with the message for that field", () => {
    const result = setRoomStatusActionSchema.safeParse({
      code: "A-1",
      status: "available",
      availableFrom: "2027-01-12",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["availableFrom"]);
    expect(result.error?.issues[0]?.message).toBe("Tanggal tersedia hanya boleh diisi untuk kamar berstatus terisi.");
  });

  it.each(["2027-02-30", "12/01/2027", 20270112])("refuses the date %s", (date) => {
    const result = setRoomStatusActionSchema.safeParse({ code: "A-1", status: "occupied", availableFrom: date });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      "Tanggal tersedia harus berupa tanggal yang sah (tahun-bulan-tanggal).",
    );
  });
});
