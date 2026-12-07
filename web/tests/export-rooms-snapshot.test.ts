import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  INDICATOR_COVERAGE_HEADER,
  PROFILE_SNAPSHOT_HEADER,
  ROOM_SNAPSHOT_HEADER,
  type SnapshotRoom,
  indicatorCoverageRows,
  profileSnapshotRows,
  snapshotFileNames,
  snapshotRoomRows,
  toCsv,
  wibDayOf,
} from "../scripts/rooms-snapshot";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// Spec room-data-analysis Revisi 2, Requirement 7 (RA13): the read-only
// snapshot export. Made-up rooms only.

function room(code: string, fields: Partial<SnapshotRoom> = {}): SnapshotRoom {
  return {
    code,
    houseLocation: "back",
    hasAc: false,
    facilities: ["bed", "wardrobe"],
    otherFacilities: [],
    roomLengthM: 3,
    roomWidthM: 3.5,
    monthlyPrice: 650000,
    status: "available",
    statusSource: "manager",
    dataSource: "manager",
    verificationStatus: "verified",
    isActive: true,
    updatedAt: "2026-12-06T03:00:00.000Z",
    ...fields,
  };
}

describe("snapshotRoomRows", () => {
  it("keeps active, verified, non-simulated rooms, ordered by code, with the fixed columns", () => {
    const rows = snapshotRoomRows([
      room("B-2", { houseLocation: "front", hasAc: true, facilities: ["private_bathroom", "bed"], status: "occupied" }),
      room("A-1"),
      room("D-1", { verificationStatus: "draft" }),
      room("D-2", { isActive: false }),
      room("S-1", { dataSource: "simulated" }),
    ]);
    expect(rows.map((row) => row[0])).toEqual(["A-1", "B-2"]);
    expect(rows[0]).toEqual([
      "A-1",
      "belakang",
      "tidak",
      "luar",
      "3",
      "3.5",
      "10.5",
      "650000",
      "tersedia",
      "tidak",
      "Kasur;Lemari",
      "2026-12-06T03:00:00.000Z",
    ]);
    expect(rows[1].slice(1, 4)).toEqual(["depan", "ya", "dalam"]);
    expect(rows[1][8]).toBe("terisi");
    expect(rows.every((row) => row.length === ROOM_SNAPSHOT_HEADER.length)).toBe(true);
  });

  it("leaves size and price empty when missing, and marks a simulated status", () => {
    const [row] = snapshotRoomRows([
      room("A-1", { roomWidthM: null, monthlyPrice: null, status: "unconfirmed", statusSource: "simulated" }),
    ]);
    expect(row.slice(4, 10)).toEqual(["", "", "", "", "belum_terkonfirmasi", "ya"]);
  });

  it("writes no other field of a room", () => {
    const withExtra = { ...room("A-1", { otherFacilities: ["Rak sepatu"] }), name: "Nama rahasia", photos: [{ id: "x" }] };
    const text = toCsv(ROOM_SNAPSHOT_HEADER, snapshotRoomRows([withExtra]));
    expect(text).not.toContain("Nama rahasia");
    expect(text).toContain("Kasur;Lemari;Rak sepatu");
  });
});

describe("profileSnapshotRows", () => {
  it("lists the 11 shared facilities and the electricity status", () => {
    const rows = profileSnapshotRows({ sharedFacilities: ["cctv", "motorcycle_parking"], electricityIncluded: "tidak" });
    expect(rows).toHaveLength(12);
    expect(rows.find((row) => row[0] === "cctv")?.[2]).toBe("ya");
    expect(rows.find((row) => row[0] === "car_parking")?.[2]).toBe("tidak");
    expect(rows[11]).toEqual(["listrik_termasuk_harga", "Listrik termasuk harga kamar", "tidak"]);
    expect(rows.every((row) => row.length === PROFILE_SNAPSHOT_HEADER.length)).toBe(true);
  });

  it("reads a profile never saved as nothing ticked and unknown electricity", () => {
    const rows = profileSnapshotRows(null);
    expect(rows.slice(0, 11).every((row) => row[2] === "tidak")).toBe(true);
    expect(rows[11][2]).toBe("tidak_diketahui");
  });
});

