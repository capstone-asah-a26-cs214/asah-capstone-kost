import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  cardStatusDate,
  formatClickPeriod,
  formatWibDate,
  formatWibDateTime,
  formatWibShortDate,
  formatWibShortDateTime,
  isSimulatedRoom,
  photoAltText,
  ROOM_STATUS_LABELS,
  shownStatus,
  statusNote,
  UNCONFIRMED_NOTE,
} from "@/lib/room-format";
import { ROOM_SOURCES, ROOM_STATUSES } from "@/lib/schemas/room";
import { listFiles, webRoot } from "./helpers/repo-files";

// room-management task 4: one default alternative text for room photos
// (R7.10).

describe("photoAltText (R7.10)", () => {
  it("gives the photo's own text when it has one", () => {
    expect(photoAltText("B-01", "Kamar dengan jendela besar")).toBe("Kamar dengan jendela besar");
  });

  it("gives Foto kamar {code} for a photo without text", () => {
    expect(photoAltText("B-01", null)).toBe("Foto kamar B-01");
    expect(photoAltText("CONTOH-01", "")).toBe("Foto kamar CONTOH-01");
  });
});

describe("formatWibDateTime (room-management R1.2, R4.2)", () => {
  it("writes a stored moment as WIB date and time", () => {
    expect(formatWibDateTime("2026-01-01T00:00:00.000Z")).toBe("1 Januari 2026 pukul 07.00 WIB");
    // 17.30 UTC is already the next day in WIB.
    expect(formatWibDateTime("2026-11-23T17:30:00.000Z")).toBe("24 November 2026 pukul 00.30 WIB");
  });

  it("gives null for a missing or unreadable moment", () => {
    expect(formatWibDateTime(null)).toBeNull();
    expect(formatWibDateTime("bukan waktu")).toBeNull();
  });
});

// room-management task 17: the short time of the manager's list (R1.2, K17).
describe("formatWibShortDateTime (room-management R1.2, K17)", () => {
  it("writes a stored moment as a short WIB date and time without the year", () => {
    expect(formatWibShortDateTime("2026-11-23T14:30:00.000Z")).toBe("23 Nov, 21.30");
    // 17.30 UTC is already the next day in WIB, and midnight reads 00.
    expect(formatWibShortDateTime("2026-11-23T17:30:00.000Z")).toBe("24 Nov, 00.30");
    expect(formatWibShortDateTime("2026-08-01T01:05:00.000Z")).toBe("1 Agu, 08.05");
  });

  it("gives null for a missing or unreadable moment", () => {
    expect(formatWibShortDateTime(null)).toBeNull();
    expect(formatWibShortDateTime("bukan waktu")).toBeNull();
  });
});

describe("status labels (room-management R1.4, R4.1, R4.5)", () => {
  it("never write unconfirmed like available", () => {
    expect(ROOM_STATUS_LABELS).toEqual({
      available: "Tersedia",
      occupied: "Terisi",
      unconfirmed: "Belum terkonfirmasi",
    });
    expect(ROOM_STATUS_LABELS.unconfirmed).not.toContain(ROOM_STATUS_LABELS.available);
  });
});

// public-catalog task 3: WIB date and status text (R1.5, R1.11, R2.3, R2.4;
// C4).

describe("formatWibDate (public-catalog R2.3)", () => {
  it("writes the WIB date of a stored moment", () => {
    expect(formatWibDate("2026-11-22T03:00:00.000Z")).toBe("22 November 2026");
  });

  it("moves to the next day at 17.00 UTC, not before", () => {
    expect(formatWibDate("2026-11-22T16:59:59.000Z")).toBe("22 November 2026");
    expect(formatWibDate("2026-11-22T17:00:00.000Z")).toBe("23 November 2026");
  });

  it("gives null for a missing or unreadable moment", () => {
    expect(formatWibDate(null)).toBeNull();
    expect(formatWibDate("")).toBeNull();
    expect(formatWibDate("bukan waktu")).toBeNull();
  });
});

