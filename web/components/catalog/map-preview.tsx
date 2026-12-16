"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { MapPinIcon } from "@/components/ui/icons";
import { OSM_COPYRIGHT_URL, osmEmbedUrl } from "@/lib/map-links";
import mapPreviewImage from "./map-preview-osm.webp";

// The opt-in map of the public pages (public-catalog R5.3, R5.4, R5.8, R6.4;
// C10, C23). Until the visitor taps the preview, nothing here connects to
// Google Maps, OpenStreetMap, or any external map service: a lightweight
// static OpenStreetMap WebP bundled with kost-web is rendered locally. After
// the tap, an iframe takes the exact same box height, so the page does not
// shift.
//
// When KOST_MAPS_EMBED_URL is configured, the iframe loads the official Google
// Maps embed (Bagikan > Sematkan peta, without an API key). When empty, it
// falls back to the OpenStreetMap embed with attribution and origin-only
// Referer per OSMF Tile Usage Policy (owner, 24 November 2026). While the
// static OpenStreetMap preview image is visible, OpenStreetMap ODbL
// attribution is always displayed.
//
// A failing image or iframe never hides the text address or the Google Maps
// link, which stay outside this component in SiteLocation (R5.4).

export const SHOW_MAP_LABEL = "Tampilkan peta";
export const MAP_SOURCE_TEXT_GOOGLE = "Peta dimuat dari Google Maps.";
export const MAP_SOURCE_TEXT = "Peta dimuat dari OpenStreetMap.";
export const MAP_PREVIEW_FAILED_TEXT = "Pratinjau peta belum bisa dimuat.";
export const MAP_REFERRER_POLICY = "strict-origin-when-cross-origin";

const MAP_PREVIEW_SRC = typeof mapPreviewImage === "string" ? mapPreviewImage : mapPreviewImage.src;
const MAP_PREVIEW_WIDTH = typeof mapPreviewImage === "string" ? 800 : mapPreviewImage.width;
const MAP_PREVIEW_HEIGHT = typeof mapPreviewImage === "string" ? 450 : mapPreviewImage.height;

export type MapPreviewSource =
  | { provider: "google"; embedUrl: string }
  | { provider: "osm"; lat: number; lng: number };

type Props = { source: MapPreviewSource; title: string; actionSlot?: ReactNode; wide?: boolean };

// [turunan RP6] Exact 240 px on mobile (< 768 px) and proportional 16:10
// height on tablet/desktop (at least 240 px) on both preview and iframe,
// preventing layout shift when the map is opened. public-redesign design.md
// 6.4: in the wide catalogue band the desktop map is 16:7.
const MAP_BOX_CLASS = "h-[240px] w-full md:h-auto md:aspect-[16/10] md:min-h-[240px]";
const WIDE_MAP_BOX_CLASS = `${MAP_BOX_CLASS} lg:aspect-[16/7]`;

export function MapPreview({ source, title, actionSlot, wide = false }: Props) {
  const [shown, setShown] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const boxClass = wide ? WIDE_MAP_BOX_CLASS : MAP_BOX_CLASS;
  const isGoogle = source.provider === "google";
  const src = isGoogle ? source.embedUrl : osmEmbedUrl(source.lat, source.lng);
  const sourceText = isGoogle ? MAP_SOURCE_TEXT_GOOGLE : MAP_SOURCE_TEXT;
  const showOsmAttribution = (!shown && !imageFailed) || !isGoogle;

  // Replay src when an image error happened before hydration attached onError.
  useEffect(() => {
    const node = imgRef.current;
    if (node && node.complete && node.naturalWidth === 0) {
      node.src = MAP_PREVIEW_SRC;
    }
  }, []);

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
        <button
          type="button"
          data-testid="map-placeholder"
          onClick={() => setShown(true)}
          className={`group relative block ${boxClass} cursor-pointer overflow-hidden rounded-xl border border-card-line bg-photo text-center transition-colors hover:border-primary`}
        >
          {imageFailed ? (
            <span
              data-testid="map-preview-failed"
              className="flex h-full w-full flex-col items-center justify-center gap-2.5 p-4 text-photo-ink"
            >
              <MapPinIcon className="h-7 w-7 shrink-0" />
              <span className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-[14px] leading-5 font-semibold text-ink shadow-card transition-colors group-hover:border-primary group-hover:text-primary-strong">
                {SHOW_MAP_LABEL}
              </span>
              <span className="text-[13px] font-medium">{MAP_PREVIEW_FAILED_TEXT}</span>
            </span>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- static pre-sized WebP map preview bundled by Next.js */}
              <img
                ref={imgRef}
                src={MAP_PREVIEW_SRC}
                alt=""
                width={MAP_PREVIEW_WIDTH}
                height={MAP_PREVIEW_HEIGHT}
                loading="lazy"
                decoding="async"
                onError={() => setImageFailed(true)}
                className="h-full w-full object-cover object-center"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-surface ring-2 ring-surface shadow-front"
              >
                <MapPinIcon className="h-5 w-5 shrink-0" />
              </span>
              <span className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
                <span className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-control-line bg-surface/95 px-4 text-[14px] leading-5 font-semibold text-ink shadow-card transition-colors group-hover:border-primary group-hover:text-primary-strong">
                  {SHOW_MAP_LABEL}
                </span>
              </span>
            </>
          )}
        </button>
      )}
      {(actionSlot || !shown || showOsmAttribution) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          {actionSlot}
          {(!shown || showOsmAttribution) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0 text-[12px] text-ink-3">
              {!shown && <p data-testid="map-source-note">{sourceText}</p>}
              {showOsmAttribution && (
                <p data-testid="map-attribution">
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
      )}
    </div>
  );
}
