import { MapPinIcon } from "@/components/ui/icons";
import { siteMapsHref } from "@/lib/map-links";
import type { SiteInfo } from "@/lib/server/site";
import { LOCATION_ANCHOR } from "./catalog-header";
import { MapPreview, type MapPreviewSource } from "./map-preview";
import { PanelTitle } from "./panel-title";
import { publicButtonClass } from "./public-button";

// The "Lokasi" card of the catalogue and the room page (public-catalog R5.1
// to R5.8; responsive-public R2, R3). The address from KOST_ADDRESS is always
// shown outside the map so it never waits for the map and stays when the map
// fails (R5.4).
//
// public-figma-v4 R13.1, R13.2 (design.md 6.2 Lokasi, Task 9 [asumsi] (a) to
// (c)): the white v4 card (corner 20, card shadow) and "Buka di Google Maps"
// as the outlined button of size md, the width of the card on a phone. The
// map keeps its 240 px minimum (Figma 150 px). Same component on the room
// page.

export const OPEN_IN_MAPS_LABEL = "Buka di Google Maps";
const MAPS_BUTTON_CLASS = `${publicButtonClass({ variant: "outline", size: "md" })} w-full md:w-auto`;

type Props = {
  site: SiteInfo;
  className?: string;
  enterOnScroll?: boolean;
  // public-redesign design.md 6.4: the 16:7 desktop map of the catalogue band.
  wideMap?: boolean;
};

// public-figma-v4 Task 14 (design.md 9.1 (a)): the room page dropped its
// two-column desktop variant; the card stacks title, address, and map with
// its button on every page.
export function SiteLocation({ site, className, wideMap = false, enterOnScroll = false }: Props) {
  const point = site.mapLocation;
  const mapSource: MapPreviewSource | null = site.mapsEmbedUrl
    ? { provider: "google", embedUrl: site.mapsEmbedUrl }
    : point
      ? { provider: "osm", lat: point.lat, lng: point.lng }
      : null;
  const mapsHref = siteMapsHref(site);
  const mapsLink = mapsHref ? (
    <a
      href={mapsHref}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="open-in-maps"
      className={MAPS_BUTTON_CLASS}
    >
      {OPEN_IN_MAPS_LABEL}
    </a>
  ) : null;

  return (
    <section
      id={LOCATION_ANCHOR}
      data-motion-section={enterOnScroll ? "" : undefined}
      aria-labelledby="site-location-title"
      data-testid="site-location"
      className={`md:scroll-mt-20 rounded-[20px] bg-surface p-5 shadow-card${className ? ` ${className}` : ""}`}
    >
      <div>
        <div className="space-y-2.5">
          <PanelTitle id="site-location-title" icon={<MapPinIcon className="h-5 w-5" />}>
            Lokasi
          </PanelTitle>
          <p className="flex max-w-[70ch] items-start gap-2 text-[15px] text-ink">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
            <span data-testid="site-address">{site.address}</span>
          </p>
        </div>

        {mapSource && (
          <div className="mt-3">
            <MapPreview source={mapSource} title={`Peta lokasi ${site.name}`} actionSlot={mapsLink} wide={wideMap} />
          </div>
        )}

        {!mapSource && mapsLink ? <div className="mt-1">{mapsLink}</div> : null}
      </div>
    </section>
  );
}
