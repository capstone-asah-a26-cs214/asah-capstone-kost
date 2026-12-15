"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { photoAltText } from "@/lib/room-format";
import type { PublicRoomPhoto } from "@/lib/server/rooms";
import { NO_PHOTO_TEXT, PhotoPlaceholder } from "./photo-placeholder";
import { PhotoWithFallback } from "./photo-with-fallback";

// Room gallery (public-catalog R2.1, R2.6, R2.7, R7.1, R7.4; responsive-public
// R3, RP5):
// - Mobile (< 768 px): edge-to-edge full-bleed 270 px gallery with snap
//   scrolling. The #foto-k dots sit ON the photo, bottom centre, in a dark
//   translucent pill (repo owner, 3 December 2026), so no empty row is left
//   under the photo. Each dot has a 24 x 44 px tap area with no gap, so 8
//   photos (MAX_PHOTOS_PER_ROOM) fit at 360 px beside the counter.
// - The "k / N" counter and the dots show only with more than one photo.
// - Tablet (768-1023 px, public-figma-v4 Task 16, Figma 74:730): the phone
//   gallery, edge to edge, 16:10, with the dots, the counter, and prev/next
//   buttons; no thumbnail row (design.md 9.5 (h)).
// - Desktop (>= 1024 px): 4:3 gallery with 24 px corners, 44 px prev/next
//   buttons, "1 / N" counter, and 4-column grid of 96 px thumbnails with a
//   2 px blue edge on the current one (public-figma-v4 Task 14, Figma 65:110).
// Without JavaScript, snap scrolling and #foto-k links work natively.
//
// public-figma-v4 R14.1 (design.md 6.5 [asumsi Task 11] (f), (g)): 320 px
// high below 768 px. The content sheet overlaps the bottom 28 px of the photo
// there, so the dots and the counter sit 40 px above its edge. The chat
// launcher is not rendered on a room page below 1024 px (R14.6), so the
// counter is back at the bottom right, as in Figma 25:126. The round "Kembali"
// and "Bagikan" buttons are drawn over the gallery by the room page.

const PHOTO_BOX_CLASS = "h-[320px] w-full md:h-auto md:aspect-[16/10] lg:aspect-[4/3]";
export const GALLERY_PHOTO_SIZES = "(min-width: 1024px) 660px, 100vw";
export const THUMB_PHOTO_SIZES = "(min-width: 1024px) 150px, 80px";

export const photoAnchor = (index: number) => `foto-${index + 1}`;

type Props = { code: string; photos: PublicRoomPhoto[] };

