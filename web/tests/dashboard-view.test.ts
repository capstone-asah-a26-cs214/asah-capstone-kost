import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ADD_ROOM_TEXT,
  COMPUTED_TIME_LABEL,
  DASHBOARD_TITLE,
  DashboardView,
  DRAFT_ROW_LABEL,
  DASHBOARD_GREETING,
  DashboardHeader,
  hiddenRoomRowText,
  NO_ACTIVE_ROOMS_TEXT,
  NO_STATUS_TIME_TEXT,
  simulatedCountText,
  STATUS_TIME_LABEL,
  TOTAL_LABEL,
  TOTAL_NOTE,
} from "@/components/dashboard/dashboard-view";
import { COUNTS_CAPTION, draftCountText, showHiddenRoomsText } from "@/components/rooms/room-list";
import { formatWibDate, formatWibDateTime } from "@/lib/room-format";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-dashboard task 3 (D3, D4): the dashboard view rendered on its own, for
// every state of the summary. The page around it is tested in Playwright.

const STATUS_TIME = "2026-11-20T03:00:00.000Z";
const COMPUTED_TIME = "2026-11-24T05:00:00.000Z";

// room-management R12.5, R12.6 (8 December 2026): the total is the sum of the
// boxes; the 3 drafts and 1 inactive room are behind one button.
const HIDDEN: DashboardSummary["hiddenRooms"] = [
  { code: "D1", kind: "draft" },
  { code: "D2", kind: "draft" },
  { code: "D3", kind: "draft" },
  { code: "X1", kind: "inactive" },
];

function summary(overrides: Partial<DashboardSummary> = {}): DashboardSummary {
  return {
    total: 6,
    catalog: { byStatus: { available: 3, unconfirmed: 2, occupied: 1 }, drafts: 3 },
    hiddenRooms: HIDDEN,
    simulated: 2,
    lastStatusUpdatedAt: STATUS_TIME,
    computedAt: COMPUTED_TIME,
    incompleteRooms: [],
    expiredAvailability: [],
    ...overrides,
  };
}

const render = (value: DashboardSummary) => renderToStaticMarkup(createElement(DashboardView, { summary: value }));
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
  const pattern = new RegExp(`data-testid="${id}"[^>]*>(.*?)</(?:p|dd|div)>`, "g");
  for (const match of html.matchAll(pattern)) found.push(match[1].replace(/<[^>]+>/g, ""));
  return found;
}

