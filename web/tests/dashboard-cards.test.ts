import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  MOST_ASKED_PANEL_FAILED_TEXT,
  MOST_ASKED_PANEL_NOTE,
  MOST_ASKED_PANEL_TITLE,
  mostAskedClicksText,
  PanelMostAsked,
} from "@/components/dashboard/panel-most-asked";
import {
  NEW_TAB_TEXT,
  POSTER_ITEM,
  PROMOTE_SHARE_CLASS,
  PROMOTE_TEXT,
  PROMOTE_TITLE,
  PromoteCard,
  QUICK_ACTIONS_TITLE,
  QuickActions,
  SHARE_ITEM,
} from "@/components/dashboard/quick-actions";
import {
  editRoomLabel,
  RECENT_ROOMS_ALL_TEXT,
  RECENT_ROOMS_EMPTY_TEXT,
  RecentRoomsCard,
  roomFactsText,
} from "@/components/dashboard/recent-rooms-card";
import { buttonClass } from "@/components/ui/button-class";
import { recentCatalogRooms, RECENT_ROOMS_LIMIT } from "@/lib/dashboard-recent-rooms";
import { MORE_ITEMS } from "@/lib/panel-nav";
import { formatClickPeriod, formatMonthlyPrice, PRICE_NOT_FILLED_LABEL, SIMULATED_SHORT_LABEL } from "@/lib/room-format";
import { ROOM_LIST_CHIPS, roomListHref } from "@/lib/room-list-filter";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import type { AdminRoom } from "@/lib/server/rooms";
import {
  MOST_ASKED_COUNT_LABEL,
  MOST_ASKED_EMPTY_MESSAGE,
  MOST_ASKED_SOURCE_LABEL,
  type MostAskedRooms,
} from "@/lib/server/whatsapp-clicks";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// panel-figma-v4 Task 7 (R9.1 to R9.5, R3.4, R3.5; [turunan PF20, PF21]):
// the cards of the lower dashboard, rendered on their own. Their place and
// sizes on the page are tested in e2e/dashboard.spec.ts.

const read = (file: string) => stripComments(readFileSync(path.join(webRoot, file), "utf8"));

