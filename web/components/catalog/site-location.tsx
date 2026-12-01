import { MapPinIcon } from "@/components/ui/icons";
import { googleMapsUrl } from "@/lib/map-links";
import type { SiteInfo } from "@/lib/server/site";
import { MapPreview, type MapPreviewSource } from "./map-preview";

// The "Lokasi" card of the catalogue and the room page (public-catalog R5.1
// to R5.8). The address from KOST_ADDRESS is always shown, outside the map,
// so it never waits for the map and stays when the map fails (R5.4).
//
// When KOST_MAPS_EMBED_URL is set, the opt-in map uses the official Google
// Maps embed (no API key); otherwise it falls back to OpenStreetMap when both
// coordinates are set. When KOST_MAPS_URL is set, "Buka di Google Maps" opens
// that official place URL; otherwise it falls back to coordinate search when
// both coordinates are set. When none is set, only the address is shown (R5.5).

export const OPEN_IN_MAPS_LABEL = "Buka di Google Maps";

export function SiteLocation({ site, className }: { site: SiteInfo; className?: string }) {
  const point = site.mapLocation;
  const mapSource: MapPreviewSource | null = site.mapsEmbedUrl
    ? { provider: "google", embedUrl: site.mapsEmbedUrl }
    : point
      ? { provider: "osm", lat: point.lat, lng: point.lng }
      : null;
  const mapsHref = site.mapsUrl ?? (point ? googleMapsUrl(point.lat, point.lng) : null);

  return (
    <section
      aria-labelledby="site-location-title"
      data-testid="site-location"
      className={`space-y-3 rounded-2xl border border-card-line bg-surface p-4${className ? ` ${className}` : ""}`}
    >
      <h2 id="site-location-title" className="text-lg font-extrabold text-ink">
        Lokasi
      </h2>
      <p className="flex max-w-[70ch] items-start gap-2 text-[15px] text-ink">
        <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span data-testid="site-address">{site.address}</span>
      </p>
      {mapSource && <MapPreview source={mapSource} title={`Peta lokasi ${site.name}`} />}
      {mapsHref && (
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center text-base font-semibold text-accent underline transition-colors hover:text-accent-hover"
        >
          {OPEN_IN_MAPS_LABEL}
        </a>
      )}
    </section>
  );
}