describe("DashboardView with rooms (R1, R2, R3.5)", () => {
  const html = render(summary());

  it("has the title and the total of catalogue rooms with its note (R1.1; room-management R12.5)", () => {
    expect(html).toContain(`<h1 id="dashboard-title"`);
    expect(html).toContain(`>${DASHBOARD_TITLE}</h1>`);
    expect(byTestId(html, "room-total")).toEqual([`6${TOTAL_LABEL}`]);
    expect(TOTAL_LABEL).toBe("kamar di katalog");
    expect(html).toContain(TOTAL_NOTE);
  });

  it("has exactly the three count boxes of /pengelola/kamar, with their numbers, and the draft line (R1.3, R1.4, R1.10)", () => {
    expect(html).toContain(COUNTS_CAPTION);
    const boxes = [...html.matchAll(/data-testid="room-count" data-status="(\w+)"[^>]*><dt[^>]*>([^<]+)<\/dt><dd[^>]*>(\d+)<\/dd>/g)];
    expect(boxes.map(([, status, label, count]) => [status, label, count])).toEqual([
      ["available", "Tersedia", "3"],
      ["unconfirmed", "Belum terkonfirmasi", "2"],
      ["occupied", "Terisi", "1"],
    ]);
    expect(byTestId(html, "draft-count")).toEqual([draftCountText(3)]);
  });

  it("writes the simulated line (R1.9)", () => {
    expect(byTestId(html, "simulated-count")).toEqual(["Termasuk 2 kamar simulasi."]);
    expect(simulatedCountText(2)).toBe("Termasuk 2 kamar simulasi.");
  });

  it("puts the drafts and inactive rooms behind one closed button, each a link to its edit page (room-management R12.6)", () => {
    expect(html).toContain('<details data-testid="dashboard-hidden-rooms"');
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html).toContain(`<span>${showHiddenRoomsText(4)}</span>`);
    expect(showHiddenRoomsText(4)).toBe("Tampilkan kamar nonaktif (4)");
    const rows = [...html.matchAll(/data-testid="dashboard-hidden-room"[^>]*href="([^"]+)">([^<]+)<\/a>/g)].map(
      ([, href, text]) => [href, text],
    );
    expect(rows).toEqual([
      ["/pengelola/kamar/D1", hiddenRoomRowText("D1", "draft")],
      ["/pengelola/kamar/D2", hiddenRoomRowText("D2", "draft")],
      ["/pengelola/kamar/D3", hiddenRoomRowText("D3", "draft")],
      ["/pengelola/kamar/X1", hiddenRoomRowText("X1", "inactive")],
    ]);
    expect(hiddenRoomRowText("D1", "draft")).toBe("Kamar D1 · draf");
    expect(hiddenRoomRowText("X1", "inactive")).toBe("Kamar X1 · tidak aktif");
    expect(html).not.toContain("tidak aktif, tidak dihitung");
  });

  it("shows both times in WIB inside time elements (R2.1, R2.2)", () => {
    expect(html).toContain(STATUS_TIME_LABEL);
    expect(html).toContain(COMPUTED_TIME_LABEL);
    expect(html).toContain(`<time dateTime="${STATUS_TIME}">${formatWibDateTime(STATUS_TIME)}</time>`);
    expect(html).toContain(`<time dateTime="${COMPUTED_TIME}">${formatWibDateTime(COMPUTED_TIME)}</time>`);
    expect(html).not.toContain(NO_STATUS_TIME_TEXT);
  });

  // panel-figma-v4 R5.1 (K10), replacing the test of the ten links: the
  // dashboard holds no row of links any more (the navigation of
  // lib/panel-nav.ts leads to those pages; tests/panel-nav.test.ts), and
  // still nothing to export the summary (R4.5).
  it("has no row of page links, only the hidden rooms and the maintenance link, and nothing to export the summary (R4.5; panel-figma-v4 R5.1)", () => {
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
    expect(hrefs).toEqual([
      // room-management R12.6: the hidden rooms, behind the closed button.
      "/pengelola/kamar/D1",
      "/pengelola/kamar/D2",
      "/pengelola/kamar/D3",
      "/pengelola/kamar/X1",
    ]);
    for (const old of ["Kelola kamar", "Indikator usaha", "Bagikan kamar kosong", "Poster cetak", "Lihat katalog"]) {
      expect(html, old).not.toContain(old);
    }
    // The only picture is the chevron of the hidden-rooms button
    // (room-management R12.6): no image, QR code, or frame to export.
    expect(html.replace(/<svg[^>]*data-icon="chevron-down"[^>]*>.*?<\/svg>/g, "")).not.toMatch(
      /<img|<svg|<iframe|Salin tautan|download|unduh/i,
    );
    expect(html).not.toContain(NO_ACTIVE_ROOMS_TEXT);
  });
});

