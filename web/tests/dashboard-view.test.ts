import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ADD_ROOM_TEXT,
  COMPUTED_TIME_LABEL,
  DASHBOARD_GREETING,
  DASHBOARD_TITLE,
  DashboardHeader,
  DashboardView,
  NO_ACTIVE_ROOMS_TEXT,
  NO_STATUS_TIME_TEXT,
  STATUS_TIME_LABEL,
  TOTAL_LABEL,
  TOTAL_NOTE,
  WHATSAPP_CLICKS_DETAILS_LABEL,
  WHATSAPP_CLICKS_FAILED_TEXT,
  WHATSAPP_CLICKS_NOTE,
  WHATSAPP_CLICKS_TITLE,
  whatsappClicksPeriodText,
  whatsappClicksShortPeriodText,
} from "@/components/dashboard/dashboard-view";
import { COUNTS_CAPTION, draftCountText } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { ATTENTION_NONE_TEXT, ATTENTION_TITLE } from "@/lib/panel-attention";
import { formatWibDate, formatWibDateTime } from "@/lib/room-format";
import type { DashboardExtras } from "@/lib/server/dashboard-reads";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import { MOST_ASKED_COUNT_LABEL, MOST_ASKED_EMPTY_MESSAGE, MOST_ASKED_SOURCE_LABEL } from "@/lib/server/whatsapp-clicks";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-dashboard task 3 (D3, D4), rewritten by panel-figma-v4 Task 6 (R7,
// R8): the dashboard view rendered on its own, for every state of the
// summary and of the extra reads. The page around it is tested in Playwright.
// The items of "Perlu perhatian" are tested in tests/panel-attention.test.ts.

const STATUS_TIME = "2026-11-20T03:00:00.000Z";
const COMPUTED_TIME = "2026-11-24T05:00:00.000Z";
const PERIOD = { start: "2026-10-26", end: "2026-11-24", days: 30 };

const HIDDEN: DashboardSummary["hiddenRooms"] = [
  { code: "CONTOH-04", kind: "draft" },
  { code: "CONTOH-05", kind: "inactive" },
];

function summary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    total: 6,
    catalog: { byStatus: { available: 3, unconfirmed: 2, occupied: 1 }, drafts: 1 },
    hiddenRooms: HIDDEN,
    simulated: 0,
    lastStatusUpdatedAt: STATUS_TIME,
    computedAt: COMPUTED_TIME,
    incompleteRooms: [],
    expiredAvailability: [],
    ...overrides,
  };
}

// Every extra read succeeded, with nothing to report.
function extras(overrides: Partial<DashboardExtras> = {}): DashboardExtras {
  return {
    maintenance: settledOk({ count: 0, oldest: [] }),
    faqDrafts: settledOk(0),
    profile: settledOk({ officialDataFrom: "2026-11-01" }),
    whatsappClicks: settledOk({ total: 7, period: PERIOD }),
    // panel-figma-v4 Task 7; tested in tests/dashboard-cards.test.ts.
    mostAsked: settledOk({
      state: "empty",
      rooms: [],
      period: PERIOD,
      sourceLabel: MOST_ASKED_SOURCE_LABEL,
      countLabel: MOST_ASKED_COUNT_LABEL,
      emptyMessage: MOST_ASKED_EMPTY_MESSAGE,
    }),
    ...overrides,
  };
}

const render = (value: DashboardSummary, more: DashboardExtras = extras()) =>
  renderToStaticMarkup(createElement(DashboardView, { summary: value, extras: more, recentRooms: [] }));

const EMPTY: DashboardSummary = {
  total: 0,
  catalog: { byStatus: { available: 0, unconfirmed: 0, occupied: 0 }, drafts: 0 },
  hiddenRooms: [],
  simulated: 0,
  lastStatusUpdatedAt: null,
  computedAt: COMPUTED_TIME,
  incompleteRooms: [],
  expiredAvailability: [],
};

