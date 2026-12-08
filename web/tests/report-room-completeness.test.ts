import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { CompletenessRoom } from "@/lib/room-completeness";
import { completenessReportLines } from "../scripts/room-completeness-report";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// catalog-reach task 14 (R1.7, CR14): the read-only report of the
// completeness card. Made-up rooms.

const NOW = new Date("2026-12-05T05:00:00.000Z");

function room(code: string, fields: Partial<CompletenessRoom> = {}): CompletenessRoom {
  return {
    code,
    isActive: true,
    verificationStatus: "verified",
    dataSource: "manager",
    statusSource: "manager",
    status: "available",
    availableFrom: null,
    photos: [{}],
    roomLengthM: 3,
    roomWidthM: 4,
    facilities: ["Kasur"],
    otherFacilities: [],
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...fields,
  };
}

describe("completenessReportLines", () => {
  it("prints counts, codes, and reason keys only", () => {
    const withExtra = { ...room("A-1", { status: "occupied", availableFrom: "2026-12-01", photos: [] }), name: "Nama rahasia" };
    const lines = completenessReportLines(
      [withExtra, room("B-1"), room("S-1", { dataSource: "simulated", photos: [] })],
      NOW,
      "2026-12-05",
    );
    expect(lines).toEqual([
      "rooms_read=3",
      "incomplete_count=1",
      "incomplete code=A-1 reasons=no_photo",
      "expired_available_from_count=1",
      "expired_available_from code=A-1",
    ]);
    expect(lines.join("\n")).not.toContain("Nama rahasia");
  });
});

describe("scripts/report-room-completeness.ts (CR14)", () => {
  const source = ["scripts/report-room-completeness.ts", "scripts/room-completeness-report.ts"]
    .map((file) => stripComments(readFileSync(path.join(webRoot, file), "utf8")))
    .join("\n");

  it("reads through listAdminRooms() and calls no write function", () => {
    expect(source).toContain("await listAdminRooms()");
    expect(source).not.toMatch(
      /\.(set|update|delete|add|create|batch|bulkWriter|runTransaction|recursiveDelete)\(|setRoomStatus|updateRoom|createRoom|deactivateRoom|reactivateRoom/,
    );
  });

  it("refuses a key file and an emulator project without demo-", () => {
    expect(source).toContain("keyFileRefusal(process.env)");
    expect(source).toContain('project.startsWith("demo-")');
  });

  it("is run through npm with the same flags as the other admin scripts", () => {
    const scripts = JSON.parse(readFileSync(path.join(webRoot, "package.json"), "utf8")).scripts;
    expect(scripts["report-room-completeness"]).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/report-room-completeness.ts",
    );
  });
});
