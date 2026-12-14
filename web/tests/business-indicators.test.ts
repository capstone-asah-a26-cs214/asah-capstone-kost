import { describe, expect, it } from "vitest";
import {
  computeOccupancyIndicators,
  computeVacantSinceWib,
  dataRecordedSinceText,
  DEFAULT_INDICATOR_FILTER,
  eventsByRoomSorted,
  formatPercentId,
  indicatorFilterQuery,
  parseIndicatorFilter,
  summarizeTrafficWindow,
  toWibDateString,
  toWibIsoTimestamp,
  vacantDaysText,
  type ClickDaySourceRecord,
  type IndicatorRoom,
  type IndicatorStatusEvent,
  type VisitDayRecord,
} from "@/lib/business-indicators";
import {
  buildDailyRecapCsv,
  buildStatusHistoryCsv,
  CSV_DAILY_FILTER_ROW_SOURCE,
  CSV_DAILY_HEADER,
  CSV_NOTE_KIND,
  CSV_STATUS_HEADER,
  csvEscape,
  skippedHistoryNoteText,
} from "@/lib/indicators-csv";
import { appendTrafficSource, parsePromotionSource } from "@/lib/traffic-source";
import { captureAndResolveTrafficSource } from "@/lib/visit-attribution";
import { visitInputSchema } from "@/lib/schemas/visit";
import { whatsappClickSchema } from "@/lib/schemas/whatsapp-click";

// business-indicators Task 2 (R1.3 to R1.8, R2.7, R3.1, R3.2; BI2, BI3, BI7):
// pure unit tests for monthly WIB occupancy, vacancy streak, GET filter
// parsing, 30-day traffic/filter aggregation, and UTF-8 CSV builders.

function room(overrides: Partial<IndicatorRoom> = {}): IndicatorRoom {
  return {
    code: "A-01",
    roomType: "Standar",
    houseLocation: "front",
    hasAc: true,
    status: "available",
    statusUpdatedAt: "2026-11-01T03:00:00.000Z",
    verificationStatus: "verified",
    isActive: true,
    dataSource: "manager",
    statusSource: "manager",
    ...overrides,
  };
}

function event(
  roomCode: string,
  kind: IndicatorStatusEvent["kind"],
  from: string | null,
  to: string,
  at: string,
  id: string,
  isSimulated = false,
): IndicatorStatusEvent {
  return { id, roomCode, kind, from, to, at, isSimulated };
}

describe("computeVacantSinceWib (room-promotion-priority R1.3, R2.4-R2.5)", () => {
  it("matches Indikator after a reactivation, repeat confirmation and simulated event across midnight WIB", () => {
    const statusUpdatedAt = "2026-11-30T17:00:00.000Z";
    const events = [
      event("A-01", "status", "available", "available", statusUpdatedAt, "4"),
      event("A-01", "status", "occupied", "available", "2026-11-30T16:59:59.900Z", "3", true),
      event("A-01", "status", "available", "available", "2026-11-30T16:59:59.000Z", "2"),
      event("A-01", "active", "inactive", "active", "2026-11-29T04:00:00.000Z", "1"),
      event("A-01", "status", "occupied", "available", "2026-11-02T04:00:00.000Z", "0"),
    ];
    const sorted = eventsByRoomSorted(events).get("A-01") ?? [];
    const since = computeVacantSinceWib({ statusUpdatedAt }, sorted);
    expect(since).toBe("2026-11-30");
    const result = computeOccupancyIndicators([room({ statusUpdatedAt })], events, DEFAULT_INDICATOR_FILTER, new Date(statusUpdatedAt));
    expect(result.vacantRooms[0]).toMatchObject({ vacantSinceWib: since, vacantDays: 1 });
  });

  it("falls back to the status timestamp in WIB only when known", () => {
    expect(computeVacantSinceWib({ statusUpdatedAt: "2026-11-30T17:00:00Z" }, [])).toBe("2026-12-01");
    expect(computeVacantSinceWib({ statusUpdatedAt: null }, [])).toBeNull();
    expect(computeVacantSinceWib({ statusUpdatedAt: "invalid" }, [])).toBeNull();
  });
});

