import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { expiredDateText } from "@/lib/panel-attention";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";
import {
  type CompletenessRoom,
  completenessReasons,
  completenessReasonText,
  expiredAvailableFromRooms,
  missingRoomDetails,
  roomCompletenessIssues,
} from "@/lib/room-completeness";
import { toPublicFacilities } from "@/lib/schemas/facilities";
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

describe("missingRoomDetails (room-promotion-priority R2.3)", () => {
  it.each([
    { otherFacilities: ["Rak"], expected: ["no_photo", "no_size"] },
    { otherFacilities: [" "], expected: ["no_photo", "no_size", "no_facilities"] },
  ])("matches the dashboard without its age check for $otherFacilities", ({ otherFacilities, expected }) => {
    const admin = room("A-1", { photos: [], roomWidthM: null, facilities: [], otherFacilities, updatedAt: null });
    const { photos, roomWidthM, roomLengthM } = admin;
    const facilities = toPublicFacilities(admin.facilities, otherFacilities);
    expect(missingRoomDetails({ photos, roomWidthM, roomLengthM, facilities })).toEqual(expected);
    expect(completenessReasons(admin, NOW)).toEqual([...expected, "stale"]);
  });

  it("keeps an old but complete room eligible", () => {
    const old = room("A-2", { updatedAt: "2026-10-01T00:00:00.000Z" });
    expect(missingRoomDetails(old)).toEqual([]);
    expect(completenessReasons(old, NOW)).toEqual(["stale"]);
  });
});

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

const render = (value: DashboardSummary) =>
  renderToStaticMarkup(
    createElement(DashboardView, {
      summary: value,
      extras: {
        maintenance: settledOk({ count: 0, oldest: [] }),
        faqDrafts: settledOk(0),
        profile: settledOk({ officialDataFrom: "2026-11-01" }),
        whatsappClicks: settledOk({ total: 0, period: { start: "2026-11-06", end: "2026-12-05", days: 30 } }),
        // Not under test here (panel-figma-v4 Task 7 card).
        mostAsked: SETTLED_FAILED,
      },
      recentRooms: [],
    }),
  );

// panel-figma-v4 R8.1, R8.2, R8.5 (K7, Q3) replaced the completeness card and
// the passed-date reminder of the dashboard with items of "Perlu perhatian":
// item (1) per passed date, item (3) with the rooms and what they miss.
describe("the dashboard items (R1.1, R1.3, R1.4, R3.4; panel-figma-v4 R8)", () => {
  it("shows no item of either kind when every room is complete and no date has passed", () => {
    const html = render(summary({}));
    expect(html).not.toContain('data-kind="rooms-to-finish"');
    expect(html).not.toContain('data-kind="expired-date"');
  });

  it("links every incomplete room to its edit page with its reasons as text, in the details of item (3)", () => {
    const html = render(summary({ incompleteRooms: [{ code: "A-1", reasons: ["no_photo", "stale"], isDraft: false }] }));
    expect(html).toContain('data-kind="rooms-to-finish"');
    expect(html).toMatch(/href="\/pengelola\/kamar\/A-1"[^>]*data-testid="attention-detail"|data-testid="attention-detail"[^>]*href="\/pengelola\/kamar\/A-1"/);
    // The code is its own element (panel-figma-v4 R16.6); the text is the same.
    expect(html.replace(/<[^>]+>/g, "")).toContain("Kamar A-1");
    expect(html).toContain("Belum ada foto, Belum diperbarui lebih dari 30 hari");
  });

  it("shows item (1) with the code, the date, and a link", () => {
    const html = render(summary({ expiredAvailability: [{ code: "B-2", availableFrom: "2026-12-01" }] }));
    expect(html).toContain('data-kind="expired-date"');
    expect(html).toContain('href="/pengelola/kamar/B-2"');
    expect(expiredDateText("B-2", "2026-12-01")).toBe("Kamar B-2: tanggal 1 Desember 2026 sudah lewat");
    expect(html.replace(/<[^>]+>/g, "")).toContain("Kamar B-2: tanggal 1 Desember 2026 sudah lewat");
  });
});