// The text of the elements with a data-testid, in order.
function byTestId(html: string, id: string): string[] {
  const found: string[] = [];
  // Up to the closing tag of the same element; these elements do not nest in
  // themselves.
  const pattern = new RegExp(`<(p|dd|div|span)\\b[^>]*data-testid="${id}"[^>]*>(.*?)</\\1>`, "g");
  for (const match of html.matchAll(pattern)) found.push(match[2].replace(/<[^>]+>/g, ""));
  return found;
}

describe("DashboardView with rooms (R1, R2, R3.5; panel-figma-v4 R7)", () => {
  const html = render(summary());

  it("has the title and the total of catalogue rooms with its note (R1.1; room-management R12.5)", () => {
    expect(html).toContain(`<h1 id="dashboard-title"`);
    expect(html).toContain(`>${DASHBOARD_TITLE}</h1>`);
    expect(byTestId(html, "room-total")).toEqual([`6${TOTAL_LABEL}`]);
    expect(TOTAL_LABEL).toBe("kamar di katalog");
    expect(html).toContain(TOTAL_NOTE);
  });

  it("has exactly the three status boxes with their numbers in the order of the catalogue, and the draft line (R1.3, R1.4, R1.10; panel-figma-v4 R7.1, R7.2)", () => {
    expect(html).toContain(COUNTS_CAPTION);
    const boxes = [
      ...html.matchAll(/data-testid="room-count" data-status="(\w+)"[^>]*><dt[^>]*>([^<]+)<\/dt><dd[^>]*>(.*?)<\/dd>/g),
    ].map(([, status, label, inner]) => [status, label, inner.replace(/<[^>]+>/g, "")]);
    expect(boxes).toEqual([
      ["available", "Tersedia", "3"],
      ["unconfirmed", "Belum terkonfirmasi", "2"],
      ["occupied", "Terisi", "1"],
    ]);
    // The icons in the boxes are decoration.
    expect(html.match(/data-testid="room-count"[^>]*>.*?<\/div>/g)?.every((box) => box.includes('aria-hidden="true"'))).toBe(
      true,
    );
    expect(byTestId(html, "draft-count")).toEqual([draftCountText(1)]);
  });

  it("shows both times in WIB inside time elements (R2.1, R2.2; panel-figma-v4 R7.7)", () => {
    expect(html).toContain(STATUS_TIME_LABEL);
    expect(html).toContain(COMPUTED_TIME_LABEL);
    expect(html).toContain(`<time dateTime="${STATUS_TIME}">${formatWibDateTime(STATUS_TIME)}</time>`);
    expect(html).toContain(`<time dateTime="${COMPUTED_TIME}">${formatWibDateTime(COMPUTED_TIME)}</time>`);
    expect(html).not.toContain(NO_STATUS_TIME_TEXT);
  });

  // Replaces "has no row of page links, only the hidden rooms …" (Task 4):
  // the hidden rooms left the dashboard too (panel-figma-v4 R9.6).
  it("links only to Tambah kamar, the Kamar card, the items of Perlu perhatian, Aksi cepat, and Promosikan, and has nothing to export (R4.5; panel-figma-v4 R5.1, R9.3 to R9.6)", () => {
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs).toEqual([
      // The heading row from 1024 px.
      "/pengelola/kamar/baru",
      // The "Kamar" card (Task 7): "Lihat semua" and the four chips.
      "/pengelola/kamar",
      "/pengelola/kamar",
      "/pengelola/kamar?status=tersedia",
      "/pengelola/kamar?status=terisi",
      "/pengelola/kamar?status=belum",
      // (3) the draft CONTOH-04, its details, (6) the available rooms.
      "/pengelola/kamar",
      "/pengelola/kamar/CONTOH-04",
      "/pengelola/bagikan",
      // "Aksi cepat" (Task 7): Tambah kamar, Bagikan, Poster, the catalogue.
      "/pengelola/kamar/baru",
      "/pengelola/bagikan",
      "/pengelola/poster",
      "/",
      // "Promosikan kamar tersedia" (Task 7).
      "/pengelola/bagikan",
      "/pengelola/poster",
    ]);
    for (const old of ["Kelola kamar", "Indikator usaha", "Bagikan kamar kosong", "Poster cetak", "Tampilkan kamar nonaktif"]) {
      expect(html, old).not.toContain(old);
    }
    expect(html).not.toMatch(/<img|<iframe|Salin tautan|download|unduh/i);
    // (The "Kamar" card, given no rooms here, has its own empty line.)
    expect(html).not.toContain('data-testid="no-active-rooms"');
  });

  it("holds the Perlu perhatian card and none of the cards it replaced (panel-figma-v4 R8.1)", () => {
    expect(html).toContain(`>${ATTENTION_TITLE}</h2>`);
    for (const gone of [
      "completeness-card",
      "expired-available-from",
      "open-maintenance-card",
      "simulated-count",
      "dashboard-hidden-rooms",
    ]) {
      expect(html, gone).not.toContain(`data-testid="${gone}`);
    }
  });

  it("has Tambah kamar as the one blue button from 1024 px ([turunan PF19], R3.4)", () => {
    // max-lg:hidden, not hidden lg:inline-flex: the button class already
    // holds inline-flex, which wins over a plain hidden.
    expect(html).toContain(`class="${buttonClass({ variant: "primary", size: "md" })} max-lg:hidden"`);
    expect(html.match(/bg-primary text-surface/g)).toHaveLength(1);
    // Task 7 (R3.4, R9.4): the other filled button is the yellow "Bagikan" on
    // the blue card, far below, the one filled button of that screen.
    // (The count badge and the star tile are yellow too, but not buttons.)
    expect(html.match(/bg-accent text-ink hover:bg-accent-hover/g)).toHaveLength(1);
  });
});

