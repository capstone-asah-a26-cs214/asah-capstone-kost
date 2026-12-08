import { describe, expect, it } from "vitest";
import { googleMapsUrl, siteMapsHref } from "@/lib/map-links";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";
import { CHAT_LOCATION_CLOSING, CHAT_LOCATION_MAPS_HINT, composeLocationReply, withLocation } from "@/lib/server/chat-location";

// Spec chatbot-conversation R14 (contract 0.15): kost-web writes the location
// reply from its own configuration. Every value here is made up for the test.

const SITE = {
  name: "Kost Umik Susi",
  address: "Jalan Uji Lokasi No. 1, Surabaya",
  mapsUrl: "https://maps.example.test/kost-uji",
  mapLocation: { lat: -7.25, lng: 112.75 },
};

const PROFILE: StoredKostProfile = {
  gender: "putra",
  electricityIncluded: "tidak_diketahui",
  sharedFacilities: [],
  nearestCampus: "UPN_Veteran",
  distNearestCampusKm: 1.3,
  officialDataFrom: null,
  updatedAt: null,
};

describe("composeLocationReply (chatbot-conversation R14.3, R14.4)", () => {
  it("writes the address, the nearest campus, the map hint, and the closing", () => {
    expect(composeLocationReply(SITE, PROFILE)).toEqual({
      reply:
        "Kost Umik Susi beralamat di Jalan Uji Lokasi No. 1, Surabaya. Kampus terdekat yang tercatat: UPN Veteran, sekitar 1,3 km. " +
        `${CHAT_LOCATION_MAPS_HINT} ${CHAT_LOCATION_CLOSING}`,
      maps_url: SITE.mapsUrl,
    });
  });

  it("leaves the campus out without a profile or without a campus", () => {
    const expected = `Kost Umik Susi beralamat di Jalan Uji Lokasi No. 1, Surabaya. ${CHAT_LOCATION_MAPS_HINT} ${CHAT_LOCATION_CLOSING}`;
    expect(composeLocationReply(SITE, null).reply).toBe(expected);
    expect(composeLocationReply(SITE, { ...PROFILE, nearestCampus: null, distNearestCampusKm: null }).reply).toBe(expected);
  });

  it("builds the map link from the map point when KOST_MAPS_URL is not set", () => {
    const site = { ...SITE, mapsUrl: null };
    const reply = composeLocationReply(site, null);
    expect(reply.maps_url).toBe(googleMapsUrl(-7.25, 112.75));
    expect(siteMapsHref(site)).toBe(reply.maps_url);
  });

  it("keeps the address without a map button when no map link can be built (R14.5)", () => {
    const reply = composeLocationReply({ ...SITE, mapsUrl: null, mapLocation: null }, null);
    expect(reply).toEqual({
      reply: `Kost Umik Susi beralamat di Jalan Uji Lokasi No. 1, Surabaya. ${CHAT_LOCATION_CLOSING}`,
      maps_url: null,
    });
  });
});

describe("withLocation", () => {
  const base = { reply: "Alamat dan peta kost ada di bawah ini, kak.", maps_url: null, suggestions: ["Harga kamar AC"] };

  it("replaces the template of kost-ml only for a location reply and keeps the rest", () => {
    const located = withLocation({ ...base, reply_type: "location" }, SITE, null);
    expect(located.reply).toContain(SITE.address);
    expect(located.maps_url).toBe(SITE.mapsUrl);
    expect(located.suggestions).toEqual(["Harga kamar AC"]);
  });

  it("returns any other reply unchanged", () => {
    const answer = { ...base, reply_type: "answer" };
    expect(withLocation(answer, SITE, PROFILE)).toBe(answer);
  });
});
