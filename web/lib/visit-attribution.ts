// Client-side sessionStorage helpers for promotion source attribution and
// once-per-page-per-tab visit deduplication (spec business-indicators R2.3,
// R2.4; BI4). Only called from public pages (/ and /kamar/[code]); never
// touches storage on /pengelola/masuk. Every storage access is wrapped in
// try/catch so privacy-restricted browsers never throw.

import {
  FILTER_USAGE_KEYS,
  parsePromotionSource,
  TRAFFIC_SOURCE_PARAM,
  type FilterUsageKey,
  type TrafficSource,
} from "@/lib/traffic-source";

export const TRAFFIC_SOURCE_STORAGE_KEY = "kost_traffic_source";
export const VISITED_PAGES_STORAGE_KEY = "kost_visited_pages";

export type VisitFilterFlags = Record<FilterUsageKey, boolean>;

// Builds a canonical tab-session deduplication key (ignoring `dari` so reloads
// with or without `?dari=` never double-count, while distinct active filter
// states on `/` are each recorded once per tab session; BI4).
export function buildVisitPageKey(
  page: "katalog" | "kamar" | "biaya_dan_aturan",
  roomCode?: string,
  filters?: VisitFilterFlags,
): string {
  if (page === "kamar") return `kamar:${roomCode ?? ""}`;
  if (page === "biaya_dan_aturan") return "biaya_dan_aturan";
  if (!filters) return "katalog";
  const active = FILTER_USAGE_KEYS.filter((key) => filters[key] === true);
  return active.length > 0 ? `katalog:${active.join(",")}` : "katalog";
}

function readUrlPromotionSource(search: string): TrafficSource | null {
  try {
    const raw = new URLSearchParams(search).get(TRAFFIC_SOURCE_PARAM);
    return parsePromotionSource(raw);
  } catch {
    return null;
  }
}

// Captures a valid `?dari=poster|bagikan|tautan` from the URL into
// sessionStorage (ignoring unknown values such as legacy `label`) and returns
// the effective source (`poster` | `bagikan` | `tautan` | `langsung`).
export function captureAndResolveTrafficSource(
  search: string = typeof window !== "undefined" ? window.location.search : "",
): TrafficSource {
  const fromUrl = readUrlPromotionSource(search);
  try {
    if (fromUrl) {
      window.sessionStorage.setItem(TRAFFIC_SOURCE_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
    const stored = parsePromotionSource(window.sessionStorage.getItem(TRAFFIC_SOURCE_STORAGE_KEY));
    if (stored) return stored;
  } catch {
    if (fromUrl) return fromUrl;
  }
  return "langsung";
}

// Reads the current tab's traffic source for WhatsApp clicks without throwing.
export function resolveStoredTrafficSource(): TrafficSource {
  return captureAndResolveTrafficSource();
}

// Returns true if this pageKey has not yet been sent in this tab session, and
// marks it as visited; returns false if already sent. If sessionStorage is
// blocked, returns true so the first mount can still attempt one beacon.
export function claimVisitSlotInTab(pageKey: string): boolean {
  try {
    const raw = window.sessionStorage.getItem(VISITED_PAGES_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
    if (list.includes(pageKey)) return false;
    window.sessionStorage.setItem(VISITED_PAGES_STORAGE_KEY, JSON.stringify([...list, pageKey]));
    return true;
  } catch {
    return true;
  }
}
