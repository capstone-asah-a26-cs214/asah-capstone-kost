// Map links of the public pages (public-catalog R5.2, R5.3; C10). Plain
// functions without server or browser dependencies. Neither link needs an API
// key (Jawaban 3).

// [turunan C10] Half the side of the embedded map, in degrees.
export const MAP_BBOX_MARGIN = 0.005;

// Six decimals, so the URL carries no binary leftovers such as
// 0.7450000000000001 [turunan C10].
const round = (value: number) => Number(value.toFixed(6));

// The official Maps URLs format (R5.2).
export function googleMapsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

// The "Buka di Google Maps" target of the location card and of the chat
// location reply (chatbot-conversation R14.4): KOST_MAPS_URL, else a link from
// the map point, else none.
export function siteMapsHref(site: {
  mapsUrl: string | null;
  mapLocation: { lat: number; lng: number } | null;
}): string | null {
  if (site.mapsUrl) return site.mapsUrl;
  return site.mapLocation ? googleMapsUrl(site.mapLocation.lat, site.mapLocation.lng) : null;
}

// The OpenStreetMap embed with a marker on the point (R5.3, C10). It is only
// loaded after the visitor taps "Tampilkan peta" (R5.8).
export function osmEmbedUrl(lat: number, lng: number): string {
  const bbox = [lng - MAP_BBOX_MARGIN, lat - MAP_BBOX_MARGIN, lng + MAP_BBOX_MARGIN, lat + MAP_BBOX_MARGIN]
    .map(round)
    .join(",");
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
}

export const OSM_COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