// public-catalog task 9a: the short date of a catalogue card (R1.11, C17;
// owner, 24 November 2026). Day and month are joined by U+00A0 so 360 px cards
// never leave a bare day number at the end of a line.
describe("formatWibShortDate (public-catalog R1.11)", () => {
  it("writes the short WIB date of a stored moment without the year, with U+00A0 between day and month", () => {
    expect(formatWibShortDate("2026-11-23T03:00:00.000Z")).toBe("23\u00A0Nov");
    expect(formatWibShortDate("2026-08-01T01:05:00.000Z")).toBe("1\u00A0Agu");
    expect(formatWibShortDate("2026-05-09T03:00:00.000Z")).toBe("9\u00A0Mei");
    expect(formatWibShortDate("2026-08-28T03:00:00.000Z")).not.toContain(" ");
  });

  it("moves to the next day at 17.00 UTC, not before", () => {
    expect(formatWibShortDate("2026-11-22T16:59:59.000Z")).toBe("22\u00A0Nov");
    expect(formatWibShortDate("2026-11-22T17:00:00.000Z")).toBe("23\u00A0Nov");
  });

  it("gives null for a missing or unreadable moment", () => {
    expect(formatWibShortDate(null)).toBeNull();
    expect(formatWibShortDate("")).toBeNull();
    expect(formatWibShortDate("bukan waktu")).toBeNull();
  });
});

describe("cardStatusDate (public-catalog R1.11, CP1)", () => {
  const when = "2026-11-23T03:00:00.000Z";

  it("gives Diperbarui with the short date for an available or occupied room", () => {
    expect(cardStatusDate("available", when)).toBe("Diperbarui 23\u00A0Nov");
    expect(cardStatusDate("occupied", when)).toBe("Diperbarui 23\u00A0Nov");
  });

  it("gives nothing without a stored time", () => {
    expect(cardStatusDate("available", null)).toBeNull();
    expect(cardStatusDate("occupied", "bukan waktu")).toBeNull();
  });

  it("never gives a date or a note for an unconfirmed room, or a status outside the list", () => {
    expect(cardStatusDate("unconfirmed", when)).toBeNull();
    expect(cardStatusDate("booked", when)).toBeNull();
  });
});

describe("status text (public-catalog R1.5, R1.11, R2.3, R2.4; C4)", () => {
  const when = "2026-11-22T03:00:00.000Z";

  it("writes the update date for an available or occupied room", () => {
    expect(statusNote("available", when)).toBe("Diperbarui 22 November 2026");
    expect(statusNote("occupied", when)).toBe("Diperbarui 22 November 2026");
  });

  it("shows no date when an available or occupied room has no stored time", () => {
    expect(statusNote("available", null)).toBeNull();
    expect(statusNote("occupied", null)).toBeNull();
  });

  it("writes the unconfirmed note and never a date for an unconfirmed room", () => {
    expect(statusNote("unconfirmed", when)).toBe("Ketersediaan belum dikonfirmasi");
    expect(statusNote("unconfirmed", null)).toBe(UNCONFIRMED_NOTE);
  });

  it("reads a status outside the list as unconfirmed, never as available", () => {
    expect(shownStatus("booked")).toBe("unconfirmed");
    expect(shownStatus("")).toBe("unconfirmed");
    expect(statusNote("booked", when)).toBe(UNCONFIRMED_NOTE);
    for (const status of ROOM_STATUSES) expect(shownStatus(status)).toBe(status);
  });

  it("gives every status a label and text that are not empty and differ from each other", () => {
    const labels = ROOM_STATUSES.map((status) => ROOM_STATUS_LABELS[status]);
    const texts = ROOM_STATUSES.map((status) => `${ROOM_STATUS_LABELS[status]} ${statusNote(status, when)}`);
    for (const label of labels) expect(label.trim()).not.toBe("");
    for (const status of ROOM_STATUSES) expect(statusNote(status, when)?.trim()).toBeTruthy();
    expect(new Set(labels).size).toBe(3);
    expect(new Set(texts).size).toBe(3);
  });
});

