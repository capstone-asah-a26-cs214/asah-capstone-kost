import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { availableFromText } from "@/lib/available-from";
import { CHAT_ROOM_TRIGGER_LABEL } from "@/lib/chat-text";
import { acLabel, formatMonthlyPrice, formatRupiah, HOUSE_LABELS, shownStatus } from "@/lib/room-format";
import { PRIVATE_BATHROOM_LABEL } from "@/lib/room-filter";
import { formatRoomArea, formatRoomSize, roomSize } from "@/lib/room-size";
import type { PublicRoom } from "@/lib/server/rooms";
import type { SiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";
import { OpenChatButton } from "./open-chat-button";
import { RoomGallery } from "./room-gallery";
import { RoomStatus } from "./room-status";
import { ShareRoom } from "./share-room";
import { SimulatedLabels } from "./simulated-labels";
import { SiteLocation } from "./site-location";
import { VisitTracker } from "./visit-tracker";
import { WhatsappBar } from "./whatsapp-bar";

// The room page /kamar/{code} (public-catalog R2–R5; responsive-public R3,
// RP4, RP11, RP12):
// - Desktop (>= 1024 px): breadcrumb "Semua kamar / KODE", grid 7:5 — left has
//   4:3 gallery + prev/next + 4-col thumbnails, 3-col "Fasilitas kamar", and
//   2-col Lokasi; right sticky rail has room summary card (3 tiles, 52 px WA
//   button, optional chatbot button) + compact ShareRoom below.
// - Tablet (768-1023 px): compact header ("Semua kamar" + kost name), 16:10
//   gallery + thumbnails, info card (1-row title & price, status, 3 tiles),
//   3-col "Fasilitas kamar", 3fr|2fr Lokasi|Bagikan, sticky bottom WA bar.
// - Mobile (< 768 px): compact header ("Semua kamar"), full-bleed 270 px
//   gallery + dots, unboxed info + 3 tiles, 2-col "Fasilitas kamar", Lokasi,
//   compact Bagikan, sticky bottom WA bar.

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
  chatbotEnabled?: boolean;
};

