"use client";

import { useState, type ReactNode } from "react";
import { MapPinIcon } from "@/components/ui/icons";
import { OSM_COPYRIGHT_URL, osmEmbedUrl } from "@/lib/map-links";
import { PLACEHOLDER_PATTERN_CLASS } from "./photo-placeholder";

// The opt-in map of the public pages (public-catalog R5.3, R5.4, R5.8, R6.4;
// C10, C23). Until the visitor taps "Tampilkan peta", nothing here loads
// anything from Google Maps, OpenStreetMap, or any other map service: the box
// is drawn by the page itself. After the tap, an iframe takes the same 240 px,
// so the page does not shift.
//
// When KOST_MAPS_EMBED_URL is configured, the iframe loads the official Google
// Maps embed (Bagikan > Sematkan peta, without an API key). When empty, it
// falls back to the OpenStreetMap embed with attribution and origin-only
// Referer per OSMF Tile Usage Policy (owner, 24 November 2026).
//
// A failing iframe cannot be detected reliably, so the address and the
// Google Maps link stay outside this component (R5.4).

export const SHOW_MAP_LABEL = "Tampilkan peta";
export const MAP_SOURCE_TEXT_GOOGLE = "Peta dimuat dari Google Maps.";
export const MAP_SOURCE_TEXT = "Peta dimuat dari OpenStreetMap.";
export const MAP_REFERRER_POLICY = "strict-origin-when-cross-origin";

export type MapPreviewSource =
  | { provider: "google"; embedUrl: string }
  | { provider: "osm"; lat: number; lng: number };

type Props = { source: MapPreviewSource; title: string; actionSlot?: ReactNode; wide?: boolean };

// [turunan RP6] Exact 240 px on mobile (< 768 px) and proportional 16:10
// height on tablet/desktop (at least 240 px) on both placeholder and iframe,
// preventing layout shift when the map is opened. public-redesign design.md
// 6.4: in the wide catalogue band the desktop map is 16:7.
const MAP_BOX_CLASS = "h-[240px] w-full md:h-auto md:aspect-[16/10] md:min-h-[240px]";
const WIDE_MAP_BOX_CLASS = `${MAP_BOX_CLASS} lg:aspect-[16/7]`;

export function MapPreview({ source, title, actionSlot, wide = false }: Props) {
  const [shown, setShown] = useState(false);
  const boxClass = wide ? WIDE_MAP_BOX_CLASS : MAP_BOX_CLASS;
  const isGoogle = source.provider === "google";
  const src = isGoogle ? source.embedUrl : osmEmbedUrl(source.lat, source.lng);
  const sourceText = isGoogle ? MAP_SOURCE_TEXT_GOOGLE : MAP_SOURCE_TEXT;

  return (
    <div>
      {shown ? (
        <iframe
          src={src}
          title={title}
          loading="lazy"
          referrerPolicy={MAP_REFERRER_POLICY}
          className={`block ${boxClass} rounded-xl border-0`}
        />
      ) : (
        <div
          data-testid="map-placeholder"
          className={`flex ${boxClass} flex-col items-center justify-center gap-3 rounded-xl p-4 text-center text-placeholder-ink ${PLACEHOLDER_PATTERN_CLASS}`}
        >
          <MapPinIcon className="h-7 w-7 shrink-0" />
          <button
            type="button"
            onClick={() => setShown(true)}
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-bold text-ink transition-colors hover:border-ink"
          >
            {SHOW_MAP_LABEL}
          </button>
          <p className="text-[13px] font-bold">{sourceText}</p>
        </div>
      )}
      {(actionSlot || !isGoogle) && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-0">
          {actionSlot}
          {!isGoogle && (
            <p data-testid="map-attribution" className="text-[12px] text-ink-3">
              ©{" "}
              {/* A standalone link, so it is as high as any other (R7.9). */}
              <a
                href={OSM_COPYRIGHT_URL}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center underline hover:text-ink"
              >
                kontributor OpenStreetMap
              </a>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
