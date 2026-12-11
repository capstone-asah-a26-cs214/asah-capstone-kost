import type { IconName } from "@/components/ui/icons";

// The navigation of the manager panel (spec panel-figma-v4 R5, K10, K11;
// design.md 6.1, [turunan PF3] order, PF16): one list for the bottom tabs
// (< 1024 px), the side menu (>= 1024 px), the Lainnya page, and the tests.
// Plain data and functions: no server code, no room or session data, no
// counts or badges (R5.5, R15.3), so the client navigation can import it
// without pulling anything else into the browser. The routes are written out
// here instead of imported, because their modules bring Zod and other code
// into the client bundle; web/tests/panel-nav.test.ts checks that each one
// equals the route constant of its page.

export type PanelNavItem = {
  // The label of the tab, menu item, and Lainnya row.
  label: string;
  href: string;
  icon: IconName;
  // false for the pages of business data (owner-insights R1.12, R4.7;
  // maintenance-log R4.7): no prefetch, so no data is fetched ahead into the
  // route cache (catalog-reach R10.5).
  prefetch: boolean;
};

export const PANEL_HOME_ROUTE = "/pengelola";
export const PANEL_ROOMS_ROUTE = "/pengelola/kamar";
export const PANEL_INDICATORS_ROUTE = "/pengelola/indikator";
export const LAINNYA_ROUTE = "/pengelola/lainnya";
export const NEW_ROOM_ROUTE = "/pengelola/kamar/baru";

export const LAINNYA_TITLE = "Lainnya";
export const LAINNYA_NOTE = "Halaman pengelola lain, katalog publik, dan tombol keluar.";
// The public catalogue opens in a new tab, so the panel stays open (R5.7).
export const VIEW_CATALOG_LABEL = "Lihat katalog";
export const VIEW_CATALOG_CARD_LABEL = "Lihat katalog publik";
export const VIEW_CATALOG_NOTE = "Membuka katalog publik di tab baru";
export const PANEL_NAV_LABEL = "Navigasi panel";
export const PANEL_NAME_LABEL = "Panel pengelola";

const HOME: PanelNavItem = { label: "Beranda", href: PANEL_HOME_ROUTE, icon: "home", prefetch: true };
const ROOMS: PanelNavItem = { label: "Kamar", href: PANEL_ROOMS_ROUTE, icon: "bed", prefetch: true };
const INDICATORS: PanelNavItem = { label: "Indikator", href: PANEL_INDICATORS_ROUTE, icon: "bar-chart", prefetch: true };
const LAINNYA: PanelNavItem = { label: LAINNYA_TITLE, href: LAINNYA_ROUTE, icon: "grid", prefetch: true };

// The pages behind "Lainnya" on a phone, in the order of the side menu
// ([turunan PF3]). "Biaya & aturan" is /pengelola/faq (K10).
export const MORE_ITEMS: readonly PanelNavItem[] = [
  { label: "Ringkasan", href: "/pengelola/ringkasan", icon: "printer", prefetch: false },
  { label: "Chatbot", href: "/pengelola/chatbot", icon: "message", prefetch: false },
  { label: "Biaya & aturan", href: "/pengelola/faq", icon: "info", prefetch: true },
  { label: "Perawatan", href: "/pengelola/perawatan", icon: "sliders", prefetch: false },
  { label: "Bagikan", href: "/pengelola/bagikan", icon: "share", prefetch: true },
  { label: "Poster", href: "/pengelola/poster", icon: "image", prefetch: true },
  { label: "Profil kost", href: "/pengelola/profil-kost", icon: "houses", prefetch: true },
];

// Bottom tabs below 1024 px (R5.2).
export const BOTTOM_TABS: readonly PanelNavItem[] = [HOME, ROOMS, INDICATORS, LAINNYA];

// Side menu from 1024 px (R5.3): the three main pages, then the others.
export const SIDE_MENU_ITEMS: readonly PanelNavItem[] = [HOME, ROOMS, INDICATORS, ...MORE_ITEMS];

function under(pathname: string, route: string): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

// The bottom tab that is current for a path (R5.4): Beranda only on
// /pengelola itself, Kamar for every room page, Indikator for its pages, and
// Lainnya for every other panel page.
export function activeTab(pathname: string): PanelNavItem["href"] {
  if (pathname === PANEL_HOME_ROUTE) return PANEL_HOME_ROUTE;
  if (under(pathname, PANEL_ROOMS_ROUTE)) return PANEL_ROOMS_ROUTE;
  if (under(pathname, PANEL_INDICATORS_ROUTE)) return PANEL_INDICATORS_ROUTE;
  return LAINNYA_ROUTE;
}

// The side-menu item that is current for a path: the item whose route the
// path is or is under; on /pengelola/lainnya none.
export function activeSideItem(pathname: string): PanelNavItem["href"] | null {
  if (pathname === PANEL_HOME_ROUTE) return PANEL_HOME_ROUTE;
  const item = SIDE_MENU_ITEMS.find((entry) => entry.href !== PANEL_HOME_ROUTE && under(pathname, entry.href));
  return item ? item.href : null;
}

// The add and edit pages of a room have their own back button and sticky
// save bar, so the bottom tabs are not rendered there below 1024 px
// ([turunan PF4], R5.8).
export function isFormPage(pathname: string): boolean {
  if (!pathname.startsWith(`${PANEL_ROOMS_ROUTE}/`)) return false;
  const rest = pathname.slice(PANEL_ROOMS_ROUTE.length + 1);
  return rest !== "" && !rest.includes("/");
}
