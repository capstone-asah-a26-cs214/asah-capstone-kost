import { MapPinIcon } from "@/components/ui/icons";
import { siteMapsHref } from "@/lib/map-links";
import type { SiteInfo } from "@/lib/server/site";
import { LOCATION_ANCHOR } from "./catalog-header";
import { MapPreview, type MapPreviewSource } from "./map-preview";
import { PanelTitle } from "./panel-title";

// The "Lokasi" card of the catalogue and the room page (public-catalog R5.1
// to R5.8; responsive-public R2, R3). The address from KOST_ADDRESS is always
// shown outside the map so it never waits for the map and stays when the map
// fails (R5.4).

export const OPEN_IN_MAPS_LABEL = "Buka di Google Maps";

type Props = {
  site: SiteInfo;
  className?: string;
  desktopTwoColumn?: boolean;
  // public-redesign design.md 6.4: the 16:7 desktop map of the catalogue band.
  wideMap?: boolean;
};

export function SiteLocation({ site, className, desktopTwoColumn = false, wideMap = false }: Props) {
  const point = site.mapLocation;
  const mapSource: MapPreviewSource | null = site.mapsEmbedUrl
    ? { provider: "google", embedUrl: site.mapsEmbedUrl }
    : point
      ? { provider: "osm", lat: point.lat, lng: point.lng }
      : null;
  const mapsHref = siteMapsHref(site);
  const twoCol = desktopTwoColumn && mapSource !== null;
  const mapsLink = mapsHref ? (
    <a
      href={mapsHref}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center text-base font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2${twoCol ? " lg:col-start-1 lg:row-start-2 lg:self-start" : ""}`}
    >
      {OPEN_IN_MAPS_LABEL}
    </a>
  ) : null;

  return (
    <section
      id={LOCATION_ANCHOR}
      aria-labelledby="site-location-title"
      data-testid="site-location"
      className={`md:scroll-mt-20 rounded-xl border border-card-line bg-surface p-5${className ? ` ${className}` : ""}`}
    >
      <div
        className={
          twoCol
            ? "space-y-3 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-5 lg:gap-y-1 lg:space-y-0"
            : ""
        }
      >
        <div className={twoCol ? "space-y-2.5 lg:col-start-1 lg:row-start-1" : "space-y-2.5"}>
          <PanelTitle id="site-location-title" icon={<MapPinIcon className="h-5 w-5" />}>
            Lokasi
          </PanelTitle>
          <p className="flex max-w-[70ch] items-start gap-2 text-[15px] text-ink">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
            <span data-testid="site-address">{site.address}</span>
          </p>
        </div>

        {mapSource && (
          <div className={twoCol ? "lg:col-start-2 lg:row-span-2 lg:row-start-1" : "mt-3"}>
            <MapPreview
              source={mapSource}
              title={`Peta lokasi ${site.name}`}
              actionSlot={!twoCol ? mapsLink : undefined}
              wide={wideMap}
            />
          </div>
        )}

        {twoCol ? mapsLink : !mapSource && mapsLink ? <div className="mt-1">{mapsLink}</div> : null}
      </div>
    </section>
  );
}
