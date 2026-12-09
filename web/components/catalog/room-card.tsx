import Link from "next/link";
import { StatusPill } from "@/components/ui/status-pill";
import { availableFromShortText } from "@/lib/available-from";
import { cardFacilityText } from "@/lib/catalog";
import {
  acLabel,
  cardStatusDate,
  formatMonthlyPrice,
  formatRupiah,
  formatWibDate,
  HOUSE_LABELS,
  photoAltText,
  shownStatus,
  SIMULATED_SHORT_LABEL,
} from "@/lib/room-format";
import { formatRoomArea, roomSize } from "@/lib/room-size";
import type { PublicRoom } from "@/lib/server/rooms";
import { NO_PHOTO_TEXT, PhotoPlaceholder } from "./photo-placeholder";
import { PhotoWithFallback } from "./photo-with-fallback";

// One room of the catalogue (public-catalog R1.2, R1.3, R1.5, R1.11, R2.5 to
// R2.7, R6.1, R7.4, R7.11), after docs/tampilan.md: the whole card is one
// link to the room page. The cover photo sits in a 190 px box with the status
// pill in its top left corner and the code plate across its bottom edge
// (public-refresh R3.5); under it the type with one small "Simulasi" label
// when needed, the price in ink, one line of house, AC, and the
// short status date (C17), and the facilities (C3). The pill is the only
// status text of an unconfirmed card (owner, 24 November 2026). There is no
// WhatsApp button on a card (R3.7); the room page has it.

export const roomPagePath = (code: string) => `/kamar/${code}`;

// [turunan C2] The first three cards load their photo at once.
export const EAGER_CARD_COUNT = 3;

// [turunan RP5] Keeps 190 px on mobile (< 768 px) and switches to a fixed 4:3
// frame on tablet/desktop where card width stays <= 420 px (<= 480 px
// THUMB_MAX_WIDTH), preventing upscaling past uploaded resolution.
const PHOTO_BOX_CLASS = "h-[190px] w-full md:h-auto md:aspect-[4/3]";
export const CARD_PHOTO_SIZES =
  "(min-width: 1280px) 270px, (min-width: 1024px) 340px, (min-width: 768px) calc(50vw - 34px), calc(100vw - 40px)";

// `priority` marks the first card of the catalogue, whose photo is the largest
// image of the first screen on a phone (Lighthouse audit, 8 December 2026).
export function RoomCard({ room, eager, priority = false }: { room: PublicRoom; eager: boolean; priority?: boolean }) {
  const [cover] = room.photos;
  const facilities = cardFacilityText(room.facilities);
  const status = shownStatus(room.status);
  const statusDate = cardStatusDate(room.status, room.statusUpdatedAt);
  const simulated = room.isDataSimulated || room.isStatusSimulated;
  const size = roomSize(room.roomLengthM, room.roomWidthM);
  return (
    <Link
      href={roomPagePath(room.code)}
      data-testid="room-card"
      data-code={room.code}
      data-status={status}
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-card-line bg-surface transition-colors hover:border-ink"
    >
      <div className="relative">
        {cover ? (
          <PhotoWithFallback
            src={`/foto/${room.code}/${cover.id}/thumb.webp`}
            srcSet={`/foto/${room.code}/${cover.id}/thumb.webp 480w, /foto/${room.code}/${cover.id}/large.webp 1280w`}
            alt={photoAltText(room.code, cover.altText)}
            width={cover.width}
            height={cover.height}
            sizes={CARD_PHOTO_SIZES}
            lazy={!eager}
            priority={priority}
            className={PHOTO_BOX_CLASS}
          />
        ) : (
          <PhotoPlaceholder label={NO_PHOTO_TEXT} className={PHOTO_BOX_CLASS} />
        )}
        <span className="absolute top-3 left-3">
          <StatusPill status={room.status} />
        </span>
        {/* public-refresh R3.5 (design.md 8): the code plate, half on the
            photo and half on the card body; the one element that breaks the
            edge of a section. */}
        <span
          data-testid="card-code"
          className="absolute bottom-0 left-4 max-w-[calc(100%-2rem)] translate-y-1/2 truncate rounded-[10px] border border-card-line bg-surface px-2.5 py-1 text-[15px] leading-5 font-extrabold text-ink shadow-front"
        >
          {room.code}
        </span>
      </div>
      <div className="flex flex-1 flex-col space-y-1.5 p-4 pt-8">
        <p className="break-words">
          <span className="text-sm text-ink-2">
            {room.roomType}
            {room.name ? ` · ${room.name}` : ""}
          </span>
          {simulated && (
            <>
              {" "}
              <span
                data-testid="simulated-label"
                className="inline-flex rounded-lg bg-simulated-bg px-2 py-0.5 align-middle text-[12px] leading-tight font-semibold text-simulated-ink"
              >
                {SIMULATED_SHORT_LABEL}
              </span>
            </>
          )}
        </p>
        <p data-testid="card-price">
          {room.monthlyPrice === null ? (
            <span className="text-base font-bold text-ink-2">{formatMonthlyPrice(null)}</span>
          ) : (
            <>
              <span className="text-[20px] leading-tight font-extrabold text-ink tabular-nums">{formatRupiah(room.monthlyPrice)}</span>{" "}
              <span className="text-[13px] text-ink-3">per bulan</span>
            </>
          )}
        </p>
        <p data-testid="card-facts" className="text-[13px] text-ink-2">
          {HOUSE_LABELS[room.houseLocation]} · {acLabel(room.hasAc)}
          {/* public-catalog R2.14 (C25): the area, only when the size is recorded. */}
          {size && (
            <>
              {" · "}
              <span data-testid="card-area">{formatRoomArea(size)}</span>
            </>
          )}
          {/* No date, and no separator, for an unconfirmed room and for a
              room without a stored time (R1.11, R2.3). */}
          {statusDate !== null && room.statusUpdatedAt && (
            <>
              {" · "}
              <time
                data-testid="status-date"
                dateTime={room.statusUpdatedAt}
                title={formatWibDate(room.statusUpdatedAt) ?? undefined}
              >
                {statusDate}
              </time>
            </>
          )}
        </p>
        {/* catalog-reach R3.1: an occupied room with a date in effect. */}
        {room.availableFrom !== null && (
          <p data-testid="card-available-from" className="text-[13px] font-semibold text-ink">
            {availableFromShortText(room.availableFrom)}
          </p>
        )}
        {facilities !== null && (
          <p data-testid="card-facilities" className="text-[13px] text-ink-3">
            {facilities}
          </p>
        )}
      </div>
    </Link>
  );
}
