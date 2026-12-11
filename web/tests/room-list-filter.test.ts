import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chipCount, RoomStatusChips } from "@/components/rooms/room-status-chips";
import { roomFactsText } from "@/lib/room-facts";
import { parsePanelStatusFilter, ROOM_LIST_CHIPS, roomListHref } from "@/lib/room-list-filter";

// panel-figma-v4 Task 8 (R10.2 to R10.4, R10.6; [turunan PF22]): the status
// filter of /pengelola/kamar, read from `?status=`, and its chips.

const COUNTS = { byStatus: { available: 3, occupied: 2, unconfirmed: 0 }, drafts: 4 };

describe("parsePanelStatusFilter (R10.3)", () => {
  it("knows the three values of the chips", () => {
    expect(parsePanelStatusFilter({ status: "tersedia" })).toBe("available");
    expect(parsePanelStatusFilter({ status: "terisi" })).toBe("occupied");
    expect(parsePanelStatusFilter({ status: "belum" })).toBe("unconfirmed");
  });

  it("reads an empty, missing, unknown, upper case, or repeated value as Semua (null)", () => {
    expect(parsePanelStatusFilter()).toBeNull();
    expect(parsePanelStatusFilter({})).toBeNull();
    expect(parsePanelStatusFilter({ status: "" })).toBeNull();
    expect(parsePanelStatusFilter({ status: "apa" })).toBeNull();
    expect(parsePanelStatusFilter({ status: "available" })).toBeNull();
    expect(parsePanelStatusFilter({ status: "Tersedia" })).toBeNull();
    expect(parsePanelStatusFilter({ status: ["tersedia", "terisi"] })).toBeNull();
  });

  it("reads back every chip address", () => {
    for (const chip of ROOM_LIST_CHIPS) {
      const query = new URL(roomListHref(chip.status), "http://localhost").searchParams;
      const status = query.get("status");
      expect(parsePanelStatusFilter(status === null ? {} : { status })).toBe(chip.status);
    }
  });
});

describe("the status chips (R10.2, R10.3, R10.6)", () => {
  it("counts the catalogue rooms of each status, and all of them for Semua", () => {
    expect(chipCount(COUNTS, null)).toBe(5);
    expect(chipCount(COUNTS, "available")).toBe(3);
    expect(chipCount(COUNTS, "unconfirmed")).toBe(0);
  });

  it("are 44 px links named with their number, Belum in full, and only the current one is Lembut with aria-current", () => {
    const html = renderToStaticMarkup(
      createElement(RoomStatusChips, { counts: COUNTS, active: "occupied", testId: "room-list-chip", className: "chips" }),
    );
    const chips = [...html.matchAll(/<a([^>]*)>(.*?)<\/a>/g)].map(([, attributes, inner]) => ({
      attributes,
      name: inner.replace(/<[^>]+>/g, ""),
    }));
    expect(chips.map((chip) => chip.name)).toEqual(["Semua 5", "Tersedia 3", "Terisi 2", "Belum terkonfirmasi 0"]);
    expect(chips.map((chip) => chip.attributes.match(/href="([^"]+)"/)?.[1])).toEqual([
      "/pengelola/kamar",
      "/pengelola/kamar?status=tersedia",
      "/pengelola/kamar?status=terisi",
      "/pengelola/kamar?status=belum",
    ]);
    for (const chip of chips) expect(chip.attributes).toContain("min-h-11");
    const current = chips.filter((chip) => chip.attributes.includes('aria-current="page"'));
    expect(current).toHaveLength(1);
    expect(current[0].name).toBe("Terisi 2");
    expect(current[0].attributes).toContain("bg-primary-soft");
    expect(html).toContain('<span class="sr-only"> terkonfirmasi</span>');
  });

  it("marks Semua as current without a filter, and none on the dashboard card", () => {
    const all = renderToStaticMarkup(createElement(RoomStatusChips, { counts: COUNTS, active: null, testId: "c", className: "x" }));
    expect(all.match(/aria-current="page"/g)).toHaveLength(1);
    expect(all).toMatch(/data-status="all" aria-current="page"/);
    const card = renderToStaticMarkup(createElement(RoomStatusChips, { counts: COUNTS, testId: "c", className: "x" }));
    expect(card).not.toContain("aria-current");
  });
});

describe("the room list page and its rows (R10.6, R10.7)", () => {
  const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

  it("reads the rooms once and counts the chips from that read", () => {
    const page = read("app/pengelola/(panel)/kamar/page.tsx");
    expect(page.match(/listAdminRooms\(\)/g)).toHaveLength(1);
    expect(page).toContain("summarizeCatalogRooms(rooms)");
    expect(page).toContain("parsePanelStatusFilter(");
    expect(page).not.toContain("RoomCounts");
  });

  it("never prefetches a room's edit page from a row", () => {
    const list = read("components/rooms/room-list.tsx");
    const links = list.match(/<Link\b[\s\S]*?>/g) ?? [];
    const editLinks = links.filter((link) => link.includes("roomEditPath("));
    expect(editLinks).toHaveLength(2);
    for (const link of editLinks) expect(link).toContain("prefetch={false}");
  });

  it("writes the facts line as type, cooling, and house", () => {
    expect(roomFactsText({ roomType: "Tipe A", hasAc: true, houseLocation: "back" })).toBe("Tipe A · AC · belakang");
  });
});