// room-dashboard task 1 (D2): the one rule for a simulated room, moved from
// the panel's badge component so the dashboard's server module can use it.
describe("isSimulatedRoom (project-foundation 7.5; room-dashboard R1.9)", () => {
  it("is true when the data or the status is simulated, for every pair of sources", () => {
    for (const dataSource of ROOM_SOURCES) {
      for (const statusSource of ROOM_SOURCES) {
        const expected = dataSource === "simulated" || statusSource === "simulated";
        expect(isSimulatedRoom({ dataSource, statusSource }), `${dataSource}/${statusSource}`).toBe(expected);
      }
    }
  });
});

// popular-rooms task 1 (R1.3, Jawaban 4, P2): the period of "Paling banyak
// ditanyakan". The dates are WIB calendar dates from the day module.
describe("formatClickPeriod (popular-rooms R1.3)", () => {
  it("writes the owner's example exactly", () => {
    expect(formatClickPeriod({ start: "2026-10-25", end: "2026-11-23", days: 30 })).toBe(
      "25\u00A0Okt–23\u00A0Nov 2026 (30 hari, WIB)",
    );
  });

  it("writes both years when the period crosses a new year (P2)", () => {
    expect(formatClickPeriod({ start: "2026-12-28", end: "2027-01-26", days: 30 })).toBe(
      "28\u00A0Des 2026–26\u00A0Jan 2027 (30 hari, WIB)",
    );
  });

  it("joins each day and month with U+00A0 and never a plain space", () => {
    const sameYear = formatClickPeriod({ start: "2026-10-26", end: "2026-11-24", days: 30 });
    expect(sameYear).toContain("26\u00A0Okt");
    expect(sameYear).toContain("24\u00A0Nov");
    expect(sameYear).not.toMatch(/\d [A-Z]/);

    const crossYear = formatClickPeriod({ start: "2026-12-28", end: "2027-01-26", days: 30 });
    expect(crossYear).toContain("28\u00A0Des 2026");
    expect(crossYear).toContain("26\u00A0Jan 2027");
    expect(crossYear).not.toMatch(/\d [A-Z]/);
  });

  it("joins the dates with an en dash without spaces", () => {
    const text = formatClickPeriod({ start: "2026-10-25", end: "2026-11-23", days: 30 });
    expect(text).toContain("Okt–23");
    expect(text).not.toMatch(/ –|– |-/);
  });

  describe("in any time zone of the process", () => {
    const originalTz = process.env.TZ;
    afterEach(() => {
      if (originalTz === undefined) delete process.env.TZ;
      else process.env.TZ = originalTz;
    });

    it("keeps the same dates, also west and east of UTC", () => {
      const periods = [
        { start: "2026-10-25", end: "2026-11-23", days: 30 },
        { start: "2026-12-28", end: "2027-01-26", days: 30 },
        { start: "2026-01-01", end: "2026-01-30", days: 30 },
      ];
      const expected = periods.map(formatClickPeriod);
      for (const zone of ["America/Los_Angeles", "Pacific/Kiritimati", "Asia/Jakarta", "UTC"]) {
        process.env.TZ = zone;
        expect(periods.map(formatClickPeriod), zone).toEqual(expected);
      }
      expect(expected[2]).toBe("1\u00A0Jan–30\u00A0Jan 2026 (30 hari, WIB)");
      // The zone change did reach the process.
      process.env.TZ = "America/Los_Angeles";
      expect(new Date("2026-01-01T00:00:00Z").getTimezoneOffset()).toBe(480);
    });
  });
});

describe("the default text has one source (R7.10)", () => {
  // Built from parts, so this file does not hold the text itself.
  const DEFAULT_TEXT = ["Foto", "kamar"].join(" ");

  it("is written only in lib/room-format.ts", () => {
    const files = ["app", "components", "lib"]
      .flatMap((dir) => listFiles(dir))
      .filter((file) => /\.(ts|tsx)$/.test(file));
    expect(files).toEqual(expect.arrayContaining(["lib/room-format.ts", "lib/server/room-metadata.ts"]));
    const holding = files.filter((file) => readFileSync(path.join(webRoot, file), "utf8").includes(DEFAULT_TEXT));
    expect(holding).toEqual(["lib/room-format.ts"]);
  });
});