function room(code: string, overrides: Partial<AdminRoom> = {}): AdminRoom {
  return {
    code,
    name: null,
    roomType: "Tipe A",
    monthlyPrice: null,
    roomLengthM: null,
    roomWidthM: null,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    status: "available",
    statusUpdatedAt: null,
    availableFrom: null,
    verificationStatus: "verified",
    isActive: true,
    dataSource: "manager",
    statusSource: "manager",
    photos: [],
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const at = (hour: number) => `2026-12-03T0${hour}:00:00.000Z`;

describe("recentCatalogRooms ([turunan PF20])", () => {
  it("keeps the catalogue rooms only, the latest status time first, without a time last, ties by code", () => {
    const rooms = [
      room("CONTOH-01", { statusUpdatedAt: at(1) }),
      room("CONTOH-02", { statusUpdatedAt: at(3) }),
      room("CONTOH-03", { statusUpdatedAt: null }),
      room("CONTOH-04", { statusUpdatedAt: at(3) }),
      room("CONTOH-05", { statusUpdatedAt: at(5), verificationStatus: "draft" }),
      room("CONTOH-06", { statusUpdatedAt: at(6), isActive: false }),
      room("CONTOH-07", { statusUpdatedAt: at(2) }),
    ];
    const before = rooms.map((entry) => entry.code);
    expect(recentCatalogRooms(rooms).map((entry) => entry.code)).toEqual([
      "CONTOH-02",
      "CONTOH-04",
      "CONTOH-07",
      "CONTOH-01",
      "CONTOH-03",
    ]);
    expect(rooms.map((entry) => entry.code)).toEqual(before);
  });

  it("returns at most six rooms", () => {
    expect(RECENT_ROOMS_LIMIT).toBe(6);
    const rooms = Array.from({ length: 9 }, (_, index) => room(`CONTOH-0${index + 1}`, { statusUpdatedAt: at(index) }));
    expect(recentCatalogRooms(rooms).map((entry) => entry.code)).toEqual([
      "CONTOH-09",
      "CONTOH-08",
      "CONTOH-07",
      "CONTOH-06",
      "CONTOH-05",
      "CONTOH-04",
    ]);
  });
});

describe("the room list chips (R10.2, K6)", () => {
  it("are Semua, Tersedia, Terisi, and Belum, as GET links, with Belum named in full", () => {
    expect(ROOM_LIST_CHIPS.map((chip) => [chip.label, chip.accessibleLabel, roomListHref(chip.status)])).toEqual([
      ["Semua", "Semua", "/pengelola/kamar"],
      ["Tersedia", "Tersedia", "/pengelola/kamar?status=tersedia"],
      ["Terisi", "Terisi", "/pengelola/kamar?status=terisi"],
      ["Belum", "Belum terkonfirmasi", "/pengelola/kamar?status=belum"],
    ]);
  });
});

const SUMMARY: DashboardSummary = {
  total: 4,
  catalog: { byStatus: { available: 1, unconfirmed: 1, occupied: 2 }, drafts: 0 },
  hiddenRooms: [],
  simulated: 0,
  lastStatusUpdatedAt: null,
  computedAt: "2026-12-03T05:00:00.000Z",
  incompleteRooms: [],
  expiredAvailability: [],
};

describe("the Kamar card from 1024 px (R9.5, Q2, [turunan PF20])", () => {
  const rooms = [
    room("CONTOH-02", { hasAc: true, status: "occupied", statusUpdatedAt: at(3) }),
    room("CONTOH-01", { monthlyPrice: 123, houseLocation: "back", statusUpdatedAt: at(1) }),
  ];
  const html = renderToStaticMarkup(createElement(RecentRoomsCard, { rooms, summary: SUMMARY }));

  it("is shown from 1024 px only and not in print", () => {
    expect(html).toMatch(/data-testid="recent-rooms-card" class="hidden [^"]*lg:block[^"]*print:hidden"/);
  });

  it("has the four chips with the catalogue numbers of the boxes, as links to the room list", () => {
    const chips = [...html.matchAll(/<a[^>]*data-testid="recent-rooms-chip"[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
      ([, href, inner]) => [href, inner.replace(/<[^>]+>/g, "")],
    );
    expect(chips).toEqual([
      ["/pengelola/kamar", "Semua 4"],
      ["/pengelola/kamar?status=tersedia", "Tersedia 1"],
      ["/pengelola/kamar?status=terisi", "Terisi 2"],
      ["/pengelola/kamar?status=belum", "Belum terkonfirmasi 1"],
    ]);
    expect(html).toContain('<span class="sr-only"> terkonfirmasi</span>');
    expect(html).toContain(`>${RECENT_ROOMS_ALL_TEXT}</a>`);
  });

  it("lists the rooms it is given in order, with facts, price, status, time, and a 44 px edit link each", () => {
    expect([...html.matchAll(/data-testid="recent-room" data-code="([^"]+)"/g)].map(([, code]) => code)).toEqual([
      "CONTOH-02",
      "CONTOH-01",
    ]);
    expect(roomFactsText(rooms[0])).toBe("Tipe A · AC · depan");
    expect(roomFactsText(rooms[1])).toBe("Tipe A · Tanpa AC · belakang");
    expect(html).toContain(PRICE_NOT_FILLED_LABEL);
    expect(html).toContain(formatMonthlyPrice(123));
    expect(html).toContain('data-status="occupied"');
    expect(html).toContain(`<time dateTime="${at(3)}"`);
    const edits = [...html.matchAll(/<a[^>]*aria-label="([^"]+)"[^>]*data-testid="recent-room-edit"[^>]*class="([^"]+)"[^>]*href="([^"]+)"/g)];
    expect(edits.map(([, label, , href]) => [label, href])).toEqual([
      [editRoomLabel("CONTOH-02"), "/pengelola/kamar/CONTOH-02"],
      [editRoomLabel("CONTOH-01"), "/pengelola/kamar/CONTOH-01"],
    ]);
    for (const [, , className] of edits) expect(className).toContain("h-11 w-11");
  });

  it("has no status control and no picture of a room", () => {
    expect(html).not.toMatch(/<button|<form|<input|role="radiogroup"|<img/);
  });

  it("says so when there is no catalogue room", () => {
    const empty = renderToStaticMarkup(createElement(RecentRoomsCard, { rooms: [], summary: SUMMARY }));
    expect(empty).toContain(RECENT_ROOMS_EMPTY_TEXT);
    expect(empty).not.toContain("<table");
  });

  it("never prefetches an edit page (catalog-reach R10.5, R10.6)", () => {
    const source = read("components/dashboard/recent-rooms-card.tsx");
    expect(source.match(/href=\{roomEditPath\(room\.code\)\}\s+prefetch=\{false\}/g)).toHaveLength(1);
  });
});

const PERIOD = { start: "2026-11-04", end: "2026-12-03", days: 30 };
function mostAsked(overrides: Partial<MostAskedRooms> = {}): MostAskedRooms {
  return {
    state: "ranked",
    rooms: [
      { rank: 1, code: "CONTOH-02", name: null, roomType: "Tipe A", whatsappClicks: 4, isSimulated: false },
      { rank: 2, code: "CONTOH-01", name: null, roomType: "Tipe B", whatsappClicks: 1, isSimulated: true },
    ],
    period: PERIOD,
    sourceLabel: MOST_ASKED_SOURCE_LABEL,
    countLabel: MOST_ASKED_COUNT_LABEL,
    emptyMessage: MOST_ASKED_EMPTY_MESSAGE,
    ...overrides,
  };
}

describe("Paling banyak ditanyakan on the dashboard (R9.1, R9.2, [turunan PF21])", () => {
  const render = (result: Parameters<typeof PanelMostAsked>[0]["result"]) =>
    renderToStaticMarkup(createElement(PanelMostAsked, { result }));

  it("shows the source, the period, the note that clicks are not tenants, and the clicks of each room as text", () => {
    const html = render(settledOk(mostAsked()));
    expect(html).toContain(`>${MOST_ASKED_PANEL_TITLE}</h2>`);
    expect(html).toContain(`${MOST_ASKED_SOURCE_LABEL}, ${formatClickPeriod(PERIOD)}. ${MOST_ASKED_PANEL_NOTE}`);
    expect(MOST_ASKED_PANEL_NOTE).toContain("bukan jumlah penyewa");
    expect([...html.matchAll(/data-testid="panel-most-asked-room" data-code="([^"]+)"/g)].map(([, code]) => code)).toEqual([
      "CONTOH-02",
      "CONTOH-01",
    ]);
    expect([...html.matchAll(/data-testid="panel-most-asked-clicks"[^>]*>([^<]+)</g)].map(([, text]) => text)).toEqual([
      mostAskedClicksText(4),
      mostAskedClicksText(1),
    ]);
    expect(mostAskedClicksText(4)).toBe("4 klik");
    // The bars are decoration, as wide as the clicks over the most clicks.
    expect(html).toMatch(/aria-hidden="true" class="block h-2 rounded-full bg-primary-soft"><span class="block h-2 rounded-full bg-primary" style="width:100%"/);
    expect(html).toContain('style="width:25%"');
    // Only the simulated room carries the label.
    expect(html.match(/data-testid="panel-most-asked-simulated"/g)).toHaveLength(1);
    expect(html).toContain(`>${SIMULATED_SHORT_LABEL}</span>`);
  });

  it("says there was no click in the period, with the source and the period still on screen", () => {
    const html = render(settledOk(mostAsked({ state: "empty", rooms: [] })));
    expect(html).toContain(MOST_ASKED_EMPTY_MESSAGE);
    expect(html).toContain(formatClickPeriod(PERIOD));
    expect(html).not.toContain('data-testid="panel-most-asked-room"');
  });

  it("shows its own failure, never a 0 or an empty message, when the read failed", () => {
    const html = render(SETTLED_FAILED);
    expect(html).toContain(`role="alert"`);
    expect(html).toContain(MOST_ASKED_PANEL_FAILED_TEXT);
    expect(html).not.toContain(MOST_ASKED_EMPTY_MESSAGE);
    expect(html).not.toMatch(/\b0 klik\b/);
  });

  it("does not import the catalogue card, and its yellow is the star tile with ink (R3.5)", () => {
    const source = read("components/dashboard/panel-most-asked.tsx");
    expect(source).not.toMatch(/components\/catalog/);
    expect(source).toContain("bg-accent text-ink");
  });
});

describe("Aksi cepat and Promosikan (R9.3, R9.4, R3.4, [turunan PF21])", () => {
  const quick = renderToStaticMarkup(createElement(QuickActions));
  const promote = renderToStaticMarkup(createElement(PromoteCard));

  it("Aksi cepat is shown below 1024 px only, with four 44 px links", () => {
    expect(quick).toMatch(/data-testid="quick-actions" class="[^"]*lg:hidden/);
    expect(quick).toContain(`>${QUICK_ACTIONS_TITLE}</h2>`);
    const links = [...quick.matchAll(/<a([^>]*)data-testid="quick-action"([^>]*)>/g)].map(([, a, b]) => `${a}${b}`);
    expect(links).toHaveLength(4);
    for (const link of links) expect(link).toContain("min-h-11");
    expect([...quick.matchAll(/data-testid="quick-action"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*data-testid="quick-action"/g)].map(
      ([, a, b]) => a ?? b,
    )).toEqual(["/pengelola/kamar/baru", "/pengelola/bagikan", "/pengelola/poster", "/"]);
  });

  it("opens the catalogue in a new tab and says so to a screen reader", () => {
    expect(quick).toMatch(/<a href="\/" target="_blank" rel="noopener"/);
    expect(quick).toContain(`<span class="sr-only"> ${NEW_TAB_TEXT}</span>`);
  });

  it("Promosikan is blue with the soft Poster, and Bagikan is yellow below 1024 px and a white outline from 1024 px (owner, 11 December 2026)", () => {
    expect(promote).toContain(`>${PROMOTE_TITLE}</h2>`);
    expect(promote).toContain(PROMOTE_TEXT);
    expect(promote).toMatch(/data-testid="promote-card" class="on-primary [^"]*bg-primary[^"]*"/);
    expect(promote).toContain(`data-testid="promote-share" class="${PROMOTE_SHARE_CLASS}"`);
    expect(PROMOTE_SHARE_CLASS.startsWith(buttonClass({ variant: "accent", size: "md", onPrimary: true }))).toBe(true);
    const wide = PROMOTE_SHARE_CLASS.split(" ").filter((name) => name.startsWith("lg:"));
    expect(wide).toEqual(["lg:border-[1.5px]", "lg:border-surface", "lg:bg-transparent", "lg:text-surface", "lg:hover:bg-surface/10"]);
    expect(promote).toContain(`class="${buttonClass({ variant: "soft", size: "md" })}"`);
  });

  it("keeps its circle out of the way of the text: decoration in the corner, content padded wider than the circle", () => {
    expect(promote).toMatch(/aria-hidden="true" data-testid="promote-circle" class="pointer-events-none absolute -right-8 -bottom-8 h-24 w-24/);
    expect(promote).toMatch(/data-testid="promote-content" class="relative [^"]*pr-16/);
  });

  it("links Bagikan and Poster with the prefetch of the panel navigation", () => {
    expect([SHARE_ITEM, POSTER_ITEM]).toEqual(MORE_ITEMS.filter((item) => item.href === "/pengelola/bagikan" || item.href === "/pengelola/poster"));
    const source = read("components/dashboard/quick-actions.tsx");
    expect(source.match(/prefetch=\{SHARE_ITEM\.prefetch\}/g)).toHaveLength(2);
    expect(source.match(/prefetch=\{POSTER_ITEM\.prefetch\}/g)).toHaveLength(2);
  });
});
