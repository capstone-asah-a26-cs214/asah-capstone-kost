import { photoAltText } from "@/lib/room-format";
import type { PublicRoomPhoto } from "@/lib/server/rooms";
import { NO_PHOTO_TEXT, PhotoPlaceholder } from "./photo-placeholder";
import { PhotoWithFallback } from "./photo-with-fallback";

// The photos of the room page (public-catalog R2.1, R2.6, R2.7, R7.1, R7.4;
// C11), without JavaScript: every large.webp in its stored order sits in one
// row that scrolls sideways inside itself and snaps to each photo, so the page
// never scrolls sideways. Each photo has id="foto-{k}" and a "{k} / {n}"
// marker; under the row, the thumbnails are links to #foto-{k}, which moves
// the row without a script. One photo gets "1 / 1" and no thumbnails; a room
// without photos gets one stand-in box of the same 290 px.

const PHOTO_BOX_CLASS = "h-[290px] w-full";

export const photoAnchor = (index: number) => `foto-${index + 1}`;

type Props = { code: string; photos: PublicRoomPhoto[] };

export function RoomGallery({ code, photos }: Props) {
  if (photos.length === 0) {
    return <PhotoPlaceholder label={NO_PHOTO_TEXT} className={`${PHOTO_BOX_CLASS} rounded-2xl`} />;
  }
  const total = photos.length;
  return (
    <div className="space-y-2">
      <ul
        aria-label="Galeri foto"
        data-testid="gallery"
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl [scrollbar-width:none]"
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
              alt={photoAltText(code, photo.altText)}
              width={photo.width}
              height={photo.height}
              priority={index === 0}
              lazy={index > 0}
              className={PHOTO_BOX_CLASS}
            />
            <span
              data-testid="photo-counter"
              className="absolute right-3 bottom-3 rounded-full bg-panel-bg px-2.5 py-1 text-[12px] font-semibold text-panel-ink"
            >
              {index + 1} / {total}
            </span>
          </li>
        ))}
      </ul>
      {total > 1 && (
        <ul aria-label="Pilih foto" className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {photos.map((photo, index) => (
            <li key={photo.id} className="shrink-0">
              <a
                href={`#${photoAnchor(index)}`}
                data-testid="gallery-thumb"
                className="block h-14 w-14 overflow-hidden rounded-xl border border-card-line"
              >
                <PhotoWithFallback
                  src={`/foto/${code}/${photo.id}/thumb.webp`}
                  alt={photoAltText(code, photo.altText)}
                  width={photo.width}
                  height={photo.height}
                  lazy
                  className="h-14 w-14"
                />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
