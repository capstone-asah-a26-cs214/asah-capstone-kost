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
import { publicButtonClass } from "./public-button";

// One room of the catalogue as a v4 card (public-figma-v4 R8.1, R8.4–R8.7;
// design.md 6.3, Figma 24:94 phone and 25:403 desktop; before that
// public-redesign R6 and public-catalog R1.2, R1.3, R1.5, R1.11, R2.5 to R2.7,
// R6.1, R7.4, R7.11). The whole card is one link to the room page, so the
// "Lihat kamar" button is only the visible part of that link (FV13).
// - Phone and 768–1023 px: the photo on top (180 px, corner 16) with the
//   status pill top left and the white code plate top right; under it the
//   title, the type line, the facts line (house and the short status date),
//   the chips (area when recorded, AC, facilities), and the price with the
//   soft "Lihat kamar" button.
// - From 1024 px: the photo 340 x 260 on the left, the same content right.
// AC is written once, as a chip (public-catalog "AC once"). The house is
// always written, "Letak belum dicatat" when it is empty or unknown (R4.8).
// The pill is the only status text of an unconfirmed card, which never gets a
// date (R8.5). There is no WhatsApp button on a card (Q5, public-catalog
// R3.7); the room page has it.

export const roomPagePath = (code: string) => `/kamar/${code}`;

// [turunan C2] The first three cards load their photo at once.
export const EAGER_CARD_COUNT = 3;

const PHOTO_BOX_CLASS = "h-[180px] w-full rounded-2xl lg:h-[260px] lg:w-[260px] xl:w-[340px]";
// The photo is the card width on a phone (up to 440 px), about half the page
// from 768 px, 260 px at 1024-1279 px (Figma 72:533), and 340 px from 1280 px
// (design.md 6.3 and 9.5 (d), [asumsi]).
export const CARD_PHOTO_SIZES = "(min-width: 1280px) 340px, (min-width: 1024px) 260px, (min-width: 768px) 45vw, 100vw";

export const ROW_LINK_LABEL = "Lihat kamar";

const CHIP_CLASS =
  "inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-[12px] leading-4 font-medium text-primary-strong";

// `priority` marks the first card of the catalogue, whose photo is the largest
// image of the first screen (Lighthouse audit, 8 December 2026).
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
      className="room-card group flex w-full flex-col gap-3 rounded-[20px] border border-card-line bg-surface p-3 text-ink shadow-card transition-colors hover:border-primary active:border-primary lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-5 xl:grid-cols-[340px_minmax(0,1fr)]"
    >
      <div className="relative overflow-hidden rounded-2xl lg:self-start">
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
            tone="photo"
            className={PHOTO_BOX_CLASS}
          />
        ) : (
          <PhotoPlaceholder label={NO_PHOTO_TEXT} tone="photo" className={PHOTO_BOX_CLASS} />
        )}
        <span className="absolute top-3 left-3">
          <StatusPill status={room.status} />
        </span>
        <span
          data-testid="card-code"
          className="absolute top-3 right-3 max-w-[50%] truncate rounded-lg bg-surface px-2.5 py-1 text-[13px] leading-[18px] font-semibold tracking-[0.02em] text-primary"
          translate="no"
        >
          {room.code}
        </span>
      </div>

      <div className="flex min-w-0 flex-col gap-2 px-1 pb-1 lg:py-1">
        {/* public-figma-v4 Task 21: the code is never machine-translated; "Kamar" may be. */}
        <h3 className="text-[18px] leading-[26px] font-semibold text-ink group-hover:underline">
          Kamar <span translate="no">{room.code}</span>
        </h3>
        <p data-testid="card-type" className="text-[13px] leading-5 break-words text-ink-3">
          <span>
            {room.roomType}
            {room.name ? `, ${room.name}` : ""}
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
        <p data-testid="card-facts" className="text-[13px] leading-5 text-ink-3">
          {houseLabel(room.houseLocation)}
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
          <p data-testid="card-available-from" className="text-[13px] leading-5 font-semibold text-ink">
            {availableFromShortText(room.availableFrom)}
          </p>
        )}
        <ul data-testid="card-chips" aria-label="Ringkasan kamar" className="flex flex-wrap gap-1.5">
          {/* public-catalog R2.14 (C25): the area, only when the size is recorded. */}
          {size && (
            <li data-testid="card-area" className={CHIP_CLASS}>
              {formatRoomArea(size)}
            </li>
          )}
          <li data-testid="card-ac" className={CHIP_CLASS}>
            {acLabel(room.hasAc)}
          </li>
          {facilities !== null && (
            <li data-testid="card-facilities" className={CHIP_CLASS}>
              {facilities}
            </li>
          )}
        </ul>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
          <p data-testid="card-price">
            {room.monthlyPrice === null ? (
              <span className="text-[15px] font-semibold text-ink-2">{formatMonthlyPrice(null)}</span>
            ) : (
              <>
                <span className="text-[20px] leading-7 font-bold tracking-[-0.2px] text-primary tabular-nums">
                  {formatRupiah(room.monthlyPrice)}
                </span>{" "}
                <span className="text-[13px] whitespace-nowrap text-ink-3">per bulan</span>
              </>
            )}
          </p>
          <span data-testid="card-go" className={`room-action ${publicButtonClass({ variant: "soft", size: "md" })}`}>
            {ROW_LINK_LABEL}
          </span>
        </div>
      </div>
    </Link>
  );
}