describe("the Klik WhatsApp card (panel-figma-v4 R7.3, R7.5)", () => {
  it("shows the clicks of 30 days with the period and the note that manager clicks are not counted", () => {
    const html = render(summary());
    expect(html).toContain(`>${WHATSAPP_CLICKS_TITLE}</h2>`);
    expect(byTestId(html, "whatsapp-clicks-total")).toEqual(["7"]);
    expect(byTestId(html, "whatsapp-clicks-short-period")).toEqual([whatsappClicksShortPeriodText(PERIOD)]);
    expect(whatsappClicksShortPeriodText(PERIOD)).toBe("30 hari terakhir");
    expect(html).toContain('data-testid="whatsapp-clicks-details"');
    expect(html).toContain('data-testid="whatsapp-clicks-summary"');
    expect(html).toContain(WHATSAPP_CLICKS_DETAILS_LABEL);
    expect(byTestId(html, "whatsapp-clicks-period")).toEqual([whatsappClicksPeriodText(PERIOD)]);
    expect(whatsappClicksPeriodText(PERIOD)).toBe(
      `klik tombol WhatsApp di katalog, 30 hari terakhir (${formatWibDate(PERIOD.start)}–${formatWibDate(PERIOD.end)})`,
    );
    expect(byTestId(html, "whatsapp-clicks-note")).toEqual([WHATSAPP_CLICKS_NOTE]);
    expect(WHATSAPP_CLICKS_NOTE).toContain("Klik dari sesi pengelola tidak dihitung");
    // Aligns all four top cards in one stretched row from 1024 px.
    expect(html).toContain("lg:grid-cols-4 lg:items-stretch");
    expect(html).toContain("lg:contents");
    // Never named renting or interest (CLAUDE.md section 7).
    for (const word of ["disewa", "penyewaan", "peminat", "diminati"]) expect(html).not.toContain(word);
  });

  it("shows 0 when there was no click, and its own failure without a number when the read failed", () => {
    expect(byTestId(render(summary(), extras({ whatsappClicks: settledOk({ total: 0, period: PERIOD }) })), "whatsapp-clicks-total")).toEqual([
      "0",
    ]);
    const failed = render(summary(), extras({ whatsappClicks: SETTLED_FAILED }));
    expect(failed).not.toContain('data-testid="whatsapp-clicks-total"');
    expect(failed).toContain(`role="alert" data-testid="whatsapp-clicks-failed"`);
    expect(failed).toContain(WHATSAPP_CLICKS_FAILED_TEXT);
    // The rest of the dashboard stays.
    expect(byTestId(failed, "room-total")).toEqual([`6${TOTAL_LABEL}`]);
    expect(failed).toContain(ATTENTION_TITLE);
  });
});

