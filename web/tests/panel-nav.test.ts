import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { INDICATOR_ROUTES } from "@/lib/business-indicators";
import { CHAT_ANSWERS_ROUTE } from "@/lib/chat-topics";
import { OWNER_SUMMARY_ROUTE } from "@/lib/owner-summary";
import {
  activeSideItem,
  activeTab,
  BOTTOM_TABS,
  isFormPage,
  LAINNYA_ROUTE,
  MORE_ITEMS,
  NEW_ROOM_ROUTE,
  PANEL_HOME_ROUTE,
  PANEL_ROOMS_ROUTE,
  SIDE_MENU_ITEMS,
} from "@/lib/panel-nav";
import { PANEL_PATH } from "@/lib/panel-routes";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import { FAQ_PANEL_ROUTE } from "@/lib/schemas/faq";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";
import { MAINTENANCE_ROUTE } from "@/lib/schemas/maintenance-log";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// panel-figma-v4 Task 4 (R5.2 to R5.7, R5.9, R15.3; [turunan PF3, PF4, PF16]):
// the navigation list and the functions that pick the current tab.

const read = (file: string) => stripComments(readFileSync(path.join(webRoot, file), "utf8"));
const labels = (items: readonly { label: string }[]) => items.map((item) => item.label);

describe("the navigation list (R5.2, R5.3, R5.6)", () => {
  it("has the four bottom tabs in the Figma order", () => {
    expect(labels(BOTTOM_TABS)).toEqual(["Beranda", "Kamar", "Indikator", "Lainnya"]);
    expect(BOTTOM_TABS.map((item) => item.href)).toEqual([
      PANEL_HOME_ROUTE,
      PANEL_ROOMS_ROUTE,
      INDICATOR_ROUTES.page,
      LAINNYA_ROUTE,
    ]);
  });

  it("has the side menu of [turunan PF3]: the three main pages, then the pages of Lainnya", () => {
    expect(labels(SIDE_MENU_ITEMS)).toEqual([
      "Beranda",
      "Kamar",
      "Indikator",
      "Ringkasan",
      "Chatbot",
      "Biaya & aturan",
      "Perawatan",
      "Bagikan",
      "Poster",
      "Profil kost",
    ]);
  });

  it("links to the route constant of every page, with Biaya & aturan on /pengelola/faq (K10)", () => {
    const hrefs = Object.fromEntries(SIDE_MENU_ITEMS.map((item) => [item.label, item.href]));
    expect(hrefs).toEqual({
      Beranda: PANEL_PATH,
      Kamar: "/pengelola/kamar",
      Indikator: INDICATOR_ROUTES.page,
      Ringkasan: OWNER_SUMMARY_ROUTE,
      Chatbot: CHAT_ANSWERS_ROUTE,
      "Biaya & aturan": FAQ_PANEL_ROUTE,
      Perawatan: MAINTENANCE_ROUTE,
      Bagikan: PROMOTION_ROUTES.share,
      Poster: PROMOTION_ROUTES.poster,
      "Profil kost": KOST_PROFILE_ROUTE,
    });
  });

  it("does not prefetch Ringkasan, Chatbot, and Perawatan, and prefetches the rest as before (R5.6)", () => {
    expect(SIDE_MENU_ITEMS.filter((item) => !item.prefetch).map((item) => item.label)).toEqual([
      "Ringkasan",
      "Chatbot",
      "Perawatan",
    ]);
    expect(BOTTOM_TABS.every((item) => item.prefetch)).toBe(true);
    expect(MORE_ITEMS).toEqual(SIDE_MENU_ITEMS.slice(3));
  });
});

