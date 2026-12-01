import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IndicatorsView } from "@/components/indicators/indicators-view";
import {
  DEFAULT_INDICATOR_FILTER,
  INDICATOR_APPLY_FILTER_LABEL,
  INDICATOR_CHATBOT_EMPTY_MESSAGE,
  INDICATOR_CHATBOT_PRIVACY_NOTE,
  INDICATOR_CHATBOT_TITLE,
  INDICATOR_CSV_PRIVACY_NOTE,
  INDICATOR_DOWNLOAD_DAILY_LABEL,
  INDICATOR_DOWNLOAD_STATUS_LABEL,
  INDICATOR_NO_MATCHING_ROOMS_MESSAGE,
  INDICATOR_NO_REAL_ROOMS_MESSAGE,
  INDICATOR_PAGE_TITLE,
  INDICATOR_RECORDED_DISCLAIMER,
  INDICATOR_RESET_FILTER_LABEL,
  INDICATOR_TRAFFIC_DISCLAIMER,
  summarizeChatEventsWindow,
  summarizeTrafficWindow,
  type OccupancyIndicators,
} from "@/lib/business-indicators";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// business-indicators Task 4 (R1.3 to R1.8, R2.7, R3.1 to R3.3, R4, R5):
// static render and source guard tests for /pengelola/indikator and its CSV
// download route.

const EMPTY_TRAFFIC = summarizeTrafficWindow([], [], {
  start: "2026-11-02",
  end: "2026-12-01",
  days: 30,
});