// panel-figma-v4 R7.5, R8.7 ([turunan PF18]): one failed extra read changes
// only its own card or item.
describe("one failed extra read (panel-figma-v4 R7.5, R8.7)", () => {
  it.each([
    ["maintenance", "Catatan perawatan belum bisa dimuat."],
    ["faqDrafts", "Entri FAQ belum bisa dimuat."],
    ["profile", "Profil kost belum bisa dimuat."],
  ] as const)("%s: its item says so, the boxes and the other cards stay", (key, text) => {
    const html = render(summary(), extras({ [key]: SETTLED_FAILED }));
    expect(html).toContain(text);
    expect(html).toContain('data-failed="true"');
    expect(byTestId(html, "room-total")).toEqual([`6${TOTAL_LABEL}`]);
    expect(html.match(/data-testid="room-count"/g)).toHaveLength(3);
    expect(byTestId(html, "whatsapp-clicks-total")).toEqual(["7"]);
  });
});

describe("DashboardView, lines and times that are not there (R2.3; panel-figma-v4 R8.8)", () => {
  it("says there was no status update yet instead of an empty or made-up date", () => {
    const html = render(summary({ lastStatusUpdatedAt: null }));
    expect(byTestId(html, "status-updated-at")).toEqual([NO_STATUS_TIME_TEXT]);
    expect(html.match(/<time /g)).toHaveLength(1);
  });

  it("says there is nothing to look at when no item is there, without a badge", () => {
    const html = render(
      summary({ hiddenRooms: [], catalog: { byStatus: { available: 0, unconfirmed: 2, occupied: 4 }, drafts: 0 } }),
    );
    expect(byTestId(html, "attention-none")).toEqual([ATTENTION_NONE_TEXT]);
    expect(html).not.toContain('data-testid="attention-count"');
    expect(html).not.toContain('data-testid="attention-item"');
  });
});

// room-dashboard task 4 (R3.1, R3.2), with panel-figma-v4 R7.2, R7.4 (K8):
// the page reads the rooms once per request through the functions of
// /pengelola/kamar, with no cache and no summary store of its own, and starts
// the extra reads before it waits for the rooms.
describe("the dashboard page /pengelola (R3.1, R3.2; panel-figma-v4 R7.2, R7.4)", () => {
  const page = stripComments(readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "page.tsx"), "utf8"));

  it("reads listAdminRooms once and summarizes it with summarizeDashboard", () => {
    expect(page.match(/listAdminRooms\(\)/g)).toHaveLength(1);
    expect(page.match(/summarizeDashboard\(/g)).toHaveLength(1);
    expect(page).not.toMatch(/getRoomSummary|listPublicRooms|collection\(/);
  });

  it("starts the extra reads before it waits for the rooms, so they run in parallel", () => {
    expect(page.match(/readDashboardExtras\(now\)/g)).toHaveLength(1);
    expect(page.indexOf("readDashboardExtras(now)")).toBeLessThan(page.indexOf("await listAdminRooms()"));
  });

  it("gives the Kamar card the rooms of the same read (panel-figma-v4 R9.5, [turunan PF20])", () => {
    expect(page).toContain("recentRooms={recentCatalogRooms(rooms)}");
    expect(page).toContain("summarizeDashboard(rooms, now)");
  });

  it("caches nothing", () => {
    expect(page).not.toMatch(/use cache|unstable_cache|cacheLife|cacheTag|revalidate\s*=/);
  });
});