describe("traffic-source helpers", () => {
  it("accepts only the closed promotion source list and treats legacy label as unknown/langsung", () => {
    expect(parsePromotionSource("poster")).toBe("poster");
    expect(parsePromotionSource("label")).toBeNull();
    expect(parsePromotionSource("bagikan")).toBe("bagikan");
    expect(parsePromotionSource("tautan")).toBe("tautan");
    expect(parsePromotionSource("langsung")).toBeNull();
    expect(parsePromotionSource("instagram")).toBeNull();
    expect(parsePromotionSource("POSTER")).toBeNull();
    expect(parsePromotionSource("TAUTAN")).toBeNull();
    expect(parsePromotionSource(null)).toBeNull();
    expect(captureAndResolveTrafficSource("?dari=label")).toBe("langsung");
    expect(visitInputSchema.safeParse({ page: "katalog", source: "label" }).success).toBe(false);
    expect(whatsappClickSchema.safeParse({ room_code: "A-01", source: "label" }).success).toBe(false);
  });

  it("appends ?dari= or &dari= cleanly and replaces any existing dari parameter", () => {
    expect(appendTrafficSource("https://kost.example.test/?tersedia=1", "poster")).toBe(
      "https://kost.example.test/?tersedia=1&dari=poster",
    );
    expect(appendTrafficSource("https://kost.example.test/kamar/A-01", "bagikan")).toBe(
      "https://kost.example.test/kamar/A-01?dari=bagikan",
    );
    expect(appendTrafficSource("https://kost.example.test/", "tautan")).toBe(
      "https://kost.example.test/?dari=tautan",
    );
    expect(appendTrafficSource("https://kost.example.test/?dari=poster", "tautan")).toBe(
      "https://kost.example.test/?dari=tautan",
    );
    expect(appendTrafficSource("https://kost.example.test/?tersedia=1&dari=poster", "tautan")).toBe(
      "https://kost.example.test/?tersedia=1&dari=tautan",
    );
  });
});

describe("parseIndicatorFilter and indicatorFilterQuery (R1.7; BI3)", () => {
  it("defaults to all houses, all AC, and 3 months", () => {
    expect(parseIndicatorFilter(undefined)).toEqual(DEFAULT_INDICATOR_FILTER);
    expect(parseIndicatorFilter({})).toEqual(DEFAULT_INDICATOR_FILTER);
    expect(indicatorFilterQuery(DEFAULT_INDICATOR_FILTER)).toBe("");
  });

  it("parses valid Indonesian query parameters and serializes canonical query", () => {
    const filter = parseIndicatorFilter({ rumah: "belakang", ac: "tidak", periode: "6-bulan" });
    expect(filter).toEqual({ house: "back", ac: false, periodMonths: 6 });
    expect(indicatorFilterQuery(filter)).toBe("?rumah=belakang&ac=tidak&periode=6-bulan");

    expect(parseIndicatorFilter({ rumah: "depan", ac: "ya", periode: "1-bulan" })).toEqual({
      house: "front",
      ac: true,
      periodMonths: 1,
    });
  });

  it("ignores unknown or malformed values safely without throwing", () => {
    expect(
      parseIndicatorFilter({
        rumah: "samping",
        ac: "mungkin",
        periode: "99-bulan",
        asing: "123",
      }),
    ).toEqual(DEFAULT_INDICATOR_FILTER);

    expect(parseIndicatorFilter({ rumah: ["depan", "belakang"], periode: ["1-bulan", "6-bulan"] })).toEqual({
      house: "front",
      ac: null,
      periodMonths: 1,
    });
  });
});

