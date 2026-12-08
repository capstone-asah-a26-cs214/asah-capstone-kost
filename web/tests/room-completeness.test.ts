import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardView, expiredAvailableFromRowText } from "@/components/dashboard/dashboard-view";
import {
  COMPLETENESS_ALL_DONE_TEXT,
  COMPLETENESS_TITLE,
  type CompletenessRoom,
  EXPIRED_AVAILABLE_FROM_TITLE,
  completenessReasonText,
  expiredAvailableFromRooms,
  roomCompletenessIssues,
} from "@/lib/room-completeness";
import type { DashboardSummary } from "@/lib/server/room-dashboard";

// catalog-reach task 5 (R1, R3.4, R3.5; CR1, CR13): the card "Data kamar
// yang perlu dilengkapi" and the reminder of passed dates. Made-up rooms.

const NOW = new Date("2026-12-05T05:00:00.000Z");
const RECENT = "2026-12-01T03:00:00.000Z";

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
    facilities: ["bed"],
    otherFacilities: [],
    updatedAt: RECENT,
    ...fields,
  };
}

describe("roomCompletenessIssues (R1.2-R1.5, CR1)", () => {
  it("lists each reason in a fixed order and sorts rooms by code", () => {
    const issues = roomCompletenessIssues(
      [
        room("B-2", { photos: [] }),
        room("A-1", { roomLengthM: null, facilities: [], updatedAt: "2026-10-01T00:00:00.000Z" }),
        room("C-3"),
      ],
      NOW,
    );
    expect(issues).toEqual([
      { code: "A-1", reasons: ["no_size", "no_facilities", "stale"], isDraft: false },
      { code: "B-2", reasons: ["no_photo"], isDraft: false },
    ]);
    expect(completenessReasonText(issues[0].reasons)).toBe(
      "Ukuran belum diisi, Fasilitas belum diisi, Belum diperbarui lebih dari 30 hari",
    );
  });

  it("counts other facilities as facilities, and blank ones as none", () => {
    expect(roomCompletenessIssues([room("A-1", { facilities: [], otherFacilities: ["Rak"] })], NOW)).toEqual([]);
    expect(roomCompletenessIssues([room("A-1", { facilities: [], otherFacilities: [" "] })], NOW)).toEqual([
      { code: "A-1", reasons: ["no_facilities"], isDraft: false },
    ]);
  });

  it("calls a room stale only after 30 days of 24 hours, or without an update time", () => {
    const thirtyDays = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const moreThan = new Date(NOW.getTime() - 30 * 24 * 60 * 60 * 1000 - 1).toISOString();
    expect(roomCompletenessIssues([room("A-1", { updatedAt: thirtyDays })], NOW)).toEqual([]);
    expect(roomCompletenessIssues([room("A-1", { updatedAt: moreThan })], NOW)).toEqual([
      { code: "A-1", reasons: ["stale"], isDraft: false },
    ]);
    expect(roomCompletenessIssues([room("A-1", { updatedAt: null })], NOW)).toEqual([
      { code: "A-1", reasons: ["stale"], isDraft: false },
    ]);
  });

  it("skips inactive and simulated rooms, and counts drafts", () => {
    const empty = { photos: [], roomLengthM: null, facilities: [] } as const;
    expect(
      roomCompletenessIssues(
        [
          room("I-1", { ...empty, isActive: false }),
          room("S-1", { ...empty, dataSource: "simulated" }),
          room("S-2", { ...empty, statusSource: "simulated" }),
          room("D-1", { photos: [], verificationStatus: "draft" }),
        ],
        NOW,
      ).map((issue) => [issue.code, issue.isDraft]),
    ).toEqual([["D-1", true]]);
  });
});

describe("expiredAvailableFromRooms (R3.4, R3.5)", () => {
  it("lists active, real, occupied rooms whose date has passed, and changes nothing", () => {
    const rooms = [
      room("A-1", { status: "occupied", availableFrom: "2026-12-04" }),
      room("A-2", { status: "occupied", availableFrom: "2026-12-05" }),
      room("A-3", { status: "available", availableFrom: "2026-11-01" }),
      room("A-4", { status: "occupied", availableFrom: "2026-11-01", isActive: false }),
      room("A-5", { status: "occupied", availableFrom: "2026-11-01", statusSource: "simulated" }),
      // room-management R12.8: a draft is not in the catalogue, so no reminder.
      room("A-6", { status: "occupied", availableFrom: "2026-11-01", verificationStatus: "draft" }),
    ];
    const copy = structuredClone(rooms);
    expect(expiredAvailableFromRooms(rooms, "2026-12-05")).toEqual([{ code: "A-1", availableFrom: "2026-12-04" }]);
    expect(rooms).toEqual(copy);
  });
});

function summary(fields: Partial<DashboardSummary>): DashboardSummary {
  return {
    total: 2,
    catalog: { byStatus: { available: 1, occupied: 1, unconfirmed: 0 }, drafts: 0 },
    hiddenRooms: [],
    simulated: 0,
    lastStatusUpdatedAt: null,
    computedAt: NOW.toISOString(),
    incompleteRooms: [],
    expiredAvailability: [],
    ...fields,
  };
}

const render = (value: DashboardSummary) => renderToStaticMarkup(createElement(DashboardView, { summary: value }));

describe("the dashboard card (R1.1, R1.3, R1.4, R3.4)", () => {
  it("shows the short note when every room is complete, and no reminder", () => {
    const html = render(summary({}));
    expect(html).toContain(COMPLETENESS_TITLE);
    expect(html).toContain(COMPLETENESS_ALL_DONE_TEXT);
    expect(html).not.toContain('data-testid="completeness-row"');
    expect(html).not.toContain(EXPIRED_AVAILABLE_FROM_TITLE);
  });

  it("links every row to the room's edit page with its reasons as text", () => {
    const html = render(summary({ incompleteRooms: [{ code: "A-1", reasons: ["no_photo", "stale"], isDraft: false }] }));
    expect(html).toContain('href="/pengelola/kamar/A-1"');
    expect(html).toContain("Kamar A-1");
    expect(html).toContain("Belum ada foto, Belum diperbarui lebih dari 30 hari");
    expect(html).not.toContain(COMPLETENESS_ALL_DONE_TEXT);
  });

  it("shows the reminder with the code, the date, and a link", () => {
    const html = render(summary({ expiredAvailability: [{ code: "B-2", availableFrom: "2026-12-01" }] }));
    expect(html).toContain(EXPIRED_AVAILABLE_FROM_TITLE);
    expect(html).toContain('href="/pengelola/kamar/B-2"');
    expect(expiredAvailableFromRowText("B-2", "2026-12-01")).toBe("Kamar B-2: tanggal 1 Desember 2026 sudah lewat");
    expect(html).toContain("Kamar B-2: tanggal 1 Desember 2026 sudah lewat");
  });
});