describe("DashboardView, lines and times that are not there (R1.9, R2.3; room-management R12.6)", () => {
  it("leaves out the hidden-rooms button and the simulated line when they are zero", () => {
    const html = render(summary({ hiddenRooms: [], simulated: 0 }));
    expect(html).not.toContain("dashboard-hidden-rooms");
    expect(html).not.toContain("Tampilkan kamar nonaktif");
    expect(html).not.toContain('data-testid="simulated-count"');
    expect(html).not.toContain("kamar simulasi");
  });

  it("leaves out only the part that is zero when the other one is shown", () => {
    const onlyHidden = render(summary({ hiddenRooms: [{ code: "X1", kind: "inactive" }], simulated: 0 }));
    expect(onlyHidden).toContain(`<span>${showHiddenRoomsText(1)}</span>`);
    expect(onlyHidden).not.toContain('data-testid="simulated-count"');
    const onlySimulated = render(summary({ hiddenRooms: [], simulated: 1 }));
    expect(byTestId(onlySimulated, "simulated-count")).toEqual([simulatedCountText(1)]);
    expect(onlySimulated).not.toContain("dashboard-hidden-rooms");
  });

  it("labels a draft row of the completeness card 'draf', and only the drafts (room-management R12.7)", () => {
    const html = render(
      summary({
        incompleteRooms: [
          { code: "A-1", reasons: ["no_photo"], isDraft: false },
          { code: "D1", reasons: ["no_size"], isDraft: true },
        ],
      }),
    );
    const rows = [...html.matchAll(/data-testid="completeness-row" data-code="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
      ([, code, inner]) => [code, inner.includes('data-testid="completeness-draft"')],
    );
    expect(rows).toEqual([
      ["A-1", false],
      ["D1", true],
    ]);
    expect(html).toContain(`>${DRAFT_ROW_LABEL}</span>`);
    expect(DRAFT_ROW_LABEL).toBe("draf");
  });

  it("says there was no status update yet instead of an empty or made-up date", () => {
    const html = render(summary({ lastStatusUpdatedAt: null }));
    expect(byTestId(html, "status-updated-at")).toEqual([NO_STATUS_TIME_TEXT]);
    expect(html.match(/<time /g)).toHaveLength(1);
  });
});

// room-dashboard task 4 (R3.1, R3.2): the page reads the rooms once per
// request through the functions of /pengelola/kamar, with no cache and no
// summary store of its own.
describe("the dashboard page /pengelola (R3.1, R3.2)", () => {
  const page = stripComments(readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "page.tsx"), "utf8"));

  it("reads listAdminRooms once and summarizes it with summarizeDashboard", () => {
    expect(page.match(/listAdminRooms\(\)/g)).toHaveLength(1);
    expect(page.match(/summarizeDashboard\(/g)).toHaveLength(1);
    expect(page).not.toMatch(/getRoomSummary|listPublicRooms|collection\(/);
  });

  it("caches nothing", () => {
    expect(page).not.toMatch(/use cache|unstable_cache|cacheLife|cacheTag|revalidate\s*=/);
  });
});

// panel-figma-v4 R5.11, R7.1 (Q6; [turunan PF15]): the blue phone header.
describe("DashboardHeader (panel-figma-v4 R5.11, R7.1)", () => {
  const html = renderToStaticMarkup(
    createElement(DashboardHeader, { kostName: "Kost CONTOH", today: COMPUTED_TIME }),
  );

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

describe("DashboardView without active rooms (R5.2, D4)", () => {
  it("keeps the numbers at 0 and offers to add a room", () => {
    const html = render(EMPTY);
    expect(byTestId(html, "room-total")).toEqual([`0${TOTAL_LABEL}`]);
    expect([...html.matchAll(/data-testid="room-count"[^>]*>.*?<dd[^>]*>(\d+)<\/dd>/g)].map(([, n]) => n)).toEqual([
      "0",
      "0",
      "0",
    ]);
    expect(byTestId(html, "no-active-rooms")).toEqual([NO_ACTIVE_ROOMS_TEXT]);
    expect(html).toContain(`href="/pengelola/kamar/baru"`);
    expect(html).toContain(`>${ADD_ROOM_TEXT}</a>`);
  });

  it("still offers the hidden-rooms button, so no catalogue room does not read as no rooms (room-management R12.6)", () => {
    const html = render({
      ...EMPTY,
      hiddenRooms: [
        { code: "X1", kind: "inactive" },
        { code: "X2", kind: "inactive" },
      ],
    });
    expect(byTestId(html, "no-active-rooms")).toEqual([NO_ACTIVE_ROOMS_TEXT]);
    expect(NO_ACTIVE_ROOMS_TEXT).toBe("Belum ada kamar di katalog.");
    expect(html).toContain(`<span>${showHiddenRoomsText(2)}</span>`);
  });
});