describe("computeOccupancyIndicators (R1.3 to R1.8; BI2)", () => {
  it("handles month rollover across WIB boundaries (16:59:59Z vs 17:00:00Z)", () => {
    // Now: 2026-11-30 12:00 WIB (2026-11-30T05:00:00Z).
    const now = new Date("2026-11-30T05:00:00.000Z");
    const r = room({
      code: "A-01",
      status: "occupied",
      statusUpdatedAt: "2026-11-05T17:00:00.000Z", // 2026-11-06 00:00 WIB
    });
    const events: IndicatorStatusEvent[] = [
      // Created & verified on 2026-10-25 WIB (2026-10-24T17:00:00Z).
      event("A-01", "created", null, "unconfirmed", "2026-10-24T17:00:00.000Z", "e1"),
      event("A-01", "verified", "draft", "verified", "2026-10-24T17:01:00.000Z", "e2"),
      event("A-01", "status", "unconfirmed", "available", "2026-10-24T17:02:00.000Z", "e3"),
      // Occupied starting 2026-11-06 WIB (2026-11-05T17:00:00Z).
      event("A-01", "status", "available", "occupied", "2026-11-05T17:00:00.000Z", "e4"),
    ];

    const result = computeOccupancyIndicators([r], events, { house: null, ac: null, periodMonths: 3 }, now);
    expect(result.hasRealVerifiedRooms).toBe(true);
    expect(result.dataRecordedSince).toBe("2026-10-25");
    expect(dataRecordedSinceText(result.dataRecordedSince!)).toBe("Data tercatat sejak 25 Oktober 2026");

    // Months: 2026-09 (0 days), 2026-10 (Oct 25..31 = 7 available), 2026-11 (Nov 1..5 = 5 available, Nov 6..30 = 25 occupied).
    expect(result.months.map((m) => m.monthKey)).toEqual(["2026-09", "2026-10", "2026-11"]);
    expect(result.months[0]).toMatchObject({
      occupiedDays: 0,
      availableDays: 0,
      unconfirmedDays: 0,
      occupancyRate: null,
    });
    expect(result.months[1]).toMatchObject({
      occupiedDays: 0,
      availableDays: 7,
      unconfirmedDays: 0,
      occupancyRate: 0,
    });
    expect(result.months[2]).toMatchObject({
      occupiedDays: 25,
      availableDays: 5,
      unconfirmedDays: 0,
    });
    expect(result.months[2].occupancyRate).toBeCloseTo(25 / 30, 5);
  });

  it("stops counting days when a room is deactivated mid-month and resets status to unconfirmed on reactivation", () => {
    const now = new Date("2026-11-30T05:00:00.000Z");
    const r = room({
      code: "B-02",
      status: "occupied",
      isActive: true,
      statusUpdatedAt: "2026-11-25T03:00:00.000Z",
    });
    const events: IndicatorStatusEvent[] = [
      event("B-02", "created", null, "unconfirmed", "2026-11-01T01:00:00.000Z", "e1"),
      event("B-02", "verified", "draft", "verified", "2026-11-01T01:01:00.000Z", "e2"),
      event("B-02", "status", "unconfirmed", "available", "2026-11-01T01:02:00.000Z", "e3"),
      // Deactivated Nov 11 -> Nov 11..19 inactive (0 days counted).
      event("B-02", "active", "active", "inactive", "2026-11-11T01:00:00.000Z", "e4"),
      // Reactivated Nov 20 -> resets to unconfirmed (Nov 20..24 = 5 unconfirmedDays).
      event("B-02", "active", "inactive", "active", "2026-11-20T01:00:00.000Z", "e5"),
      // Occupied Nov 25..30 = 6 occupiedDays.
      event("B-02", "status", "unconfirmed", "occupied", "2026-11-25T03:00:00.000Z", "e6"),
    ];

    const result = computeOccupancyIndicators([r], events, { house: null, ac: null, periodMonths: 1 }, now);
    expect(result.months).toHaveLength(1);
    expect(result.months[0]).toMatchObject({
      monthKey: "2026-11",
      availableDays: 10, // Nov 1..10
      unconfirmedDays: 5, // Nov 20..24
      occupiedDays: 6, // Nov 25..30
    });
    expect(result.months[0].occupancyRate).toBeCloseTo(6 / 16, 5);
  });

  it("preserves historical active days for a room that stays inactive after mid-month deactivation", () => {
    const now = new Date("2026-11-30T05:00:00.000Z");
    const r = room({
      code: "B-03",
      status: "occupied",
      isActive: false,
      statusUpdatedAt: "2026-11-01T02:00:00.000Z",
    });
    const events: IndicatorStatusEvent[] = [
      event("B-03", "created", null, "unconfirmed", "2026-11-01T01:00:00.000Z", "e1"),
      event("B-03", "verified", "draft", "verified", "2026-11-01T01:01:00.000Z", "e2"),
      event("B-03", "status", "unconfirmed", "occupied", "2026-11-01T02:00:00.000Z", "e3"),
      event("B-03", "active", "active", "inactive", "2026-11-11T01:00:00.000Z", "e4"),
    ];

    const result = computeOccupancyIndicators([r], events, { house: null, ac: null, periodMonths: 1 }, now);
    expect(result.months[0]).toMatchObject({
      occupiedDays: 10, // Nov 1..10
      availableDays: 0,
      unconfirmedDays: 0,
      occupancyRate: 1,
    });
    // Inactive room is never listed in currently vacant rooms.
    expect(result.vacantRooms).toEqual([]);
  });

  it("keeps unconfirmed days separate and yields null occupancyRate (never 0%) when only unconfirmed days exist", () => {
    const now = new Date("2026-11-10T05:00:00.000Z");
    const r = room({
      code: "U-01",
      status: "unconfirmed",
      statusUpdatedAt: "2026-11-01T03:00:00.000Z",
    });

    const result = computeOccupancyIndicators([r], [], { house: null, ac: null, periodMonths: 1 }, now);
    expect(result.months[0]).toMatchObject({
      occupiedDays: 0,
      availableDays: 0,
      unconfirmedDays: 10,
      occupancyRate: null,
    });
    expect(formatPercentId(result.months[0].occupancyRate)).toBe("—");
  });

  it("falls back to statusUpdatedAt when a room has no events and never counts days before it (R1.5)", () => {
    const now = new Date("2026-11-30T05:00:00.000Z");
    const r = room({
      code: "OLD-01",
      status: "available",
      statusUpdatedAt: "2026-11-20T03:00:00.000Z",
    });

    const result = computeOccupancyIndicators([r], [], { house: null, ac: null, periodMonths: 1 }, now);
    expect(result.dataRecordedSince).toBe("2026-11-20");
    expect(result.months[0]).toMatchObject({
      occupiedDays: 0,
      availableDays: 11, // Nov 20..30 inclusive
      unconfirmedDays: 0,
      occupancyRate: 0,
    });
    expect(result.vacantRooms).toEqual([
      {
        code: "OLD-01",
        roomType: "Standar",
        houseLocation: "front",
        hasAc: true,
        vacantSinceWib: "2026-11-20",
        vacantDays: 10,
      },
    ]);
  });

  it("tracks continuous vacancy across available->available re-confirmations and identifies longest vacant room", () => {
    const now = new Date("2026-12-01T05:00:00.000Z");
    const r1 = room({
      code: "A-01",
      status: "available",
      statusUpdatedAt: "2026-11-28T03:00:00.000Z",
    });
    const r2 = room({
      code: "A-02",
      status: "available",
      statusUpdatedAt: "2026-11-25T03:00:00.000Z",
    });
    const events: IndicatorStatusEvent[] = [
      // A-01 became available on Nov 10, then re-confirmed available on Nov 28 -> 21 days vacant!
      event("A-01", "status", "occupied", "available", "2026-11-10T03:00:00.000Z", "e1"),
      event("A-01", "status", "available", "available", "2026-11-28T03:00:00.000Z", "e2"),
      // A-02 became available on Nov 25 -> 6 days vacant.
      event("A-02", "status", "occupied", "available", "2026-11-25T03:00:00.000Z", "e3"),
    ];

    const result = computeOccupancyIndicators([r1, r2], events, DEFAULT_INDICATOR_FILTER, now);
    expect(result.vacantRooms.map((item) => [item.code, item.vacantDays])).toEqual([
      ["A-01", 21],
      ["A-02", 6],
    ]);
    expect(result.longestVacantRoom?.code).toBe("A-01");
    expect(vacantDaysText(21)).toBe("Kosong sejak 21 hari");
    expect(vacantDaysText(0)).toBe("Kosong sejak hari ini (0 hari)");
  });

  // room-management R12.9 (owner, 8 December 2026): events of a room whose
  // document was deleted add no vacant room and no day, and break nothing.
  it("ignores the events of a room that no longer has a document", () => {
    const now = new Date("2026-12-01T05:00:00.000Z");
    const r1 = room({ code: "A-01", status: "available", statusUpdatedAt: "2026-11-25T03:00:00.000Z" });
    const ownEvents: IndicatorStatusEvent[] = [
      event("A-01", "status", "occupied", "available", "2026-11-25T03:00:00.000Z", "e1"),
    ];
    const deletedRoomEvents: IndicatorStatusEvent[] = [
      event("UJI-01", "created", null, "unconfirmed", "2026-11-02T03:00:00.000Z", "d1"),
      event("UJI-01", "verified", "draft", "verified", "2026-11-02T03:01:00.000Z", "d2"),
      event("UJI-01", "status", "unconfirmed", "available", "2026-11-02T03:02:00.000Z", "d3"),
    ];
    const without = computeOccupancyIndicators([r1], ownEvents, DEFAULT_INDICATOR_FILTER, now);
    const withDeleted = computeOccupancyIndicators([r1], [...ownEvents, ...deletedRoomEvents], DEFAULT_INDICATOR_FILTER, now);
    expect(withDeleted).toEqual(without);
    expect(withDeleted.vacantRooms.map((item) => item.code)).toEqual(["A-01"]);
  });

  it("excludes simulated and draft rooms and reports hasRealVerifiedRooms=false when none exist (R1.3, R1.8)", () => {
    const now = new Date("2026-12-01T05:00:00.000Z");
    const simulated = room({ code: "CONTOH-01", dataSource: "simulated", statusSource: "simulated" });
    const draft = room({ code: "D-01", verificationStatus: "draft" });

    const result = computeOccupancyIndicators([simulated, draft], [], DEFAULT_INDICATOR_FILTER, now);
    expect(result.hasRealVerifiedRooms).toBe(false);
    expect(result.hasMatchingRooms).toBe(false);
    expect(result.dataRecordedSince).toBeNull();
    expect(result.vacantRooms).toEqual([]);
  });

  it("applies house and AC filters accurately", () => {
    const now = new Date("2026-11-10T05:00:00.000Z");
    const frontAc = room({
      code: "F-01",
      houseLocation: "front",
      hasAc: true,
      status: "occupied",
      statusUpdatedAt: "2026-11-01T03:00:00.000Z",
    });
    const backNonAc = room({
      code: "B-01",
      houseLocation: "back",
      hasAc: false,
      status: "available",
      statusUpdatedAt: "2026-11-01T03:00:00.000Z",
    });

    const filtered = computeOccupancyIndicators(
      [frontAc, backNonAc],
      [],
      { house: "back", ac: false, periodMonths: 1 },
      now,
    );
    expect(filtered.hasRealVerifiedRooms).toBe(true);
    expect(filtered.hasMatchingRooms).toBe(true);
    expect(filtered.months[0]).toMatchObject({ occupiedDays: 0, availableDays: 10, occupancyRate: 0 });
    expect(filtered.vacantRooms.map((item) => item.code)).toEqual(["B-01"]);

    const noMatch = computeOccupancyIndicators(
      [frontAc, backNonAc],
      [],
      { house: "back", ac: true, periodMonths: 1 },
      now,
    );
    expect(noMatch.hasRealVerifiedRooms).toBe(true);
    expect(noMatch.hasMatchingRooms).toBe(false);
  });
});

