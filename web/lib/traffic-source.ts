// Closed allow-list of traffic and promotion sources (spec business-indicators
// R2.1, R2.3, R2.5, R2.6). Plain constants and helpers without server or
// browser dependencies.

export const PROMOTION_SOURCES = ["poster", "label", "bagikan", "tautan"] as const;
export type PromotionSource = (typeof PROMOTION_SOURCES)[number];

export const TRAFFIC_SOURCES = ["poster", "label", "bagikan", "tautan", "langsung"] as const;
export type TrafficSource = (typeof TRAFFIC_SOURCES)[number];

export const TRAFFIC_SOURCE_PARAM = "dari";

export const FILTER_USAGE_KEYS = ["ac", "kmd", "rumah", "tersedia"] as const;
export type FilterUsageKey = (typeof FILTER_USAGE_KEYS)[number];

export const TRAFFIC_SOURCE_LABELS: Record<TrafficSource, string> = {
  poster: "Poster QR",
  label: "Label QR kamar",
  bagikan: "Teks bagikan",
  tautan: "Tautan dibagikan pengunjung",
  langsung: "Langsung",
};

export const FILTER_USAGE_LABELS: Record<FilterUsageKey, string> = {
  ac: "AC / Non-AC",
  kmd: "Kamar mandi dalam",
  rumah: "Rumah depan / belakang",
  tersedia: "Hanya tersedia",
};

export function parsePromotionSource(value: unknown): PromotionSource | null {
  if (typeof value !== "string") return null;
  return (PROMOTION_SOURCES as readonly string[]).includes(value) ? (value as PromotionSource) : null;
}

export function isTrafficSource(value: unknown): value is TrafficSource {
  return typeof value === "string" && (TRAFFIC_SOURCES as readonly string[]).includes(value);
}

// Appends ?dari=<source> or &dari=<source> cleanly to a public URL, replacing
// any existing `dari` query parameter so old sources are never forwarded.
export function appendTrafficSource(url: string, source: PromotionSource): string {
  const [base, rawQuery] = url.split("?", 2);
  if (!rawQuery) return `${base}?${TRAFFIC_SOURCE_PARAM}=${source}`;
  const kept = rawQuery
    .split("&")
    .filter((part) => part.length > 0 && !part.startsWith(`${TRAFFIC_SOURCE_PARAM}=`));
  kept.push(`${TRAFFIC_SOURCE_PARAM}=${source}`);
  return `${base}?${kept.join("&")}`;
}