describe("indicatorCoverageRows", () => {
  it("counts days with data and totals, per source and overall", () => {
    const rows = indicatorCoverageRows(
      [
        { day: "2026-12-05", sources: { langsung: 3, poster: 1 } },
        { day: "2026-12-06", sources: { langsung: 2 } },
      ],
      [{ day: "2026-12-06", bySource: { tautan: 1 } }],
      [{ day: "2026-12-04" }, { day: "2026-12-04" }, { day: "2026-12-06" }],
      [
        { kind: "status", at: "2026-12-05T18:00:00.000Z", isSimulated: false },
        { kind: "status", at: "2026-12-05T01:00:00.000Z", isSimulated: true },
        { kind: "created", at: "2026-12-05T01:00:00.000Z", isSimulated: false },
      ],
    );
    const find = (kind: string, source: string) => rows.find((row) => row[0] === kind && row[1] === source);
    expect(find("kunjungan", "langsung")).toEqual(["kunjungan", "langsung", "2", "2026-12-05", "2026-12-06", "5"]);
    expect(find("kunjungan", "poster")).toEqual(["kunjungan", "poster", "1", "2026-12-05", "2026-12-05", "1"]);
    expect(find("kunjungan", "bagikan")).toEqual(["kunjungan", "bagikan", "0", "", "", "0"]);
    expect(find("kunjungan", "semua")).toEqual(["kunjungan", "semua", "2", "2026-12-05", "2026-12-06", "6"]);
    expect(find("klik_whatsapp", "semua")).toEqual(["klik_whatsapp", "semua", "1", "2026-12-06", "2026-12-06", "1"]);
    expect(find("chat_30_hari", "semua")).toEqual(["chat_30_hari", "semua", "2", "2026-12-04", "2026-12-06", "3"]);
    // 18.00 UTC on 5 December is 6 December in WIB.
    expect(find("riwayat_status", "semua")).toEqual(["riwayat_status", "semua", "1", "2026-12-06", "2026-12-06", "1"]);
    expect(rows).toHaveLength(12);
    expect(rows.every((row) => row.length === INDICATOR_COVERAGE_HEADER.length)).toBe(true);
  });

  it("converts a moment to its WIB day", () => {
    expect(wibDayOf("2026-12-06T16:59:59.000Z")).toBe("2026-12-06");
    expect(wibDayOf("2026-12-06T17:00:00.000Z")).toBe("2026-12-07");
  });
});

describe("toCsv and file names", () => {
  it("quotes cells with commas or quotes, uses LF, and ends with a line end", () => {
    expect(toCsv(["a", "b"], [["x,y", 'kata "kutip"']])).toBe('a,b\n"x,y","kata ""kutip"""\n');
  });

  it("names the three files with the date", () => {
    expect(snapshotFileNames("2026-12-07")).toEqual({
      rooms: "rooms-snapshot-2026-12-07.csv",
      profile: "kost-profile-snapshot-2026-12-07.csv",
      indicators: "indicator-coverage-2026-12-07.csv",
    });
  });
});

describe("scripts/export-rooms-snapshot.ts (Requirement 7.4-7.6)", () => {
  const source = ["scripts/export-rooms-snapshot.ts", "scripts/rooms-snapshot.ts"]
    .map((file) => stripComments(readFileSync(path.join(webRoot, file), "utf8")))
    .join("\n");

  it("reads through the repository functions and calls no write function", () => {
    expect(source).toContain("await listAdminRooms()");
    expect(source).toContain("await getKostProfile()");
    expect(source).not.toMatch(
      /\.(set|update|delete|add|create|batch|bulkWriter|runTransaction|recursiveDelete)\(|setRoomStatus|updateRoom|createRoom|deactivateRoom|reactivateRoom|saveKostProfile|recordVisit|recordWhatsappClick|recordChatEvent/,
    );
  });

  it("refuses a key file and an emulator project without demo-", () => {
    expect(source).toContain("keyFileRefusal(process.env)");
    expect(source).toContain('project.startsWith("demo-")');
  });

  it("prints counts only, never a room field or configuration value", () => {
    const printed = source.match(/console\.log\([^;]*\);/g) ?? [];
    expect(printed.length).toBeGreaterThan(0);
    for (const line of printed) expect(line).toMatch(/rows=|rooms_read=/);
  });

  it("is run through npm with the same flags as the other admin scripts", () => {
    const scripts = JSON.parse(readFileSync(path.join(webRoot, "package.json"), "utf8")).scripts;
    expect(scripts["export-rooms-snapshot"]).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/export-rooms-snapshot.ts",
    );
  });
});
