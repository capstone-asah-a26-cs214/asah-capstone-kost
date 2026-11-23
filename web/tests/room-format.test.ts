import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { formatWibDateTime, photoAltText, ROOM_STATUS_LABELS } from "@/lib/room-format";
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
