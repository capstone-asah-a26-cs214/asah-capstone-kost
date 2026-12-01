import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { acLabel, formatMonthlyPrice, formatRupiah, HOUSE_LABELS, shownStatus } from "@/lib/room-format";
import type { PublicRoom } from "@/lib/server/rooms";
import type { SiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";
import { RoomGallery } from "./room-gallery";
import { RoomStatus } from "./room-status";
import { ShareRoom } from "./share-room";
import { SimulatedLabels } from "./simulated-labels";
import { SiteLocation } from "./site-location";
import { VisitTracker } from "./visit-tracker";
import { WhatsappBar } from "./whatsapp-bar";

// The room page /kamar/{code} (public-catalog R2.1 to R2.7, R5.1, R6.1,
// R7.11; responsive-public R3, RP4):
// - On < 1024 px: single-column flow with sticky bottom WhatsApp bar after the
//   last card (and optional chat widget). `contents` on `<article>` and
//   `room-summary-panel` keeps visual order identical to mobile-first without
//   duplicating the single `wa.me` link.
// - On >= 1024 px: two columns inside the 1200 px container: left column holds
//   the gallery, share card, location card, and optional chat widget; right
//   panel (`room-summary-panel`) sticks while scrolling and holds title/price,
//   status, house/AC, facilities, and the inline WhatsApp button.

export const ALL_ROOMS_LABEL = "Semua kamar";
// [turunan C21]
export const UNCONFIRMED_ASK_TEXT = "Tanyakan dulu ke pengelola apakah kamar ini masih kosong sebelum datang.";
export const NO_FACILITIES_TEXT = "Fasilitas belum dicatat.";

// shareUrl is the room's public URL from PUBLIC_BASE_URL (roomPageUrl in
// lib/server/room-metadata.ts), built by the page at request time (R4.1, R4.6).
type Props = { room: PublicRoom; site: SiteInfo; shareUrl: string; actionSlot?: ReactNode };

export function RoomDetailView({ room, site, shareUrl, actionSlot }: Props) {
  const unconfirmed = shownStatus(room.status) === "unconfirmed";
  return (
    <article className="contents">
      <Link
        href="/"
        className="order-1 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-accent transition-colors hover:text-accent-hover lg:order-none lg:col-span-2"
      >
        <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
        {ALL_ROOMS_LABEL}
      </Link>

      <div className="order-2 lg:order-none lg:col-start-1 lg:row-start-2">
        <RoomGallery code={room.code} photos={room.photos} />
      </div>

      {/* [turunan RP4] Transparent to mobile/tablet flex layout via `contents`
          so visual order & sticky bottom bar stay unchanged on < 1024 px,
          while forming a single sticky right summary panel on >= 1024 px. */}
      <div
        data-testid="room-summary-panel"
        className="contents lg:sticky lg:top-6 lg:col-start-2 lg:row-span-4 lg:row-start-2 lg:flex lg:flex-col lg:gap-5 lg:rounded-2xl lg:border lg:border-card-line lg:bg-surface lg:p-5"
      >
        <header className="order-3 space-y-2 lg:order-none">
          <SimulatedLabels isDataSimulated={room.isDataSimulated} isStatusSimulated={room.isStatusSimulated} />
          {/* [turunan C20] The code is part of the heading, so the page title
              and the heading name the same room. */}
          <h1>
            <span className="block text-sm font-semibold text-ink-3">Kamar {room.code}</span>{" "}
            <span data-testid="room-title" className="block text-[26px] leading-tight font-extrabold text-ink">
              {room.name ?? room.roomType}
            </span>
          </h1>
          {room.name && (
            <p data-testid="room-type" className="text-[15px] text-ink-2">
              {room.roomType}
            </p>
          )}
          <p data-testid="room-price">
            {room.monthlyPrice === null ? (
              <span className="text-lg font-bold text-ink-2">{formatMonthlyPrice(null)}</span>
            ) : (
              <>
                <span className="text-[26px] leading-tight font-extrabold text-accent">{formatRupiah(room.monthlyPrice)}</span>{" "}
                <span className="text-sm text-ink-3">per bulan</span>
              </>
            )}
          </p>
        </header>

        <div className="order-4 space-y-2 lg:order-none">
          <RoomStatus status={room.status} statusUpdatedAt={room.statusUpdatedAt} />
          {unconfirmed && (
            <p data-testid="unconfirmed-ask" className="max-w-[70ch] text-sm text-ink-2">
              {UNCONFIRMED_ASK_TEXT}
            </p>
          )}
        </div>

        <dl className="order-5 grid grid-cols-2 gap-3 lg:order-none">
          <div className="rounded-2xl border border-card-line bg-surface p-3 lg:bg-page">
            <dt className="text-[12px] text-ink-3">Letak</dt>
            <dd className="text-[15px] font-bold text-ink">{HOUSE_LABELS[room.houseLocation]}</dd>
          </div>
          <div className="rounded-2xl border border-card-line bg-surface p-3 lg:bg-page">
            <dt className="text-[12px] text-ink-3">Pendingin</dt>
            <dd className="text-[15px] font-bold text-ink">{acLabel(room.hasAc)}</dd>
          </div>
        </dl>

        <section
          aria-labelledby="facilities-title"
          className="order-6 space-y-3 rounded-2xl border border-card-line bg-surface p-4 lg:order-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
        >
          <h2 id="facilities-title" className="text-lg font-extrabold text-ink">
            Fasilitas
          </h2>
          {room.facilities.length > 0 ? (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-2">
              {room.facilities.map((facility, index) => (
                <li key={`${index}-${facility}`} data-testid="facility" className="flex items-start gap-2 text-[15px] text-ink">
                  {/* The check marks a facility the room has, not a status. */}
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <span className="min-w-0 break-words">{facility}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-2">{NO_FACILITIES_TEXT}</p>
          )}
        </section>

        {actionSlot}
      </div>

      <ShareRoom url={shareUrl} className="order-7 lg:order-none lg:col-start-1 lg:row-start-3" />

      <SiteLocation site={site} className="order-8 lg:order-none lg:col-start-1 lg:row-start-4" />
    </article>
  );
}

// The room page with its optional inline chat widget (only when ML_BASE_URL is
// configured, spec 11 R4.1, CB8) and single WhatsApp bar (sticky at bottom on
// < 1024 px, inline inside the sticky right panel on >= 1024 px; RP4).
// publicBaseUrl is read on the server from PUBLIC_BASE_URL (C24), never from
// request headers.
export function RoomDetailPage({
  room,
  site,
  shareUrl,
  publicBaseUrl,
  chatbotEnabled = false,
}: Omit<Props, "actionSlot"> & { publicBaseUrl: string; chatbotEnabled?: boolean }) {
  return (
    <>
      <VisitTracker page="kamar" roomCode={room.code} />
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,420px)] lg:items-start lg:gap-x-8 lg:gap-y-6">
        <RoomDetailView
          room={room}
          site={site}
          shareUrl={shareUrl}
          actionSlot={
            <WhatsappBar
              whatsappNumber={site.whatsappNumber}
              kostName={site.name}
              room={room}
              publicBaseUrl={publicBaseUrl}
              className="order-10 lg:order-none"
            />
          }
        />
        {chatbotEnabled && (
          <div className="order-9 lg:order-none lg:col-start-1 lg:row-start-5">
            <ChatWidget whatsappNumber={site.whatsappNumber} kostName={site.name} />
          </div>
        )}
      </div>
    </>
  );
}
