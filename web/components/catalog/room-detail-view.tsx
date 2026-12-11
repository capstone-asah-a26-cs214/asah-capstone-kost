import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowLeftIcon,
  BathIcon,
  BedIcon,
  CheckIcon,
  HousesIcon,
  MapPinIcon,
  RulerIcon,
  ShareIcon,
  SnowflakeIcon,
} from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/status-pill";
import { availableFromText } from "@/lib/available-from";
import { CHAT_ROOM_TRIGGER_LABEL } from "@/lib/chat-text";
import { acLabel, formatMonthlyPrice, formatRupiah, HOUSE_LABELS, shownStatus } from "@/lib/room-format";
import { PRIVATE_BATHROOM_LABEL } from "@/lib/room-filter";
import { formatRoomArea, formatRoomSize, roomSize } from "@/lib/room-size";
import type { PublicRoom } from "@/lib/server/rooms";
import type { SiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";
import { OpenChatButton } from "./open-chat-button";
import { PanelTitle } from "./panel-title";
import { publicButtonClass } from "./public-button";
import { RoomGallery } from "./room-gallery";
import { RoomStatusNote } from "./room-status";
import { SHARE_ROOM_ANCHOR, ShareRoom } from "./share-room";
import { SimulatedLabels } from "./simulated-labels";
import { SiteLocation } from "./site-location";
import { VisitTracker } from "./visit-tracker";
import { WhatsappBar } from "./whatsapp-bar";

// The room page /kamar/{code} (public-catalog R2–R5; responsive-public R3,
// RP4, RP11, RP12; public-figma-v4 R14, design.md 6.5 and [asumsi Task 11]):
// - Below 1024 px (Figma 25:126, 25:141, 25:267): the gallery first, from the
//   top edge of the screen, with the round "Kembali" and "Bagikan" buttons on
//   the photo; then the white content sheet that overlaps the photo by 28 px,
//   with the status pill, the type pill, the H1, the house row, and the date;
//   the four spec tiles (house, cooling, bathroom, size only when recorded);
//   "Fasilitas kamar"; "Yang perlu diketahui"; "Lokasi"; "Bagikan kamar ini"
//   (#bagikan); similar rooms; and the white bar stuck to the bottom with the
//   price, the soft chatbot button, and the blue WhatsApp button. The chat
//   launcher is not rendered there (R14.6, Q12).
// - Tablet (768-1023 px): the same order in a 768 px column, the gallery and
//   the sheet as rounded cards, Lokasi (3fr) | Bagikan (2fr).
// - Desktop (>= 1024 px, Task 14 waits for its frame): breadcrumb, grid 7:5.
//   Left: gallery, facts, facilities, what to know, location, share. Right,
//   sticky: the white room card (`room-summary-panel`) with the room data,
//   the price, the blue WhatsApp button, and the outlined chatbot button. The
//   colours follow v4 there too (R17.3): no navy board any more.
// The sheet and the bar sit in one panel on Desktop; below 1024 px the panel
// is `display: contents`, so the bar can stick to the bottom of the page.

export const BACK_TO_CATALOG_ARIA_LABEL = "Kembali ke katalog";
export const SHARE_ROOM_ARIA_LABEL = "Bagikan kamar ini";
export const ALL_ROOMS_LABEL = "Semua kamar";
export const FACILITIES_TITLE = "Fasilitas kamar";
// [turunan C21]
export const UNCONFIRMED_ASK_TEXT = "Tanyakan dulu ke pengelola apakah kamar ini masih kosong sebelum datang.";
export const NO_FACILITIES_TEXT = "Fasilitas belum dicatat.";
// public-catalog R2.12 (C25) [turunan]
export const SIZE_TILE_LABEL = "Ukuran";

// [turunan RP11] Factual bathroom tile derived strictly from room.facilities.
export function bathroomTileLabel(facilities: readonly string[]): string {
  if (facilities.includes(PRIVATE_BATHROOM_LABEL)) return "Dalam";
  if (facilities.some((item) => /kamar mandi luar|km luar/i.test(item))) return "Luar";
  return "Belum dicatat";
}

type Props = {
  room: PublicRoom;
  site: SiteInfo;
  shareUrl: string;
  actionSlot?: ReactNode;
  knowSlot?: ReactNode;
};

// One spec tile (Figma 25:141): a light blue circle with the icon, the value,
// then the label. The <dt> comes first in the DOM and is drawn under the
// value (flex-col-reverse); the icon sits inside the <dt>, positioned, so the
// <dl> keeps only <div>, <dt>, and <dd>.
function Fact({ label, icon, testId, children }: { label: string; icon: ReactNode; testId?: string; children: ReactNode }) {
  return (
    <div data-testid={testId} className="relative flex min-w-0 flex-col-reverse items-center gap-0.5 pt-14 text-center">
      <dt className="text-[12px] leading-4 text-ink-3">
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-primary-soft text-primary-strong"
        >
          {icon}
        </span>
        {label}
      </dt>
      <dd className="w-full text-[13px] leading-5 font-semibold break-words text-ink">{children}</dd>
    </div>
  );
}

const ROUND_BUTTON_CLASS =
  "pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink shadow-card transition-colors hover:bg-primary-soft";

export function RoomDetailView({ room, site, shareUrl, actionSlot, knowSlot }: Props) {
  const unconfirmed = shownStatus(room.status) === "unconfirmed";
  const bathroomLabel = bathroomTileLabel(room.facilities);
  const size = roomSize(room.roomLengthM, room.roomWidthM);

  return (
    <article className="contents">
      {/* Desktop breadcrumb (>= 1024 px) */}
      <nav
        aria-label="Breadcrumb"
        data-testid="room-breadcrumb"
        className="hidden items-center gap-2 text-sm text-ink-3 lg:col-span-12 lg:row-start-1 lg:flex"
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
        >
          {ALL_ROOMS_LABEL}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-ink">{room.code}</span>
      </nav>

      {/* Gallery first below 1024 px, from the top edge of a phone screen;
          left 7 columns on Desktop. The round buttons sit on the photo. */}
      <div className="relative order-1 -mt-3 md:col-span-2 md:mt-0 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-2">
        <RoomGallery code={room.code} photos={room.photos} />
        <div
          data-testid="room-gallery-actions"
          className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-between md:px-3 lg:hidden"
        >
          <Link href="/" aria-label={BACK_TO_CATALOG_ARIA_LABEL} data-testid="room-back-button" className={ROUND_BUTTON_CLASS}>
            <ArrowLeftIcon className="h-5 w-5 shrink-0" />
          </Link>
          <a
            href={`#${SHARE_ROOM_ANCHOR}`}
            aria-label={SHARE_ROOM_ARIA_LABEL}
            data-testid="room-share-button"
            className={ROUND_BUTTON_CLASS}
          >
            <ShareIcon className="h-5 w-5 shrink-0" />
          </a>
        </div>
      </div>

      {/* Right sticky column on Desktop (5 columns), the room card only;
          `contents` below 1024 px */}
      <div
        data-testid="room-sticky-rail"
        className="contents lg:sticky lg:top-6 lg:col-span-5 lg:col-start-8 lg:row-span-6 lg:row-start-2 lg:flex lg:flex-col lg:gap-4"
      >
        <div
          data-testid="room-summary-panel"
          className="contents lg:flex lg:flex-col lg:gap-6 lg:rounded-[20px] lg:bg-surface lg:p-6 lg:shadow-card"
        >
          {/* The content sheet: overlaps the photo on a phone, a rounded card
              on a tablet, the top of the room card on Desktop. */}
          <div
            data-testid="room-sheet"
            className="relative z-10 order-2 -mx-5 -mt-12 space-y-3 rounded-t-[28px] rounded-b-[20px] bg-surface px-5 pt-6 pb-5 shadow-card md:col-span-2 md:mx-0 md:mt-0 md:rounded-[20px] md:px-6 lg:order-none lg:m-0 lg:rounded-none lg:p-0 lg:shadow-none"
          >
            <SimulatedLabels isDataSimulated={room.isDataSimulated} isStatusSimulated={room.isStatusSimulated} />
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={room.status} />
              {/* AC is written once, in the cooling tile (room-management R11.9). */}
              <span
                data-testid="room-type-pill"
                className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-[12px] leading-4 font-medium text-primary-strong"
              >
                {room.roomType}
              </span>
            </div>
            {/* [turunan C20] The H1 text stays "Kamar KODE · Tipe Nama". */}
            <h1 className="text-ink">
              <span className="text-[26px] leading-tight font-bold">Kamar </span>
              <span
                data-testid="room-code-plate"
                className="text-[26px] leading-tight font-bold tracking-[0.01em] break-all lg:text-[30px]"
              >
                {room.code}
              </span>
              {room.name ? (
                <>
                  <span className="sr-only"> · </span>
                  <span className="mt-1 block text-[14px] leading-5 font-semibold text-ink-2">{room.roomType}</span>
                </>
              ) : null}{" "}
              <span
                data-testid="room-title"
                className="mt-0.5 block text-[20px] leading-7 font-semibold text-balance text-ink lg:text-[22px]"
              >
                {room.name ?? room.roomType}
              </span>
            </h1>
            {room.name && (
              <p data-testid="room-type" className="sr-only">
                {room.roomType}
              </p>
            )}
            <p data-testid="room-house" className="flex items-center gap-1.5 text-[13px] leading-5 text-ink-3">
              <MapPinIcon className="h-4 w-4 shrink-0" />
              {HOUSE_LABELS[room.houseLocation]}
            </p>

            {/* The price is in the bar below 1024 px (design.md 6.5 [asumsi Task 11] (e)). */}
            <p data-testid="room-price" className="hidden lg:block">
              {room.monthlyPrice === null ? (
                <span className="text-lg font-semibold text-ink-2">{formatMonthlyPrice(null)}</span>
              ) : (
                <>
                  <span className="text-[28px] leading-tight font-bold text-primary tabular-nums">
                    {formatRupiah(room.monthlyPrice)}
                  </span>{" "}
                  <span className="text-[14px] text-ink-3">per bulan</span>
                </>
              )}
            </p>

            <div className="space-y-2">
              <RoomStatusNote
                status={room.status}
                statusUpdatedAt={room.statusUpdatedAt}
                className="block text-[12px] leading-4 text-ink-3"
              />
              {/* catalog-reach R3.1: only a date in effect reaches the page. */}
              {room.availableFrom !== null && (
                <p data-testid="available-from" className="text-[14px] leading-5 font-semibold text-ink">
                  {availableFromText(room.availableFrom)}
                </p>
              )}
              {unconfirmed && (
                <p data-testid="unconfirmed-ask" className="max-w-[60ch] text-[14px] leading-5 text-ink-2">
                  {UNCONFIRMED_ASK_TEXT}
                </p>
              )}
            </div>
          </div>

          {actionSlot}
        </div>
      </div>

      {/* public-catalog R2.12-R2.13 (C25); public-figma-v4 R14.2, R14.3: the
          spec tiles. The size tile comes last, and only when both length and
          width are recorded. Under the gallery on Desktop. */}
      <dl
        data-testid="room-facts"
        className={`order-3 grid gap-2 rounded-[20px] bg-surface px-3 py-4 shadow-card md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-3 ${size ? "grid-cols-4" : "grid-cols-3"}`}
      >
        <Fact label="Letak" icon={<HousesIcon className="h-6 w-6" />}>
          {HOUSE_LABELS[room.houseLocation]}
        </Fact>
        <Fact label="Pendingin" icon={<SnowflakeIcon className="h-6 w-6" />}>
          {acLabel(room.hasAc)}
        </Fact>
        <Fact label="Kamar mandi" icon={<BathIcon className="h-6 w-6" />}>
          {bathroomLabel}
        </Fact>
        {size && (
          <Fact label={SIZE_TILE_LABEL} icon={<RulerIcon className="h-6 w-6" />} testId="room-size">
            <span data-testid="room-size-dimensions">{formatRoomSize(size)}</span>{" "}
            <span data-testid="room-size-area" className="block text-[12px] leading-4 font-medium text-ink-2">
              {formatRoomArea(size)}
            </span>
          </Fact>
        )}
      </dl>

      {/* Facilities as chips on the page ground with a blue check. */}
      <section
        aria-labelledby="facilities-title"
        className="order-4 space-y-3 rounded-[20px] bg-surface p-5 shadow-card md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-4"
      >
        <PanelTitle id="facilities-title" icon={<BedIcon className="h-5 w-5" />}>
          {FACILITIES_TITLE}
        </PanelTitle>
        {room.facilities.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {room.facilities.map((facility, index) => (
              <li
                key={`${index}-${facility}`}
                data-testid="facility"
                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-page px-3 py-1.5 text-[13px] leading-5 font-medium text-ink-2"
              >
                {/* The check marks a facility the room has, not a status. */}
                <CheckIcon className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 break-words">{facility}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">{NO_FACILITIES_TEXT}</p>
        )}
      </section>

      {/* "Yang perlu diketahui" (R10, its own Suspense); empty until it
          arrives, and empty for good without facts and entries. */}
      <div className="order-5 empty:hidden md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-5">
        {knowSlot}
      </div>

      {/* Location: left 3fr on Tablet; under the facts on Desktop */}
      <SiteLocation
        site={site}
        desktopTwoColumn
        className="order-6 md:col-span-1 md:col-start-1 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-6"
      />

      {/* ShareRoom (#bagikan): right 2fr on Tablet; under Lokasi on Desktop */}
      <ShareRoom
        url={shareUrl}
        className="order-7 md:col-span-1 md:col-start-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-7"
      />
    </article>
  );
}

export function RoomDetailPage({
  room,
  site,
  shareUrl,
  publicBaseUrl,
  chatbotEnabled = false,
  knowSlot,
  similarRoomsSlot,
}: Omit<Props, "actionSlot"> & {
  publicBaseUrl: string;
  chatbotEnabled?: boolean;
  similarRoomsSlot?: ReactNode;
}) {
  // Below 1024 px: the soft 48 px chatbot button in the bar (R14.4). From
  // 1024 px: the outlined button under the WhatsApp button. Both only with
  // ML_BASE_URL and JavaScript (OpenChatButton renders nothing before).
  const compactChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      variant="icon"
      testId="room-chatbot-button-compact"
      className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-transparent bg-primary-soft text-primary-strong transition-colors hover:border-primary-strong"
    />
  ) : null;
  const desktopChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      showIcon
      testId="room-chatbot-button"
      className={`${publicButtonClass({ variant: "outline", size: "lg" })} w-full`}
    />
  ) : null;

  return (
    <>
      <VisitTracker page="kamar" roomCode={room.code} />
      <div className="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-start md:gap-5 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-6">
        <RoomDetailView
          room={room}
          site={site}
          shareUrl={shareUrl}
          knowSlot={knowSlot}
          actionSlot={
            <WhatsappBar
              whatsappNumber={site.whatsappNumber}
              kostName={site.name}
              room={room}
              publicBaseUrl={publicBaseUrl}
              compactSecondarySlot={compactChatbotButton}
              desktopSecondarySlot={desktopChatbotButton}
              className="order-10 md:col-span-2 lg:order-none"
            />
          }
        />
        {similarRoomsSlot}
      </div>
      {chatbotEnabled && (
        <ChatWidget whatsappNumber={site.whatsappNumber} kostName={site.name} hasStickyBar hideLauncherBelow="lg" />
      )}
    </>
  );
}
