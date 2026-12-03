import "server-only";

import { siteMapsHref } from "@/lib/map-links";
import { KOST_CAMPUS_OPTIONS, type StoredKostProfile } from "@/lib/schemas/kost-profile";
import type { SiteInfo } from "./site";

// The location reply of POST /api/chat (spec chatbot-conversation R14, contract
// 0.15, owner decision 3 December 2026). kost-ml only marks a question as
// "location" and sends a template without the address; the address is a public
// fact already shown on the catalogue, so kost-web writes it here, from its own
// configuration, at request time. The address never goes into a log or into
// chatEvents (R14.6): this module logs nothing. It does not import ml-client,
// which only the chat routes may import (tests/ml-boundary.test.ts).

export const CHAT_LOCATION_CLOSING = "Ada lagi yang ingin kakak tanyakan?";
export const CHAT_LOCATION_MAPS_HINT = 'Tekan "Buka di Google Maps" untuk melihat peta.';

type LocationSite = Pick<SiteInfo, "name" | "address" | "mapsUrl" | "mapLocation">;

const CAMPUS_LABELS: ReadonlyMap<string, string> = new Map(
  KOST_CAMPUS_OPTIONS.map((option) => [option.key, option.label]),
);

// "1.3" becomes "1,3": Indonesian decimals, as on the public pages.
function distanceText(km: number): string {
  return String(km).replace(".", ",");
}

export function composeLocationReply(
  site: LocationSite,
  profile: StoredKostProfile | null,
): { reply: string; maps_url: string | null } {
  const mapsUrl = siteMapsHref(site);
  const parts = [`${site.name} beralamat di ${site.address.trim()}.`];
  const campus = profile?.nearestCampus ? (CAMPUS_LABELS.get(profile.nearestCampus) ?? null) : null;
  if (campus) {
    const km = profile?.distNearestCampusKm;
    const distance = typeof km === "number" ? `, sekitar ${distanceText(km)} km` : "";
    parts.push(`Kampus terdekat yang tercatat: ${campus}${distance}.`);
  }
  if (mapsUrl) parts.push(CHAT_LOCATION_MAPS_HINT);
  parts.push(CHAT_LOCATION_CLOSING);
  return { reply: parts.join(" "), maps_url: mapsUrl };
}

// The reply kost-ml sent, with the location text and map link of kost-web when
// it is a location reply; any other reply is returned unchanged.
export function withLocation<T extends { reply: string; reply_type: string; maps_url: string | null }>(
  reply: T,
  site: LocationSite,
  profile: StoredKostProfile | null,
): T {
  if (reply.reply_type !== "location") return reply;
  return { ...reply, ...composeLocationReply(site, profile) };
}