describe("summarizeTrafficWindow (R2.7)", () => {
  it("sums 30-day visits, WhatsApp clicks per source, clicks/visit ratio, and filter counts", () => {
    const visits: VisitDayRecord[] = [
      {
        day: "2026-11-30",
        sources: { poster: 8, bagikan: 4, tautan: 5, langsung: 6 },
        pages: { katalog: 15, kamar: 8 },
        rooms: { "A-01": 5 },
        filters: { ac: 3, kmd: 2, rumah: 1, tersedia: 7 },
      },
      {
        day: "2026-12-01",
        sources: { poster: 2, tautan: 3, langsung: 4 },
        pages: { katalog: 5, kamar: 4 },
        rooms: { "A-01": 2 },
        filters: { ac: 1, tersedia: 3 },
      },
    ];
    const clicks: ClickDaySourceRecord[] = [
      { day: "2026-11-30", bySource: { poster: 3, bagikan: 1, tautan: 2 } },
      { day: "2026-12-01", bySource: { poster: 2, langsung: 2 } },
    ];

    const summary = summarizeTrafficWindow(visits, clicks, {
      start: "2026-11-02",
      end: "2026-12-01",
      days: 30,
    });

    expect(summary.totalVisits).toBe(32);
    expect(summary.totalWhatsappClicks).toBe(10);
    expect(summary.catalogVisits).toBe(20);
    expect(summary.roomVisits).toBe(12);
    expect(summary.bySource).toEqual([
      { source: "poster", label: "Poster QR", visits: 10, whatsappClicks: 5, clicksPerVisit: 0.5 },
      { source: "bagikan", label: "Teks bagikan", visits: 4, whatsappClicks: 1, clicksPerVisit: 0.25 },
      {
        source: "tautan",
        label: "Tautan dibagikan pengunjung",
        visits: 8,
        whatsappClicks: 2,
        clicksPerVisit: 0.25,
      },
      { source: "langsung", label: "Langsung", visits: 10, whatsappClicks: 2, clicksPerVisit: 0.2 },
    ]);
    expect(summary.filterUsage).toEqual([
      { key: "ac", label: "AC / Non-AC", count: 4 },
      { key: "kmd", label: "Kamar mandi dalam", count: 2 },
      { key: "rumah", label: "Rumah depan / belakang", count: 1 },
      { key: "tersedia", label: "Hanya tersedia", count: 10 },
    ]);
  });

  it("returns clicksPerVisit=null when a source has zero visits", () => {
    const summary = summarizeTrafficWindow(
      [],
      [{ day: "2026-12-01", bySource: { poster: 1 } }],
      { start: "2026-11-02", end: "2026-12-01", days: 30 },
    );
    expect(summary.bySource[0]).toMatchObject({ visits: 0, whatsappClicks: 1, clicksPerVisit: null });
    expect(formatPercentId(summary.bySource[0].clicksPerVisit)).toBe("—");
  });
});