describe("IndicatorsView static render (R1, R2.7, R3)", () => {
  it("shows clear empty state without 0% when there are no real verified rooms (R1.8)", () => {
    const emptyOccupancy: OccupancyIndicators = {
      hasRealVerifiedRooms: false,
      hasMatchingRooms: false,
      dataRecordedSince: null,
      months: [],
      vacantRooms: [],
      longestVacantRoom: null,
    };

    const html = renderToStaticMarkup(
      createElement(IndicatorsView, {
        filter: DEFAULT_INDICATOR_FILTER,
        occupancy: emptyOccupancy,
        traffic: EMPTY_TRAFFIC,
      }),
    );

    expect(html).toContain(INDICATOR_PAGE_TITLE);
    expect(html).toContain('data-testid="occupancy-empty"');
    expect(html).toContain(INDICATOR_NO_REAL_ROOMS_MESSAGE);
    expect(html).not.toContain('data-testid="occupancy-table"');
    expect(html).not.toContain("0%");
    expect(html).toContain(INDICATOR_TRAFFIC_DISCLAIMER);
    expect(html).toContain(INDICATOR_CSV_PRIVACY_NOTE);
    expect(html).toContain('href="/pengelola/indikator/unduh?jenis=status"');
    expect(html).toContain('href="/pengelola/indikator/unduh?jenis=harian"');
    expect(html).toContain(INDICATOR_DOWNLOAD_STATUS_LABEL);
    expect(html).toContain(INDICATOR_DOWNLOAD_DAILY_LABEL);
  });

  it("renders occupancy table, unconfirmed column, dataRecordedSince, longest vacant, and traffic ratios", () => {
    const occupancy: OccupancyIndicators = {
      hasRealVerifiedRooms: true,
      hasMatchingRooms: true,
      dataRecordedSince: "2026-11-10",
      months: [
        {
          monthKey: "2026-11",
          monthLabel: "November 2026",
          occupiedDays: 10,
          availableDays: 10,
          unconfirmedDays: 5,
          occupancyRate: 0.5,
        },
        {
          monthKey: "2026-12",
          monthLabel: "Desember 2026",
          occupiedDays: 0,
          availableDays: 0,
          unconfirmedDays: 1,
          occupancyRate: null,
        },
      ],
      vacantRooms: [
        {
          code: "A-01",
          roomType: "AC Deluxe",
          houseLocation: "front",
          hasAc: true,
          vacantSinceWib: "2026-11-20",
          vacantDays: 11,
        },
      ],
      longestVacantRoom: {
        code: "A-01",
        roomType: "AC Deluxe",
        houseLocation: "front",
        hasAc: true,
        vacantSinceWib: "2026-11-20",
        vacantDays: 11,
      },
    };
    const traffic = summarizeTrafficWindow(
      [
        {
          day: "2026-12-01",
          sources: { poster: 4, langsung: 2 },
          pages: { katalog: 5, kamar: 1 },
          rooms: { "A-01": 1 },
          filters: { ac: 3, kmd: 1, rumah: 2, tersedia: 4 },
        },
      ],
      [{ day: "2026-12-01", bySource: { poster: 1 } }],
      { start: "2026-11-02", end: "2026-12-01", days: 30 },
    );

    const html = renderToStaticMarkup(
      createElement(IndicatorsView, {
        filter: { house: "front", ac: true, periodMonths: 1 },
        occupancy,
        traffic,
      }),
    );

    expect(html).toContain("Data tercatat sejak 10 November 2026");
    expect(html).toContain(INDICATOR_RECORDED_DISCLAIMER);
    expect(html).toContain('data-testid="longest-vacant"');
    expect(html).toContain("Kosong sejak 11 hari");
    expect(html).toContain("50%");
    expect(html).toContain("5 hari");
    expect(html).toContain("25%");
    expect(html).toContain("Poster QR");
    expect(html).toContain("Tautan dibagikan pengunjung");
    expect(html).toContain('data-source="tautan"');
    expect(html).toContain("Kamar mandi dalam");
    expect(html).toContain(INDICATOR_RESET_FILTER_LABEL);
  });

  it("shows no-matching-rooms notice without 0% when filters exclude all real verified rooms", () => {
    const occupancy: OccupancyIndicators = {
      hasRealVerifiedRooms: true,
      hasMatchingRooms: false,
      dataRecordedSince: null,
      months: [],
      vacantRooms: [],
      longestVacantRoom: null,
    };

    const html = renderToStaticMarkup(
      createElement(IndicatorsView, {
        filter: { house: "back", ac: true, periodMonths: 3 },
        occupancy,
        traffic: EMPTY_TRAFFIC,
      }),
    );

    expect(html).toContain('data-testid="occupancy-no-match"');
    expect(html).toContain(INDICATOR_NO_MATCHING_ROOMS_MESSAGE);
    expect(html).not.toContain('data-testid="occupancy-table"');
  });

  it("renders 30-day chatbot activity table with Gemini vs FAQ/fallback shares and empty notice (spec 11 R7.5)", () => {
    const emptyOccupancy: OccupancyIndicators = {
      hasRealVerifiedRooms: false,
      hasMatchingRooms: false,
      dataRecordedSince: null,
      months: [],
      vacantRooms: [],
      longestVacantRoom: null,
    };

    const emptyHtml = renderToStaticMarkup(
      createElement(IndicatorsView, {
        filter: DEFAULT_INDICATOR_FILTER,
        occupancy: emptyOccupancy,
        traffic: EMPTY_TRAFFIC,
      }),
    );
    expect(emptyHtml).toContain(INDICATOR_CHATBOT_TITLE);
    expect(emptyHtml).toContain(INDICATOR_CHATBOT_EMPTY_MESSAGE);
    expect(emptyHtml).toContain(INDICATOR_CHATBOT_PRIVACY_NOTE);
    expect(emptyHtml).not.toContain('data-testid="chatbot-intent-table"');

    const chat = summarizeChatEventsWindow(
      [
        {
          day: "2026-12-01",
          intent: "price",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 1,
        },
        {
          day: "2026-12-01",
          intent: "price",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 1,
        },
        {
          day: "2026-12-01",
          intent: "price",
          isConfident: true,
          generatedBy: "generative",
          fallbackReason: null,
          roomCodesCount: 1,
        },
        {
          day: "2026-12-01",
          intent: "out_of_scope",
          isConfident: true,
          generatedBy: "static_faq",
          fallbackReason: "out_of_scope",
          roomCodesCount: 0,
        },
      ],
      EMPTY_TRAFFIC.period,
    );

    const populatedHtml = renderToStaticMarkup(
      createElement(IndicatorsView, {
        filter: DEFAULT_INDICATOR_FILTER,
        occupancy: emptyOccupancy,
        traffic: EMPTY_TRAFFIC,
        chat,
      }),
    );
    expect(populatedHtml).toContain('data-testid="chatbot-intent-table"');
    expect(populatedHtml).toContain("75%");
    expect(populatedHtml).toContain("25%");
    expect(populatedHtml).toContain("3 dari 4 pertanyaan");
    expect(populatedHtml).toContain("1 dari 4 pertanyaan");
    expect(populatedHtml).toContain(INDICATOR_APPLY_FILTER_LABEL);
  });
});

describe("/pengelola/indikator and /pengelola/indikator/unduh source guards (R4)", () => {
  const pageSource = stripComments(
    readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "indikator", "page.tsx"), "utf8"),
  );
  const routeSource = stripComments(
    readFileSync(
      path.join(webRoot, "app", "pengelola", "(panel)", "indikator", "unduh", "route.ts"),
      "utf8",
    ),
  );

  it("protects /pengelola/indikator with AdminGate inside Suspense, without cache or kost-ml", () => {
    expect(pageSource).toContain("AdminGate");
    expect(pageSource).toContain("<Suspense");
    expect(pageSource).not.toMatch(/use cache|unstable_cache|cacheLife|cacheTag|revalidate\s*=/);
    expect(pageSource).not.toMatch(/ml-client|ML_BASE_URL|askChatbot/);
  });

  it("protects /pengelola/indikator/unduh with requireAdminRequest and no-store", () => {
    expect(routeSource).toContain("requireAdminRequest");
    expect(routeSource).toContain("no-store");
    expect(routeSource).toContain("text/csv; charset=utf-8");
    expect(routeSource).not.toMatch(/ml-client|ML_BASE_URL|askChatbot/);
  });
});
