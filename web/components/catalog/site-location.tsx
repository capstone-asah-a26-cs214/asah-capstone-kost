import { MapPinIcon } from "@/components/ui/icons";
import { googleMapsUrl } from "@/lib/map-links";
import type { SiteInfo } from "@/lib/server/site";
import { MapPreview } from "./map-preview";

// The "Lokasi" card of the catalogue and the room page (public-catalog R5.1
// to R5.6). The address from KOST_ADDRESS is always shown, outside the map,
// so it never waits for the map and stays when the map fails (R5.4). Only
// with both coordinates set are there the opt-in map and the Google Maps
// link; with one missing, the card shows the address alone, without a
// broken link (R5.5). All three values come from the configuration (R5.6).

export const OPEN_IN_MAPS_LABEL = "Buka di Google Maps";

export function SiteLocation({ site }: { site: SiteInfo }) {
  const point = site.mapLocation;
  return (
    <section
      aria-labelledby="site-location-title"
      data-testid="site-location"
      className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
    >
      <h2 id="site-location-title" className="text-lg font-extrabold text-ink">
        Lokasi
      </h2>
      <p className="flex items-start gap-2 text-[15px] text-ink">
        <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <span data-testid="site-address">{site.address}</span>
      </p>
      {point && (
        <>
          <MapPreview lat={point.lat} lng={point.lng} title={`Peta lokasi ${site.name}`} />
          <a
            href={googleMapsUrl(point.lat, point.lng)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-base font-semibold text-accent underline hover:text-accent-hover"
          >
            {OPEN_IN_MAPS_LABEL}
          </a>
        </>
      )}
    </section>
  );
}