export function RoomDetailView({ room, site, shareUrl, actionSlot, chatbotEnabled = false }: Props) {
  const unconfirmed = shownStatus(room.status) === "unconfirmed";
  const bathroomLabel = bathroomTileLabel(room.facilities);
  const size = roomSize(room.roomLengthM, room.roomWidthM);

  const mobileChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      showIcon
      testId="room-chatbot-button-compact"
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink lg:hidden"
    />
  ) : null;

  return (
    <article className="contents">
      {/* Mobile & Tablet compact header (< 1024 px) */}
      <div className="order-1 flex items-center justify-between gap-3 md:col-span-2 lg:hidden">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
        >
          <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
          {ALL_ROOMS_LABEL}
        </Link>
        <span className="hidden text-sm font-bold text-ink-2 md:inline">{site.name}</span>
      </div>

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

      {/* Gallery (left 7 cols on Desktop) */}
      <div className="order-2 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-2">
        <RoomGallery code={room.code} photos={room.photos} />
      </div>

      {/* Right sticky rail on Desktop (5 cols); transparent via contents on < 1024 px */}
      <div
        data-testid="room-sticky-rail"
        className="contents lg:sticky lg:top-6 lg:col-span-5 lg:col-start-8 lg:row-span-3 lg:row-start-2 lg:flex lg:flex-col lg:gap-4"
      >
        <div
          data-testid="room-summary-panel"
          className="contents lg:flex lg:flex-col lg:gap-4 lg:rounded-2xl lg:border lg:border-card-line lg:bg-surface lg:p-5"
        >
          {/* Info block: unboxed on HP, card on Tablet, inside sticky panel on Desktop */}
          <div className="order-3 space-y-4 md:col-span-2 md:rounded-2xl md:border md:border-card-line md:bg-surface md:p-5 lg:order-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
            <header className="space-y-2 md:flex md:items-start md:justify-between md:gap-4 md:space-y-0 lg:block lg:space-y-2">
              <div className="min-w-0 space-y-1.5">
                <SimulatedLabels
                  isDataSimulated={room.isDataSimulated}
                  isStatusSimulated={room.isStatusSimulated}
                />
                {/* [turunan C20] Code and type together with H1 room name. */}
                <h1>
                  <span className="block text-sm font-semibold text-ink-3">
                    Kamar {room.code}
                    {room.name ? ` · ${room.roomType}` : ""}
                  </span>{" "}
                  <span
                    data-testid="room-title"
                    className="block text-[26px] leading-tight font-extrabold text-ink"
                  >
                    {room.name ?? room.roomType}
                  </span>
                </h1>
                {room.name && (
                  <p data-testid="room-type" className="sr-only">
                    {room.roomType}
                  </p>
                )}
              </div>

              <p data-testid="room-price" className="shrink-0 md:text-right lg:text-left">
                {room.monthlyPrice === null ? (
                  <span className="text-lg font-bold text-ink-2">{formatMonthlyPrice(null)}</span>
                ) : (
                  <>
                    <span className="text-[26px] leading-tight font-extrabold text-ink tabular-nums">
                      {formatRupiah(room.monthlyPrice)}
                    </span>{" "}
                    <span className="text-sm text-ink-3">per bulan</span>
                  </>
                )}
              </p>
            </header>

            <div className="space-y-2">
              <RoomStatus status={room.status} statusUpdatedAt={room.statusUpdatedAt} />
              {/* catalog-reach R3.1: only a date in effect reaches the page. */}
              {room.availableFrom !== null && (
                <p data-testid="available-from" className="text-sm font-semibold text-ink">
                  {availableFromText(room.availableFrom)}
                </p>
              )}
              {unconfirmed && (
                <p data-testid="unconfirmed-ask" className="max-w-[70ch] text-sm text-ink-2">
                  {UNCONFIRMED_ASK_TEXT}
                </p>
              )}
            </div>

            {/* public-catalog R2.12-R2.13 (C25): the size tile comes last, so
                the order of the other tiles stays, and only when both length
                and width are recorded. Four tiles: two columns on a phone and
                in the narrow desktop rail, four on a tablet. */}
            <dl className={size ? "grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2" : "grid grid-cols-3 gap-2.5"}>
              <div className="rounded-xl border border-card-line bg-surface p-3 md:bg-page">
                <dt className="text-[12px] text-ink-3">Letak</dt>
                <dd className="text-sm font-bold text-ink">{HOUSE_LABELS[room.houseLocation]}</dd>
              </div>
              <div className="rounded-xl border border-card-line bg-surface p-3 md:bg-page">
                <dt className="text-[12px] text-ink-3">Pendingin</dt>
                <dd className="text-sm font-bold text-ink">{acLabel(room.hasAc)}</dd>
              </div>
              <div className="rounded-xl border border-card-line bg-surface p-3 md:bg-page">
                <dt className="text-[12px] text-ink-3">Kamar mandi</dt>
                <dd className="text-sm font-bold text-ink">{bathroomLabel}</dd>
              </div>
              {size && (
                <div data-testid="room-size" className="rounded-xl border border-card-line bg-surface p-3 md:bg-page">
                  <dt className="text-[12px] text-ink-3">{SIZE_TILE_LABEL}</dt>
                  <dd className="text-sm font-bold text-ink">
                    <span data-testid="room-size-dimensions">{formatRoomSize(size)}</span>{" "}
                    <span data-testid="room-size-area" className="block text-[12px] font-semibold text-ink-2">
                      {formatRoomArea(size)}
                    </span>
                  </dd>
                </div>
              )}
            </dl>

            {mobileChatbotButton}
          </div>

          {actionSlot}
        </div>

        {/* ShareRoom: right below sticky summary on Desktop; right 2fr on Tablet; after Lokasi on HP */}
        <ShareRoom
          url={shareUrl}
          className="order-6 md:col-span-1 md:col-start-2 lg:order-none"
        />
      </div>

      {/* Facilities: 2 cols on HP, 3 cols on Tablet & Desktop */}
      <section
        aria-labelledby="facilities-title"
        className="order-4 space-y-3 rounded-2xl border border-card-line bg-surface p-4 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-3 lg:p-5"
      >
        <h2 id="facilities-title" className="text-lg font-extrabold text-ink">
          {FACILITIES_TITLE}
        </h2>
        {room.facilities.length > 0 ? (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-2.5 md:grid-cols-3">
            {room.facilities.map((facility, index) => (
              <li
                key={`${index}-${facility}`}
                data-testid="facility"
                className="flex items-start gap-2 text-[15px] text-ink"
              >
                {/* The check marks a facility the room has, not a status. */}
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" />
                <span className="min-w-0 break-words">{facility}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-2">{NO_FACILITIES_TEXT}</p>
        )}
      </section>

      {/* Location: 2 columns inside card on Desktop; left 3fr on Tablet; before Bagikan on HP */}
      <SiteLocation
        site={site}
        desktopTwoColumn
        className="order-5 md:col-span-1 md:col-start-1 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-4"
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
  faqLinkSlot,
  similarRoomsSlot,
}: Omit<Props, "actionSlot"> & { publicBaseUrl: string; faqLinkSlot?: ReactNode; similarRoomsSlot?: ReactNode }) {
  const desktopChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      showIcon
      testId="room-chatbot-button"
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink"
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
          chatbotEnabled={chatbotEnabled}
          actionSlot={
            <WhatsappBar
              whatsappNumber={site.whatsappNumber}
              kostName={site.name}
              room={room}
              publicBaseUrl={publicBaseUrl}
              desktopSecondarySlot={desktopChatbotButton}
              className="order-10 md:col-span-2 lg:order-none"
            />
          }
        />
        {faqLinkSlot}
        {similarRoomsSlot}
      </div>
      {chatbotEnabled && (
        <ChatWidget
          whatsappNumber={site.whatsappNumber}
          kostName={site.name}
          hasStickyWhatsappBar
        />
      )}
    </>
  );
}