describe("activeTab and activeSideItem (R5.4)", () => {
  it.each([
    ["/pengelola", PANEL_HOME_ROUTE],
    ["/pengelola/kamar", PANEL_ROOMS_ROUTE],
    ["/pengelola/kamar/baru", PANEL_ROOMS_ROUTE],
    ["/pengelola/kamar/CONTOH-01", PANEL_ROOMS_ROUTE],
    ["/pengelola/indikator", INDICATOR_ROUTES.page],
    ["/pengelola/faq", LAINNYA_ROUTE],
    ["/pengelola/ringkasan", LAINNYA_ROUTE],
    ["/pengelola/lainnya", LAINNYA_ROUTE],
    ["/pengelola/kamarku", LAINNYA_ROUTE],
  ])("the tab of %s is %s", (pathname, tab) => {
    expect(activeTab(pathname)).toBe(tab);
  });

  it.each([
    ["/pengelola", PANEL_HOME_ROUTE],
    ["/pengelola/kamar/CONTOH-01", PANEL_ROOMS_ROUTE],
    ["/pengelola/faq", FAQ_PANEL_ROUTE],
    ["/pengelola/poster", PROMOTION_ROUTES.poster],
    ["/pengelola/lainnya", null],
  ])("the side-menu item of %s is %s", (pathname, item) => {
    expect(activeSideItem(pathname)).toBe(item);
  });
});

describe("isFormPage ([turunan PF4], R5.8)", () => {
  it.each([
    [NEW_ROOM_ROUTE, true],
    ["/pengelola/kamar/CONTOH-01", true],
    ["/pengelola/kamar", false],
    ["/pengelola/kamar/", false],
    ["/pengelola", false],
    ["/pengelola/lainnya", false],
    ["/pengelola/kamar/CONTOH-01/foto", false],
  ])("%s is a form page: %s", (pathname, expected) => {
    expect(isFormPage(pathname)).toBe(expected);
  });
});

describe("the navigation component (R5.5, R5.6, R5.9, R15.3)", () => {
  const nav = read("components/panel/panel-nav.tsx");

  it("reads no data, cookie, or server module, and has no count or badge", () => {
    expect(nav).toMatch(/^"use client";/);
    expect(nav).not.toMatch(/lib\/server|firebase|firestore|cookies\(|listAdminRooms|AdminGate/i);
    expect(read("lib/panel-nav.ts")).not.toMatch(/^import (?!type)/m);
  });

  it("passes each item's prefetch on, marks the current page, and is hidden in print", () => {
    expect(nav.match(/prefetch=\{item\.prefetch\}/g)).toHaveLength(2);
    expect(nav.match(/aria-current=\{current \? "page" : undefined\}/g)).toHaveLength(2);
    expect(nav.match(/<nav\b[^>]*print:hidden/g)).toHaveLength(2);
    expect(nav).toContain("isFormPage(pathname) ? null");
  });

  it("is in the panel layout, which no longer has the old header", () => {
    const layout = read("app/pengelola/(panel)/layout.tsx");
    expect(layout).toContain("<PanelNav ");
    expect(layout).not.toMatch(/PanelHeader|bg-panel/);
    expect(layout).toMatch(/max-w-\[640px\]/);
    expect(layout).toMatch(/lg:max-w-\[960px\]/);
  });

  it("opens the public catalogue in a new tab from the side menu and from Lainnya (R5.3, R5.7)", () => {
    for (const file of ["components/panel/panel-nav.tsx", "app/pengelola/(panel)/lainnya/page.tsx"]) {
      expect(read(file), file).toMatch(/href="\/"\s+target="_blank"\s+rel="noopener"/);
    }
  });

  it("puts Keluar in the side menu, on Lainnya, in the blue dashboard header, and on the session failure view (R5.11, Q6, [turunan PF14])", () => {
    expect(nav).toContain('<SignOutButton variant="side" />');
    expect(read("app/pengelola/(panel)/lainnya/page.tsx")).toContain('<SignOutButton variant="row" />');
    expect(read("components/dashboard/dashboard-view.tsx")).toContain('<SignOutButton variant="icon" />');
    expect(read("components/panel/admin-gate.tsx")).toContain('<SignOutButton variant="row" />');
  });
});
