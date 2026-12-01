import Link from "next/link";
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
// R7.11), after docs/tampilan.md: "Semua kamar" at the top, the gallery
// (C11), the simulation labels, the code and title, the price, the status
// with its date or note, two boxes for house and AC, every facility, and the
// share card (R4), the location card, then the sticky WhatsApp bar (R3,
// C12). Every value comes from the public shape of the room, which is read
// once per request (project-foundation 18.7), so the page shows what the
// document holds (CP7).

export const ALL_ROOMS_LABEL = "Semua kamar";
// [turunan C21]
export const UNCONFIRMED_ASK_TEXT = "Tanyakan dulu ke pengelola apakah kamar ini masih kosong sebelum datang.";
export const NO_FACILITIES_TEXT = "Fasilitas belum dicatat.";

// shareUrl is the room's public URL from PUBLIC_BASE_URL (roomPageUrl in
// lib/server/room-metadata.ts), built by the page at request time (R4.1, R4.6).
type Props = { room: PublicRoom; site: SiteInfo; shareUrl: string };

export function RoomDetailView({ room, site, shareUrl }: Props) {
  const unconfirmed = shownStatus(room.status) === "unconfirmed";
  return (
    <article className="space-y-5">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent-hover"
      >
        <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
        {ALL_ROOMS_LABEL}
      </Link>

      <RoomGallery code={room.code} photos={room.photos} />

      <header className="space-y-2">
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

      <div className="space-y-2">
        <RoomStatus status={room.status} statusUpdatedAt={room.statusUpdatedAt} />
        {unconfirmed && (
          <p data-testid="unconfirmed-ask" className="text-sm text-ink-2">
            {UNCONFIRMED_ASK_TEXT}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-card-line bg-surface p-3">
          <dt className="text-[12px] text-ink-3">Letak</dt>
          <dd className="text-[15px] font-bold text-ink">{HOUSE_LABELS[room.houseLocation]}</dd>
        </div>
        <div className="rounded-2xl border border-card-line bg-surface p-3">
          <dt className="text-[12px] text-ink-3">Pendingin</dt>
          <dd className="text-[15px] font-bold text-ink">{acLabel(room.hasAc)}</dd>
        </div>
      </dl>

      <section aria-labelledby="facilities-title" className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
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

      <ShareRoom url={shareUrl} />

      <SiteLocation site={site} />
    </article>
  );
}

// The room page with its optional inline chat widget (only when ML_BASE_URL is
// configured, spec 11 R4.1, CB8) and sticky WhatsApp bar last in the page
// column, so the sticky bar rests under the last card at the end of the page
// (C12). publicBaseUrl is read on the server from PUBLIC_BASE_URL (C24), never
// from request headers.
export function RoomDetailPage({
  room,
  site,
  shareUrl,
  publicBaseUrl,
  chatbotEnabled = false,
}: Props & { publicBaseUrl: string; chatbotEnabled?: boolean }) {
  return (
    <>
      <VisitTracker page="kamar" roomCode={room.code} />
      <RoomDetailView room={room} site={site} shareUrl={shareUrl} />
      {chatbotEnabled && (
        <div className="mt-5">
          <ChatWidget whatsappNumber={site.whatsappNumber} kostName={site.name} />
        </div>
      )}
      <WhatsappBar whatsappNumber={site.whatsappNumber} kostName={site.name} room={room} publicBaseUrl={publicBaseUrl} />
    </>
  );
}