// panel-figma-v4 R5.11, R7.1 (Q6; [turunan PF15]): the blue phone header.
describe("DashboardHeader (panel-figma-v4 R5.11, R7.1)", () => {
  const html = renderToStaticMarkup(createElement(DashboardHeader, { kostName: "Kost CONTOH", today: COMPUTED_TIME }));

  it("greets without a heading, shows the WIB date, and holds the Keluar icon button with its name", () => {
    expect(html).toContain(`>${DASHBOARD_GREETING}</p>`);
    expect(DASHBOARD_GREETING).toBe("Halo, Pengelola");
    expect(html).toContain(`>${formatWibDate(COMPUTED_TIME)}</p>`);
    expect(html).not.toMatch(/<h[1-6]/);
    expect(html).toMatch(/<button type="submit"[^>]*class="[^"]*h-11 w-11[^"]*"[^>]*>.*<span class="sr-only">Keluar<\/span><\/button>/);
  });

  it("is blue with white focus lines, hidden from 1024 px and in print, and its circle is decoration", () => {
    expect(html).toMatch(/<header[^>]*class="on-primary [^"]*bg-primary[^"]*lg:hidden print:hidden"/);
    expect(html).toMatch(/<span aria-hidden="true" class="pointer-events-none absolute[^"]*"/);
  });

  it("is rendered by the page also when the rooms cannot be read", () => {
    const page = stripComments(readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "page.tsx"), "utf8"));
    const failure = page.slice(page.indexOf("<LoadFailed") - 120, page.indexOf("<LoadFailed"));
    expect(failure).toContain("{header}");
  });
});

describe("DashboardView without active rooms (R5.2, D4; panel-figma-v4 R7.8)", () => {
  it("keeps the numbers at 0 and offers to add a room, below 1024 px only, as the heading row has the same button there", () => {
    const html = render(EMPTY);
    expect(byTestId(html, "room-total")).toEqual([`0${TOTAL_LABEL}`]);
    expect(
      [...html.matchAll(/data-testid="room-count"[^>]*>.*?<dd[^>]*>(.*?)<\/dd>/g)].map(([, inner]) => inner.replace(/<[^>]+>/g, "")),
    ).toEqual(["0", "0", "0"]);
    expect(byTestId(html, "no-active-rooms")).toEqual([NO_ACTIVE_ROOMS_TEXT]);
    const lgClass = `${buttonClass({ variant: "primary", size: "lg" })} lg:hidden`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cta = html.match(new RegExp(`<a[^>]*class="${lgClass}"[^>]*>([^<]+)</a>`));
    expect(cta?.[0]).toContain('href="/pengelola/kamar/baru"');
    expect(cta?.[1]).toBe(ADD_ROOM_TEXT);
  });

  // panel-figma-v4 R9.4, K20, T13-1 ([turunan PF28]).
  it("shows Promosikan only with an available catalogue room, and keeps Bagikan and Poster in Aksi cepat", () => {
    const byStatus = (available: number, unconfirmed: number, occupied: number) =>
      summary({ total: available + unconfirmed + occupied, catalog: { byStatus: { available, unconfirmed, occupied }, drafts: 1 } });
    for (const [value, shown] of [
      [EMPTY, false],
      [byStatus(0, 2, 1), false],
      [byStatus(1, 0, 0), true],
    ] as const) {
      const html = render(value);
      expect(html.includes('data-testid="promote-card"')).toBe(shown);
      expect(html.match(/data-testid="quick-action"/g)).toHaveLength(4);
    }
  });

  it("still lists the drafts in Perlu perhatian, so no catalogue room does not read as no rooms (room-management R12.6; panel-figma-v4 R8.5)", () => {
    const html = render({ ...EMPTY, hiddenRooms: [{ code: "CONTOH-06", kind: "draft" }] });
    expect(byTestId(html, "no-active-rooms")).toEqual([NO_ACTIVE_ROOMS_TEXT]);
    expect(NO_ACTIVE_ROOMS_TEXT).toBe("Belum ada kamar di katalog.");
    expect(html).toContain('data-code="CONTOH-06"');
  });
});
