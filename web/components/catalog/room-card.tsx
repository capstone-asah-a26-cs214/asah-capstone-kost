import Link from "next/link";
import { StatusPill } from "@/components/ui/status-pill";
import { availableFromShortText } from "@/lib/available-from";
import { cardFacilityText, houseLabel } from "@/lib/catalog";
import {
  acLabel,
  cardStatusDate,
  formatMonthlyPrice,
  formatRupiah,
  formatWibDate,
  photoAltText,
  shownStatus,
  SIMULATED_SHORT_LABEL,
} from "@/lib/room-format";
import { formatRoomArea, roomSize } from "@/lib/room-size";
import type { PublicRoom } from "@/lib/server/rooms";
import { NO_PHOTO_TEXT, PhotoPlaceholder } from "./photo-placeholder";
import { PhotoWithFallback } from "./photo-with-fallback";

// One room of the catalogue as a row (public-redesign R6.1, R6.2; design.md
// 6.2; before that public-catalog R1.2, R1.3, R1.5, R1.11, R2.5 to R2.7,
// R6.1, R7.4, R7.11). The whole row is one link to the room page.
// - Phone: a 96 px photo on the left over two rows; on the right the code
//   plate (navy `sign`, white text) with the status pill, the type with one
//   small "Simulasi" label when needed, the facts line (house, AC, area,
//   short status date), the "Tersedia mulai" date when set, and the price in
//   ink; under both, across the row, the facilities.
// - From 768 px: a 176 x 132 photo, the plate, type, facts, and facilities in
//   the middle, and the price with "Lihat kamar" right aligned in a last
//   column.
// The house is always written in the facts line, "Letak belum dicatat" when
// it is empty or unknown (R4.3, R4.8); the facts are separated by commas, as in
// the row of design.md 6.1 (owner, 10 December 2026). The pill is the only status text of an
// unconfirmed row (owner, 24 November 2026). An occupied row is not faded.
// There is no WhatsApp button on a row (public-catalog R3.7); the room page
// has it.

export const roomPagePath = (code: string) => `/kamar/${code}`;

// [turunan C2] The first three rows load their photo at once.
export const EAGER_CARD_COUNT = 3;

const PHOTO_BOX_CLASS = "h-24 w-24 rounded md:h-[132px] md:w-[176px]";
// The photo is 96 px wide on a phone and 176 px from 768 px; the 480 px
// thumbnail covers both up to three device pixels per CSS pixel.
export const CARD_PHOTO_SIZES = "(min-width: 768px) 176px, 96px";

export const ROW_LINK_LABEL = "Lihat kamar";

// `priority` marks the first row of the catalogue, whose photo is the largest
// image of the first rows (Lighthouse audit, 8 December 2026).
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
      className="grid w-full grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-lg border border-card-line bg-surface p-2.5 text-ink transition-colors hover:border-ink md:grid-cols-[176px_minmax(0,1fr)_auto] md:gap-x-[18px] md:gap-y-1.5 md:p-3"
    >
      <div className="row-span-2 self-start">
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
            compact
            className={PHOTO_BOX_CLASS}
          />
        ) : (
          <PhotoPlaceholder label={NO_PHOTO_TEXT} compact className={PHOTO_BOX_CLASS} />
        )}
      </div>

      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="card-code"
            className="max-w-full truncate rounded bg-sign px-2 py-0.5 text-[15px] leading-5 font-bold tracking-[0.02em] text-surface"
          >
            {room.code}
          </span>
          <StatusPill status={room.status} />
        </p>
        <p data-testid="card-type" className="mt-1.5 text-[15px] leading-snug break-words">
          <span>
            {room.roomType}
            {room.name ? ` · ${room.name}` : ""}
          </span>
          {simulated && (
            <>
              {" "}
              <span
                data-testid="simulated-label"
                className="inline-flex rounded-lg bg-simulated-bg px-2 py-0.5 align-middle text-[12px] leading-tight font-bold text-simulated-ink"
              >
                {SIMULATED_SHORT_LABEL}
              </span>
            </>
          )}
        </p>
        <p data-testid="card-facts" className="mt-0.5 text-[13px] text-ink-2">
          {houseLabel(room.houseLocation)}, {acLabel(room.hasAc)}
          {/* public-catalog R2.14 (C25): the area, only when the size is recorded. */}
          {size && (
            <>
              {", "}
              <span data-testid="card-area">{formatRoomArea(size)}</span>
            </>
          )}
          {/* No date, and no separator, for an unconfirmed room and for a
              room without a stored time (R1.11, R2.3). */}
          {statusDate !== null && room.statusUpdatedAt && (
            <>
              {", "}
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
          <p data-testid="card-available-from" className="mt-0.5 text-[13px] font-bold text-ink">
            {availableFromShortText(room.availableFrom)}
          </p>
        )}
      </div>

      <div className="col-start-2 self-end md:col-start-3 md:row-span-2 md:row-start-1 md:flex md:flex-col md:items-end md:justify-between md:self-stretch md:text-right">
        <p data-testid="card-price" className="md:whitespace-nowrap">
          {room.monthlyPrice === null ? (
            <span className="text-base font-bold text-ink-2">{formatMonthlyPrice(null)}</span>
          ) : (
            <>
              <span className="text-[20px] leading-tight font-bold text-ink tabular-nums md:text-[24px]">
                {formatRupiah(room.monthlyPrice)}
              </span>{" "}
              <span className="text-sm whitespace-nowrap text-ink-2">per bulan</span>
            </>
          )}
        </p>
        <span
          data-testid="card-go"
          className="hidden min-h-11 items-center text-[15px] font-bold underline underline-offset-4 md:inline-flex"
        >
          {ROW_LINK_LABEL}
        </span>
      </div>

      {facilities !== null && (
        <p
          data-testid="card-facilities"
          className="col-span-2 border-t border-card-line pt-2 text-[13px] text-ink-3 md:col-span-1 md:col-start-2 md:row-start-2 md:border-0 md:pt-0"
        >
          {facilities}
        </p>
      )}
    </Link>
  );
}
