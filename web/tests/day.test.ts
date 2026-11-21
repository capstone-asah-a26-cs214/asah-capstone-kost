import { afterEach, describe, expect, it } from "vitest";
import { dayWindow, nextWibDayStart, WIB_OFFSET_MS, WINDOW_DAYS, wibDate } from "@/lib/server/day";

// Task 41: requirements 13.12 and 16.8, docs/api-contract.md section 1.5.

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// The date of `day` plus `offset` days, both as YYYY-MM-DD.
function addDays(day: string, offset: number): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + offset * DAY_MS).toISOString().slice(0, 10);
}

function everyUtcDay(year: number): string[] {
  const days: string[] = [];
  for (let time = Date.UTC(year, 0, 1); time < Date.UTC(year + 1, 0, 1); time += DAY_MS) {
    days.push(new Date(time).toISOString().slice(0, 10));
  }
  return days;
}

describe("wibDate: the WIB day changes at 17.00.00 UTC", () => {
  it("keeps the date until 16.59.59.999 UTC and moves on at 17.00.00 UTC", () => {
    expect(wibDate(new Date("2026-11-21T16:59:59.000Z"))).toBe("2026-11-21");
    expect(wibDate(new Date("2026-11-21T16:59:59.999Z"))).toBe("2026-11-21");
    expect(wibDate(new Date("2026-11-21T17:00:00.000Z"))).toBe("2026-11-22");
    expect(wibDate(new Date("2026-11-21T17:00:00.001Z"))).toBe("2026-11-22");
    // 00.00 WIB is 17.00 UTC of the day before.
    expect(wibDate(new Date("2026-11-22T00:00:00+07:00"))).toBe("2026-11-22");
    expect(wibDate(new Date("2026-11-21T23:59:59.999+07:00"))).toBe("2026-11-21");
  });

  it.each([2026, 2027, 2028])("does so on every day of %i", (year) => {
    const days = everyUtcDay(year);
    expect(days).toHaveLength(year === 2028 ? 366 : 365);
    for (const day of days) {
      expect(wibDate(new Date(`${day}T16:59:59.999Z`))).toBe(day);
      expect(wibDate(new Date(`${day}T17:00:00.000Z`))).toBe(addDays(day, 1));
    }
  });

  it("crosses a year and a leap day", () => {
    expect(wibDate(new Date("2026-12-31T16:59:59Z"))).toBe("2026-12-31");
    expect(wibDate(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
    expect(wibDate(new Date("2028-02-28T17:00:00Z"))).toBe("2028-02-29");
    expect(wibDate(new Date("2028-02-29T17:00:00Z"))).toBe("2028-03-01");
    expect(wibDate(new Date("2027-02-28T17:00:00Z"))).toBe("2027-03-01");
  });

  it("gives a new key when the WIB day changes, so a daily count starts from zero (13.12)", () => {
    const before = wibDate(new Date("2026-11-21T16:59:59.999Z"));
    const after = wibDate(new Date("2026-11-21T17:00:00.000Z"));
    expect(after).not.toBe(before);
    expect(after > before).toBe(true);
  });

  it("refuses an invalid date instead of writing a key like NaN", () => {
    expect(() => wibDate(new Date("not a date"))).toThrow(RangeError);
  });
});

describe("wibDate: no daylight saving time", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it("is always UTC+7 (WIB_OFFSET_MS)", () => {
    expect(WIB_OFFSET_MS).toBe(7 * HOUR_MS);
  });

  it("agrees with the Asia/Jakarta time zone at every hour of 2026 to 2028", () => {
    const jakarta = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    let checked = 0;
    for (let time = Date.UTC(2026, 0, 1); time < Date.UTC(2029, 0, 1); time += HOUR_MS) {
      const moment = new Date(time);
      expect(wibDate(moment)).toBe(jakarta.format(moment));
      checked += 1;
    }
    expect(checked).toBe((365 + 365 + 366) * 24);
  });

  it("does not follow the time zone of the process, even one with daylight saving", () => {
    const moments = [
      "2026-03-29T00:30:00Z", // Europe changes to summer time at 01.00 UTC
      "2026-03-29T16:59:59Z",
      "2026-03-29T17:00:00Z",
      "2026-10-25T00:30:00Z", // and back at 01.00 UTC
      "2026-10-25T17:00:00Z",
      "2026-11-21T16:59:59.999Z",
      "2026-11-21T17:00:00Z",
    ].map((value) => new Date(value));
    const expected = moments.map((moment) => wibDate(moment));

    for (const zone of ["Europe/Amsterdam", "America/New_York", "Australia/Lord_Howe", "UTC"]) {
      process.env.TZ = zone;
      expect(moments.map((moment) => wibDate(moment))).toEqual(expected);
    }
    // The zone change did reach the process: local offsets differ.
    process.env.TZ = "Europe/Amsterdam";
    const summer = new Date("2026-07-01T00:00:00Z").getTimezoneOffset();
    const winter = new Date("2026-01-01T00:00:00Z").getTimezoneOffset();
    expect(summer).not.toBe(winter);
  });
});

describe("dayWindow: today and the 29 days before it (16.8)", () => {
  it(`has ${WINDOW_DAYS} distinct dates, oldest first, ending today`, () => {
    const window = dayWindow(new Date("2026-11-21T10:00:00Z"));
    expect(WINDOW_DAYS).toBe(30);
    expect(window.days).toHaveLength(30);
    expect(new Set(window.days).size).toBe(30);
    expect(window.days[0]).toBe(window.start);
    expect(window.days[29]).toBe(window.end);
    for (let index = 1; index < window.days.length; index += 1) {
      expect(window.days[index]).toBe(addDays(window.days[index - 1], 1));
    }
  });

  it("moves by one day at 17.00.00 UTC, at both ends", () => {
    expect(dayWindow(new Date("2026-11-21T16:59:59.999Z"))).toMatchObject({
      start: "2026-10-23",
      end: "2026-11-21",
    });
    const next = dayWindow(new Date("2026-11-21T17:00:00.000Z"));
    expect(next).toMatchObject({ start: "2026-10-24", end: "2026-11-22" });
    // The day that leaves the window is no longer in it; the new day is.
    expect(next.days).not.toContain("2026-10-23");
    expect(next.days).toContain("2026-11-22");
  });

  it("crosses a month, a year, and a leap day", () => {
    expect(dayWindow(new Date("2027-01-10T05:00:00Z"))).toMatchObject({
      start: "2026-12-12",
      end: "2027-01-10",
    });
    const leap = dayWindow(new Date("2028-03-10T05:00:00Z"));
    expect(leap).toMatchObject({ start: "2028-02-10", end: "2028-03-10" });
    expect(leap.days).toContain("2028-02-29");
    expect(dayWindow(new Date("2027-03-10T05:00:00Z")).start).toBe("2027-02-09");
  });

  it("does not follow the time zone of the process", () => {
    const original = process.env.TZ;
    try {
      const moment = new Date("2026-03-29T17:00:00Z");
      const expected = dayWindow(moment);
      for (const zone of ["Europe/Amsterdam", "America/New_York", "Pacific/Kiritimati"]) {
        process.env.TZ = zone;
        expect(dayWindow(moment)).toEqual(expected);
      }
      expect(expected).toMatchObject({ start: "2026-03-01", end: "2026-03-30" });
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});

describe("nextWibDayStart: the start of the next WIB day (task 45, T49)", () => {
  it("is 17.00.00 UTC of the WIB date", () => {
    expect(nextWibDayStart(new Date("2026-11-21T05:00:00.000Z")).toISOString()).toBe("2026-11-21T17:00:00.000Z");
    expect(nextWibDayStart(new Date("2026-11-21T16:59:59.999Z")).toISOString()).toBe("2026-11-21T17:00:00.000Z");
    expect(nextWibDayStart(new Date("2026-11-21T17:00:00.000Z")).toISOString()).toBe("2026-11-22T17:00:00.000Z");
    expect(nextWibDayStart(new Date("2026-12-31T17:00:00.000Z")).toISOString()).toBe("2027-01-01T17:00:00.000Z");
    expect(nextWibDayStart(new Date("2028-02-28T17:00:00.000Z")).toISOString()).toBe("2028-02-29T17:00:00.000Z");
  });

  it("is the first moment whose WIB date is the next day, on every day of 2026 to 2028", () => {
    for (const year of [2026, 2027, 2028]) {
      for (const day of everyUtcDay(year)) {
        const now = new Date(`${day}T05:00:00.000Z`);
        const next = nextWibDayStart(now);
        expect(wibDate(new Date(next.getTime() - 1)), day).toBe(day);
        expect(wibDate(next), day).toBe(addDays(day, 1));
        expect(next.getTime() - now.getTime()).toBeLessThanOrEqual(DAY_MS);
      }
    }
  });

  it("refuses an invalid date", () => {
    expect(() => nextWibDayStart(new Date(Number.NaN))).toThrow(RangeError);
  });
});
