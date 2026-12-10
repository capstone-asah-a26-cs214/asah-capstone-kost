import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon, BathIcon, BedIcon, CheckIcon, HousesIcon, RulerIcon, SnowflakeIcon } from "@/components/ui/icons";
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
import { RoomGallery } from "./room-gallery";
import { RoomStatus } from "./room-status";
import { ShareRoom } from "./share-room";
import { SimulatedLabels } from "./simulated-labels";
import { SiteLocation } from "./site-location";
import { VisitTracker } from "./visit-tracker";
import { WhatsappBar } from "./whatsapp-bar";

// The room page /kamar/{code} (public-catalog R2–R5; responsive-public R3,
// RP4, RP11, RP12; public-redesign R7, design.md 6.5):
// - Below 1024 px: "Semua kamar", then the navy room board (`sign`, white
//   text) with the simulation labels, the code plate, type, H1, price, status,
//   and date, then the gallery, the fact rows with pictograms on a white card,
//   "Fasilitas kamar", "Lokasi", "Bagikan kamar ini", similar rooms, and the
//   navy WhatsApp bar stuck to the bottom of the screen. The board comes before
//   the gallery, so code, price, and status read without scrolling (PD7); the
//   first photo still sits on the first 360x800 screen and keeps `priority`
//   (measured in Task 8, room-detail.spec.ts).
// - Tablet (768-1023 px): the same order in a 768 px column, 16:10 gallery
//   with thumbnails, facts in one row, Lokasi (3fr) | Bagikan (2fr).
// - Desktop (>= 1024 px): breadcrumb "Semua kamar / KODE", grid 7:5. Left:
//   4:3 gallery with thumbnails, the facts (pictogram above text),
//   "Fasilitas kamar", "Lokasi", "Bagikan kamar ini". Right, sticky: only the
//   navy board with the room data, the yellow WhatsApp button and the light
//   outlined chatbot button (public-redesign R7.4, R13.8, owner decision of
//   10 December 2026): the floating chat launcher sits over the right column,
//   so the board is kept short enough to end above it, and the facts and the
//   share card, which used to sit under the board, moved to the left column,
//   which the launcher never reaches.
// The board and the bar are one navy panel on Desktop (`room-summary-panel`);
// below 1024 px the panel is `display: contents`, so the bar can stick to the
// bottom of the whole page while the board stays at the top.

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

// One fact of the room (R7.2): the pictogram sits beside the text below
// 1024 px and above it in the narrow Desktop column. The pictogram is inside
// the <dt>, positioned, so the <dl> keeps only <div>, <dt>, and <dd>.
function Fact({ label, icon, testId, children }: { label: string; icon: ReactNode; testId?: string; children: ReactNode }) {
  return (
    <div data-testid={testId} className="relative min-h-9 pl-12 lg:pt-11 lg:pl-0">
      <dt className="text-[13px] leading-snug text-ink-3">
        <span
          aria-hidden="true"
          className="absolute top-0 left-0 flex h-9 w-9 items-center justify-center rounded-md bg-sign text-surface"
        >
          {icon}
        </span>
        {label}
      </dt>
      <dd className="text-[15px] leading-snug font-bold break-words text-ink">{children}</dd>
    </div>
  );
}

