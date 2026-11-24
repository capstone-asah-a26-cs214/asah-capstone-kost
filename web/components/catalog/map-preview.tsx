"use client";

import { useState } from "react";
import { MapPinIcon } from "@/components/ui/icons";
import { OSM_COPYRIGHT_URL, osmEmbedUrl } from "@/lib/map-links";
import { PLACEHOLDER_PATTERN_CLASS } from "./photo-placeholder";

// The opt-in map of the public pages (public-catalog R5.3, R5.4, R5.8, R6.4;
// C10). Until the visitor taps "Tampilkan peta", nothing here loads anything
// from OpenStreetMap or any other map service: the box is drawn by the page
// itself. After the tap, an iframe of the OpenStreetMap embed takes the same
// 240 px, so the page does not shift.
//
// The iframe sends a Referer with the origin of kost-web only, never the path
// of the page (strict-origin-when-cross-origin). The Tile Usage Policy of the
// OSMF forbids a Referrer-Policy that drops the Referer (owner, 24 November
// 2026). The attribution is always shown next to the map, before and after it
// loads.
//
// A failing iframe cannot be detected reliably, so the address and the
// Google Maps link stay outside this component (R5.4).

export const SHOW_MAP_LABEL = "Tampilkan peta";
export const MAP_SOURCE_TEXT = "Peta dimuat dari OpenStreetMap.";
export const MAP_REFERRER_POLICY = "strict-origin-when-cross-origin";

type Props = { lat: number; lng: number; title: string };

export function MapPreview({ lat, lng, title }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div className="space-y-1.5">
      {shown ? (
        <iframe
          src={osmEmbedUrl(lat, lng)}
          title={title}
          loading="lazy"
          referrerPolicy={MAP_REFERRER_POLICY}
          className="block h-[240px] w-full rounded-xl border-0"
        />
      ) : (
        <div
          data-testid="map-placeholder"
          className={`flex h-[240px] flex-col items-center justify-center gap-3 rounded-xl p-4 text-center text-placeholder-ink ${PLACEHOLDER_PATTERN_CLASS}`}
        >
          <MapPinIcon className="h-7 w-7 shrink-0" />
          <button
            type="button"
            onClick={() => setShown(true)}
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink hover:border-ink"
          >
            {SHOW_MAP_LABEL}
          </button>
          <p className="text-[13px] font-semibold">{MAP_SOURCE_TEXT}</p>
        </div>
      )}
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
    </div>
  );
}