export function RoomGallery({ code, photos }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list || photos.length <= 1) return;

    const handleScroll = () => {
      const width = list.clientWidth;
      if (width <= 0) return;
      const next = Math.round(list.scrollLeft / width);
      setActiveIndex(Math.max(0, Math.min(photos.length - 1, next)));
    };

    list.addEventListener("scroll", handleScroll, { passive: true });
    return () => list.removeEventListener("scroll", handleScroll);
  }, [photos.length]);

  if (photos.length === 0) {
    return (
      <div className="-mx-5 md:-mx-6 lg:mx-0">
        <PhotoPlaceholder label={NO_PHOTO_TEXT} className={`${PHOTO_BOX_CLASS} lg:rounded-3xl`} />
      </div>
    );
  }

  const total = photos.length;

  function scrollToIndex(targetIndex: number) {
    const clamped = (targetIndex + total) % total;
    setActiveIndex(clamped);
    const list = listRef.current;
    if (!list) return;
    // public-redesign R13.2: no smooth scroll under prefers-reduced-motion.
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    list.scrollTo({ left: clamped * list.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return (
    <div className="lg:space-y-2.5">
      <div className="relative -mx-5 md:-mx-6 lg:mx-0">
        <ul
          ref={listRef}
          aria-label="Galeri foto"
          data-testid="gallery"
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain lg:rounded-3xl [scrollbar-width:none]"
        >
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              id={photoAnchor(index)}
              data-testid="gallery-photo"
              data-photo-id={photo.id}
              className="relative w-full shrink-0 snap-start"
            >
              <PhotoWithFallback
                src={`/foto/${code}/${photo.id}/large.webp`}
                srcSet={`/foto/${code}/${photo.id}/thumb.webp 480w, /foto/${code}/${photo.id}/large.webp 1280w`}
                alt={photoAltText(code, photo.altText)}
                width={photo.width}
                height={photo.height}
                sizes={GALLERY_PHOTO_SIZES}
                priority={index === 0}
                lazy={index > 0}
                className={PHOTO_BOX_CLASS}
              />
              {total > 1 && (
                <span
                  data-testid="photo-counter"
                  className="absolute right-3 bottom-10 rounded-full bg-surface px-2.5 py-1 text-[12px] leading-4 font-semibold text-ink shadow-card lg:bottom-3"
                >
                  {index + 1} / {total}
                </span>
              )}
            </li>
          ))}
        </ul>

        {total > 1 && (
          <>
            {/* Below 1024 px: dots on the photo, 24 x 44 px tap areas */}
            <ul
              aria-label="Indikator foto"
              data-testid="gallery-dots"
              className="absolute bottom-10 left-1/2 flex h-6 -translate-x-1/2 items-center rounded-full bg-black/45 px-1.5 lg:hidden"
            >
              {photos.map((photo, index) => {
                const isCurrent = index === activeIndex;
                return (
                  <li key={photo.id} className="flex">
                    <a
                      href={`#${photoAnchor(index)}`}
                      onClick={(event) => {
                        event.preventDefault();
                        scrollToIndex(index);
                        window.history.replaceState(null, "", `#${photoAnchor(index)}`);
                      }}
                      aria-label={`Foto ${index + 1} dari ${total}`}
                      aria-current={isCurrent ? "true" : undefined}
                      data-testid="gallery-dot"
                      className="photo-dot -my-2.5 inline-flex h-11 w-6 items-center justify-center rounded-full"
                    >
                      <span
                        className={`h-2 w-2 rounded-full transition-colors ${
                          isCurrent ? "bg-white" : "bg-white/50"
                        }`}
                      />
                    </a>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex - 1)}
              aria-label="Foto sebelumnya"
              data-testid="gallery-prev"
              className="absolute top-1/2 left-3 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-control-line bg-surface/95 text-ink shadow-sm transition-colors hover:border-ink md:inline-flex"
            >
              <ChevronLeftIcon className="h-5 w-5 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex + 1)}
              aria-label="Foto berikutnya"
              data-testid="gallery-next"
              className="absolute top-1/2 right-3 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-control-line bg-surface/95 text-ink shadow-sm transition-colors hover:border-ink md:inline-flex"
            >
              <ChevronRightIcon className="h-5 w-5 shrink-0" />
            </button>
          </>
        )}
      </div>

      {/* Desktop (>= 1024 px): 4-column grid of thumbnails */}
      {total > 1 && (
        <ul
          aria-label="Pilih foto"
          data-testid="gallery-thumbs"
          className="hidden lg:grid lg:grid-cols-4 lg:gap-3"
        >
          {photos.map((photo, index) => {
            const isCurrent = index === activeIndex;
            return (
              <li key={photo.id} className="shrink-0 lg:shrink">
                <a
                  href={`#${photoAnchor(index)}`}
                  onClick={() => setActiveIndex(index)}
                  aria-current={isCurrent ? "true" : undefined}
                  data-testid="gallery-thumb"
                  className={`block h-16 w-20 overflow-hidden rounded-xl border transition-colors lg:h-24 lg:w-full ${
                    isCurrent
                      ? "border-2 border-ink lg:border-primary"
                      : "border-card-line hover:border-ink"
                  }`}
                >
                  <PhotoWithFallback
                    src={`/foto/${code}/${photo.id}/thumb.webp`}
                    alt={photoAltText(code, photo.altText)}
                    width={photo.width}
                    height={photo.height}
                    sizes={THUMB_PHOTO_SIZES}
                    lazy
                    className="h-full w-full"
                  />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