export function RoomDetailView({ room, site, shareUrl, actionSlot, chatbotEnabled = false }: Props) {
  const unconfirmed = shownStatus(room.status) === "unconfirmed";
  const bathroomLabel = bathroomTileLabel(room.facilities);
  const size = roomSize(room.roomLengthM, room.roomWidthM);

  const mobileChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      showIcon
      testId="room-chatbot-button-compact"
      className="order-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border-2 border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink md:col-span-2 lg:hidden"
    />
  ) : null;

  return (
    <article className="contents">
      {/* Mobile & Tablet compact header (< 1024 px) */}
      <div className="order-1 flex items-center justify-between gap-3 md:col-span-2 lg:hidden">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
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
          className="inline-flex min-h-11 items-center font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
        >
          {ALL_ROOMS_LABEL}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-bold text-ink">{room.code}</span>
      </nav>

      {/* Gallery: after the board below 1024 px, left 7 columns on Desktop */}
      <div className="order-3 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-2">
        <RoomGallery code={room.code} photos={room.photos} />
      </div>

      {/* Right sticky column on Desktop (5 columns), the board only;
          `contents` below 1024 px */}
      <div
        data-testid="room-sticky-rail"
        className="contents lg:sticky lg:top-6 lg:col-span-5 lg:col-start-8 lg:row-span-5 lg:row-start-2 lg:flex lg:flex-col lg:gap-4"
      >
        <div
          data-testid="room-summary-panel"
          className="on-sign contents lg:flex lg:flex-col lg:gap-6 lg:rounded-xl lg:bg-sign lg:p-6"
        >
          {/* The navy room board (R7.1): full width on a phone, a rounded
              panel on a tablet, the top of the navy panel on Desktop. */}
          <div
            data-testid="room-sign-board"
            className="order-2 -mx-5 space-y-4 bg-sign px-5 pt-6 pb-7 md:col-span-2 md:mx-0 md:rounded-xl md:px-6 lg:order-none lg:rounded-none lg:bg-transparent lg:p-0"
          >
            <SimulatedLabels isDataSimulated={room.isDataSimulated} isStatusSimulated={room.isStatusSimulated} />
            {/* [turunan C20] The code plate, type, and room name form the H1;
                its text stays "Kamar KODE · Tipe Nama". */}
            <h1>
              <span className="sr-only">Kamar </span>
              <span
                data-testid="room-code-plate"
                className="inline-block max-w-full rounded-md border-2 border-surface px-3 py-1 text-[30px] leading-tight font-bold tracking-[0.02em] break-all text-surface"
              >
                {room.code}
              </span>
              {room.name ? (
                <>
                  <span className="sr-only"> · </span>
                  <span className="mt-3 block text-[15px] font-bold text-sign-ink-2">{room.roomType}</span>
                </>
              ) : null}{" "}
              <span
                data-testid="room-title"
                className={`${room.name ? "mt-1" : "mt-3"} block text-[28px] leading-tight font-bold text-balance text-surface lg:text-[32px]`}
              >
                {room.name ?? room.roomType}
              </span>
            </h1>
            {room.name && (
              <p data-testid="room-type" className="sr-only">
                {room.roomType}
              </p>
            )}

            <p data-testid="room-price">
              {room.monthlyPrice === null ? (
                <span className="text-lg font-bold text-sign-ink-2">{formatMonthlyPrice(null)}</span>
              ) : (
                <>
                  <span className="text-[30px] leading-tight font-bold text-surface tabular-nums">
                    {formatRupiah(room.monthlyPrice)}
                  </span>{" "}
                  <span className="text-[15px] text-sign-ink-2">per bulan</span>
                </>
              )}
            </p>

            <div className="space-y-2">
              <RoomStatus status={room.status} statusUpdatedAt={room.statusUpdatedAt} onSign />
              {/* catalog-reach R3.1: only a date in effect reaches the page. */}
              {room.availableFrom !== null && (
                <p data-testid="available-from" className="text-[15px] font-bold text-surface">
                  {availableFromText(room.availableFrom)}
                </p>
              )}
              {unconfirmed && (
                <p data-testid="unconfirmed-ask" className="max-w-[60ch] text-[15px] text-sign-ink-2">
                  {UNCONFIRMED_ASK_TEXT}
                </p>
              )}
            </div>
          </div>

          {actionSlot}
        </div>
      </div>

      {/* public-catalog R2.12-R2.13 (C25); public-redesign R7.2: the facts
          as pictogram rows on a white card. The size fact comes last, and
          only when both length and width are recorded. Under the gallery on
          Desktop (R7.4). */}
      <dl
        data-testid="room-facts"
        className={`order-3 grid grid-cols-1 gap-3 rounded-xl border border-card-line bg-surface p-4 min-[420px]:grid-cols-2 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-3 lg:gap-x-3 ${size ? "md:grid-cols-4 lg:grid-cols-4" : "md:grid-cols-3 lg:grid-cols-3"}`}
      >
        <Fact label="Letak" icon={<HousesIcon className="h-5 w-5" />}>
          {HOUSE_LABELS[room.houseLocation]}
        </Fact>
        <Fact label="Pendingin" icon={<SnowflakeIcon className="h-5 w-5" />}>
          {acLabel(room.hasAc)}
        </Fact>
        <Fact label="Kamar mandi" icon={<BathIcon className="h-5 w-5" />}>
          {bathroomLabel}
        </Fact>
        {size && (
          <Fact label={SIZE_TILE_LABEL} icon={<RulerIcon className="h-5 w-5" />} testId="room-size">
            <span data-testid="room-size-dimensions">{formatRoomSize(size)}</span>{" "}
            <span data-testid="room-size-area" className="block text-[13px] font-bold text-ink-2">
              {formatRoomArea(size)}
            </span>
          </Fact>
        )}
      </dl>

      {mobileChatbotButton}

      {/* Facilities: 2 cols on HP, 3 cols on Tablet & Desktop */}
      <section
        aria-labelledby="facilities-title"
        className="order-4 space-y-3 rounded-xl border border-card-line bg-surface p-4 md:col-span-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-4 lg:p-5"
      >
        {/* public-redesign R7.8 (Task 11a): the bed pictogram, like "Lokasi". */}
        <PanelTitle id="facilities-title" icon={<BedIcon className="h-5 w-5" />}>
          {FACILITIES_TITLE}
        </PanelTitle>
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
        className="order-5 md:col-span-1 md:col-start-1 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-5"
      />

      {/* ShareRoom: under Lokasi on Desktop; right 2fr on Tablet; after Lokasi on HP */}
      <ShareRoom
        url={shareUrl}
        className="order-6 md:col-span-1 md:col-start-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-6"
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
  // The light outlined button on the navy board (design.md 6.5): `sign-ink-2`
  // edge on `sign` (9.00), white text (13.24).
  const desktopChatbotButton = chatbotEnabled ? (
    <OpenChatButton
      label={CHAT_ROOM_TRIGGER_LABEL}
      showIcon
      testId="room-chatbot-button"
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border-2 border-sign-ink-2 bg-transparent px-4 text-sm font-bold text-surface transition-colors hover:border-surface"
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