describe("CSV builders (R3.1, R3.2; BI7)", () => {
  it("escapes commas, quotes, and newlines per RFC 4180", () => {
    expect(csvEscape("biasa")).toBe("biasa");
    expect(csvEscape('A, "B"')).toBe('"A, ""B"""');
    expect(csvEscape("baris1\nbaris2")).toBe('"baris1\nbaris2"');
  });

  it("builds 9-column status history CSV in WIB without personal data (masa_uji_coba empty without a date)", () => {
    expect(toWibDateString("2026-12-01T17:05:00.000Z")).toBe("2026-12-02");
    expect(toWibIsoTimestamp("2026-12-01T17:05:00.000Z")).toBe("2026-12-02T00:05:00+07:00");

    const csv = buildStatusHistoryCsv(
      [
        event("B-01", "status", "unconfirmed", "available", "2026-12-01T17:05:00.000Z", "e2", false),
        event("CONTOH-01", "created", null, "unconfirmed", "2026-12-01T03:00:00.000Z", "e1", true),
      ],
      [
        room({ code: "B-01", houseLocation: "back", hasAc: false }),
        room({ code: "CONTOH-01", houseLocation: "front", hasAc: true }),
      ],
    );

    expect(csv).toBe(
      [
        CSV_STATUS_HEADER,
        "CONTOH-01,depan,ya,created,,unconfirmed,2026-12-01T10:00:00+07:00,ya,",
        "B-01,belakang,tidak,status,unconfirmed,available,2026-12-02T00:05:00+07:00,tidak,",
        "",
      ].join("\n"),
    );
  });

  // owner-insights R2.6: the WIB day of each event decides masa_uji_coba.
  it("marks status rows before the official data start date as masa_uji_coba=ya", () => {
    const csv = buildStatusHistoryCsv(
      [
        event("B-01", "status", "unconfirmed", "available", "2026-12-01T17:05:00.000Z", "e2", false),
        event("B-01", "created", null, "unconfirmed", "2026-12-01T03:00:00.000Z", "e1", false),
      ],
      [room({ code: "B-01", houseLocation: "back", hasAc: false })],
      "2026-12-02",
    );
    expect(csv.split("\n")).toEqual([
      CSV_STATUS_HEADER,
      "B-01,belakang,tidak,created,,unconfirmed,2026-12-01T10:00:00+07:00,tidak,ya",
      "B-01,belakang,tidak,status,unconfirmed,available,2026-12-02T00:05:00+07:00,tidak,tidak",
      "",
    ]);
    expect(CSV_STATUS_HEADER.endsWith(",masa_uji_coba")).toBe(true);
  });

  // room-management R12.10 (owner, 8 December 2026; contract 0.23).
  it("leaves out events of a room with no document and closes with one 9-column note row giving how many", () => {
    const csv = buildStatusHistoryCsv(
      [
        event("B-01", "created", null, "unconfirmed", "2026-12-01T03:00:00.000Z", "e1", false),
        event("UJI-01", "created", null, "unconfirmed", "2026-12-01T04:00:00.000Z", "e2", false),
        event("UJI-01", "status", "unconfirmed", "available", "2026-12-01T05:00:00.000Z", "e3", false),
      ],
      [room({ code: "B-01", houseLocation: "back", hasAc: false })],
    );
    const lines = csv.split("\n");
    expect(lines).toEqual([
      CSV_STATUS_HEADER,
      "B-01,belakang,tidak,created,,unconfirmed,2026-12-01T10:00:00+07:00,tidak,",
      `,,,${CSV_NOTE_KIND},,${skippedHistoryNoteText(2)},,,`,
      "",
    ]);
    expect(lines[2].split(",")).toHaveLength(9);
    expect(skippedHistoryNoteText(2)).toBe("2 baris riwayat dilewati karena kamarnya sudah dihapus");
    expect(csv).not.toContain("UJI-01");
  });

  it("writes no note row when every event's room still exists", () => {
    const csv = buildStatusHistoryCsv(
      [event("B-01", "created", null, "unconfirmed", "2026-12-01T03:00:00.000Z", "e1", false)],
      [room({ code: "B-01", houseLocation: "back", hasAc: false })],
    );
    expect(csv).not.toContain(CSV_NOTE_KIND);
  });

  it("marks daily rows before the official data start date as masa_uji_coba=ya", () => {
    const csv = buildDailyRecapCsv(
      [
        { day: "2026-12-01", sources: { poster: 1 }, pages: {}, rooms: {}, filters: {} },
        { day: "2026-12-02", sources: { poster: 2 }, pages: {}, rooms: {}, filters: {} },
      ],
      [],
      "2026-12-02",
    );
    const rows = csv.trimEnd().split("\n");
    expect(rows[0]).toBe(CSV_DAILY_HEADER);
    expect(CSV_DAILY_HEADER.endsWith(",masa_uji_coba")).toBe(true);
    expect(rows.slice(1, 6).every((row) => row.startsWith("2026-12-01,") && row.endsWith(",ya"))).toBe(true);
    expect(rows.slice(6).every((row) => row.startsWith("2026-12-02,") && row.endsWith(",tidak"))).toBe(true);
    expect(rows).toHaveLength(11);
  });

  it("builds 6-column daily recap CSV with 4 source rows plus 1 saringan_harian row per day", () => {
    const csv = buildDailyRecapCsv(
      [
        {
          day: "2026-12-01",
          sources: { poster: 5, tautan: 2, langsung: 3 },
          pages: { katalog: 7, kamar: 3 },
          rooms: {},
          filters: { ac: 2, kmd: 1, tersedia: 4 },
        },
      ],
      [{ day: "2026-12-01", bySource: { poster: 2, bagikan: 1, tautan: 1 } }],
    );

    expect(csv).toBe(
      [
        CSV_DAILY_HEADER,
        "2026-12-01,poster,5,2,,",
        "2026-12-01,bagikan,0,1,,",
        "2026-12-01,tautan,2,1,,",
        "2026-12-01,langsung,3,0,,",
        `2026-12-01,${CSV_DAILY_FILTER_ROW_SOURCE},,,ac=2;kmd=1;rumah=0;tersedia=4,`,
        "",
      ].join("\n"),
    );
  });
});
