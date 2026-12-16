import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { RoomRowStatus } from "@/components/rooms/room-row-status";
import { ArrowRightIcon, ChevronDownIcon, PencilIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { StatusPill } from "@/components/ui/status-pill";
import { roomFactsText } from "@/lib/room-facts";
import {
  formatMonthlyPrice,
  formatWibDateTime,
  formatWibShortDateTime,
  isSimulatedRoom,
  photoAltText,
  PRICE_NOT_FILLED_LABEL,
  ROOM_STATUS_LABELS,
  SIMULATED_SHORT_LABEL,
  VERIFICATION_LABELS,
} from "@/lib/room-format";
import type { AdminRoom } from "@/lib/server/rooms";
import type { RoomStatus } from "@/lib/schemas/room";

// The rows of /pengelola/kamar (room-management R1.1 to R1.4, R1.8, R1.10 to
// R1.12, R12; panel-figma-v4 R10, [turunan PF22]; Figma 28:212 and 85:1358).
// Only the catalogue rooms show by default, by code, filtered by the status
// chips of the page; the active drafts and the inactive rooms sit behind one
// <details> button and are never filtered (R10.5, K6). listAdminRooms
// already gives the rooms by code.
//
// Each row is one markup for every width, so its link and its status control
// exist once: a card below 1200 px, a grid row with the columns Kamar, Harga,
// Status, and Diperbarui from 1200 px ([turunan PF27], K20: at 1024 px the
// content is 704 px wide, too narrow for the columns). The link holds the
// photo, code, facts, and price; the status segment sits outside it, so no
// control is inside a link (R10.7).

export const ROOMS_PAGE_PATH = "/pengelola/kamar";
export const NEW_ROOM_PATH = "/pengelola/kamar/baru";
export const roomEditPath = (code: string) => `/pengelola/kamar/${code}`;

// [turunan K16] The caption of the count boxes of the dashboard.
export const COUNTS_CAPTION = "Kamar yang tampil di katalog.";
export const NOT_IN_CATALOG_TEXT = "Belum tampil di katalog";
export const INACTIVE_TITLE = "Tidak aktif";
export const DRAFTS_TITLE = "Kamar draf";

// [turunan PF22, PF23] The texts of the list. Since Task 9 the status of an
// active row is saved on tap (RoomRowStatus).
export const ROW_HINT_TEXT = "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto.";
export const SHOW_ALL_ROOMS_TEXT = "Lihat semua kamar";

export function catalogCountText(catalog: number): string {
  return `${catalog} kamar di katalog.`;
}

export function emptyFilterText(status: RoomStatus): string {
  return `Tidak ada kamar katalog berstatus ${ROOM_STATUS_LABELS[status].toLowerCase()}.`;
}

export function draftCountText(drafts: number): string {
  return drafts === 0 ? "Tidak ada draf." : `${drafts} draf belum tampil di katalog.`;
}

// A small neutral outlined label of a row: draft and simulation (R1.2, R1.3,
// R1.4, K17). No check icon, so none looks like the available status. A
// verified room gets no verification label: that is the usual state, and the
// edit page shows the full verification status (owner, 24 November 2026).
// The simulation label is the short "Simulasi" of the catalogue card (owner,
// 24 November 2026).
const ROW_LABEL_CLASS =
  "inline-flex items-center rounded-full border border-control-line px-2.5 py-1 text-[13px] leading-none font-semibold text-ink-2";
export const SIMULATED_ROW_LABEL = SIMULATED_SHORT_LABEL;

// room-management R12.2 and R12.6 (owner, 8 December 2026): the one text of
// the button that hides drafts and inactive rooms. n counts the active drafts
// and the inactive rooms.
export function showHiddenRoomsText(hidden: number): string {
  return `Tampilkan kamar nonaktif (${hidden})`;
}

export const NO_CATALOG_ROOMS_TEXT = "Belum ada kamar di katalog.";

// A catalogue room is active and verified, the rule of isPublicRoom in
// lib/server/rooms.ts (room-management R12.1).
export function isCatalogRoom(room: Pick<AdminRoom, "isActive" | "verificationStatus">): boolean {
  return room.isActive && room.verificationStatus === "verified";
}

// The <details> button of R12.2 and R12.6 (K21): it works without JavaScript
// and keeps the list a server component. Its summary is a 44 px control.
export function HiddenRoomsDetails({
  hidden,
  testId,
  children,
}: {
  hidden: number;
  testId: string;
  children: ReactNode;
}) {
  return (
    <details data-testid={testId} className="group space-y-3">
      <summary
        data-testid={`${testId}-toggle`}
        className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl border-[1.5px] border-primary bg-surface px-4 text-base font-semibold text-primary hover:bg-primary-soft hover:text-primary-strong [&::-webkit-details-marker]:hidden"
      >
        <span>{showHiddenRoomsText(hidden)}</span>
        <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

// The columns from 1200 px: the link (photo, code and facts, price), the
// status, the time, and the edit icon. The header row repeats them.
const ROW_COLUMNS = "min-[1200px]:grid-cols-[minmax(0,1fr)_304px_136px_44px]";
// An inactive row sits 12 px further in on each side and holds a pill, not the
// segment, so its status column gives that room back to the code.
const INACTIVE_ROW_COLUMNS = "min-[1200px]:grid-cols-[minmax(0,1fr)_280px_136px_44px]";
const LINK_COLUMNS = "grid-cols-[56px_minmax(0,1fr)_20px] min-[1200px]:grid-cols-[56px_minmax(0,1fr)_128px]";
// The most characters of a code that fit its own column at 1200 px (106 px).
const CODE_COLUMN_LENGTH = 9;

export function RoomList({ rooms, filter = null }: { rooms: AdminRoom[]; filter?: RoomStatus | null }) {
  const catalog = rooms.filter(isCatalogRoom);
  const shown = filter === null ? catalog : catalog.filter((room) => room.status === filter);
  const drafts = rooms.filter((room) => room.isActive && !isCatalogRoom(room));
  const inactive = rooms.filter((room) => !room.isActive);
  const hidden = drafts.length + inactive.length;
  return (
    <div className="space-y-6">
      {catalog.length === 0 ? (
        <p data-testid="no-catalog-rooms" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
          {NO_CATALOG_ROOMS_TEXT}
        </p>
      ) : shown.length === 0 && filter !== null ? (
        <div data-testid="room-list-filter-empty" className="space-y-2 rounded-2xl border border-card-line bg-surface p-4">
          <p className="text-ink">{emptyFilterText(filter)}</p>
          <Link
            href={ROOMS_PAGE_PATH}
            className="inline-flex min-h-11 items-center text-[14px] font-semibold text-primary underline-offset-4 hover:text-primary-strong hover:underline"
          >
            {SHOW_ALL_ROOMS_TEXT}
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          <RowHeader />
          <ul key={filter} aria-label="Daftar kamar" className="motion-trail space-y-3">
            {shown.map((room) => (
              <li key={room.code}>
                <RoomRow room={room} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {hidden > 0 ? (
        <HiddenRoomsDetails hidden={hidden} testId="hidden-rooms">
          {drafts.length > 0 ? (
            <section aria-labelledby="draft-rooms-title" data-testid="draft-rooms" className="space-y-3">
              <h2 id="draft-rooms-title" className="text-base font-bold text-ink">
                {DRAFTS_TITLE}
              </h2>
              <ul aria-label="Kamar draf" className="space-y-3">
                {drafts.map((room) => (
                  <li key={room.code}>
                    <RoomRow room={room} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {inactive.length > 0 ? (
            <section
              aria-labelledby="inactive-rooms-title"
              data-testid="inactive-rooms"
              className="space-y-3 rounded-2xl bg-inactive-bg p-3"
            >
              <h2 id="inactive-rooms-title" className="text-base font-bold text-ink">
                {INACTIVE_TITLE}
              </h2>
              <ul aria-label="Kamar tidak aktif" className="space-y-3">
                {inactive.map((room) => (
                  <li key={room.code}>
                    <RoomRow room={room} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </HiddenRoomsDetails>
      ) : null}
    </div>
  );
}

// The column titles from 1200 px, for the eye only: every row names its own
// parts to a screen reader.
function RowHeader() {
  return (
    <div
      aria-hidden="true"
      data-testid="room-list-columns"
      className={`hidden rounded-xl bg-page px-4 py-2 text-[13px] leading-[18px] font-medium text-ink-2 min-[1200px]:grid min-[1200px]:gap-4 ${ROW_COLUMNS}`}
    >
      <span className={`grid gap-x-3 ${LINK_COLUMNS}`}>
        <span className="col-span-2">Kamar</span>
        <span>Harga</span>
      </span>
      <span>Status</span>
      <span>Diperbarui</span>
      <span />
    </div>
  );
}

// A row (K17, task 17; panel-figma-v4 R10.7): the link to the edit page with
// the photo, code, name, facts, and price; the status segment of the room
// (the pill for an inactive room, whose status is not public and is reset
// when it is made active again, room-management R6.4); then the short status
// time and the labels. An active draft has a dashed border and says it is not
// in the catalogue yet (R1.12).
function RoomRow({ room }: { room: AdminRoom }) {
  const [cover] = room.photos;
  const shortTime = formatWibShortDateTime(room.statusUpdatedAt);
  const fullTime = formatWibDateTime(room.statusUpdatedAt);
  const isDraft = room.verificationStatus !== "verified";
  const notInCatalog = room.isActive && isDraft;
  // From 1200 px a longer code runs over the price column, and the price
  // moves down next to the facts ([turunan PF33]).
  const wideCode = room.code.length > CODE_COLUMN_LENGTH;
  // Not prefetched: after a room save had revalidated the panel layout, a
  // prefetch of one room's edit page made the standalone server write the
  // shell of /pengelola/kamar/[code] again with that room's code in it, under
  // .next/server/route-cache on disk (catalog-reach R10.5, R10.6, found by
  // e2e/standalone-prefetch.spec.ts; CLAUDE.md section 11 allows only shells
  // without room data there). Same fix as the dashboard links.
  return (
    <div
      data-testid="room-row"
      data-code={room.code}
      data-status={room.status}
      className={`grid gap-3 rounded-2xl bg-surface p-3 min-[1200px]:items-center min-[1200px]:gap-4 min-[1200px]:px-4 ${room.isActive ? ROW_COLUMNS : INACTIVE_ROW_COLUMNS} ${
        notInCatalog ? "border-[1.5px] border-dashed border-control-line" : "border border-card-line"
      }`}
    >
      <Link
        href={roomEditPath(room.code)}
        prefetch={false}
        data-testid="room-row-link"
        className={`grid min-h-11 items-start gap-x-3 gap-y-1 rounded-xl ${LINK_COLUMNS} min-[1200px]:items-center`}
      >
        {cover ? (
          <Image
            src={`/foto/${room.code}/${cover.id}/thumb.webp`}
            alt={photoAltText(room.code, cover.altText)}
            width={56}
            height={56}
            unoptimized
            className="row-span-3 h-14 w-14 rounded-xl object-cover min-[1200px]:row-span-2"
          />
        ) : (
          <div className="row-span-3 flex h-14 w-14 items-center justify-center rounded-xl bg-[repeating-linear-gradient(135deg,var(--color-placeholder-a)_0_8px,var(--color-placeholder-b)_8px_16px)] p-1 text-center text-[11px] leading-tight font-semibold text-placeholder-ink min-[1200px]:row-span-2">
            Belum ada foto
          </div>
        )}
        <p className={`col-start-2 break-words ${wideCode ? "min-[1200px]:col-span-2" : ""}`}>
          <span className="text-base font-bold text-ink">
            <RoomCode code={room.code} longClass="max-[1199px]:text-[12px]" />
          </span>
          {room.name ? <span className="text-sm text-ink-2"> · {room.name}</span> : null}
        </p>
        <p className="col-start-2 text-[13px] leading-[18px] text-ink-2">{roomFactsText(room)}</p>
        <p
          data-testid="room-price"
          className={`col-start-2 text-sm font-semibold text-ink min-[1200px]:col-start-3 min-[1200px]:text-primary ${
            wideCode ? "min-[1200px]:row-start-2" : "min-[1200px]:row-span-2 min-[1200px]:row-start-1"
          }`}
        >
          {room.monthlyPrice === null ? PRICE_NOT_FILLED_LABEL : formatMonthlyPrice(room.monthlyPrice)}
        </p>
        <ArrowRightIcon className="col-start-3 row-start-1 mt-1 h-5 w-5 text-ink-3 min-[1200px]:hidden" />
      </Link>
      <div data-testid="room-row-status">
        {room.isActive ? (
          <RoomRowStatus code={room.code} status={room.status} availableFrom={room.availableFrom} />
        ) : (
          <StatusPill status={room.status} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {shortTime && room.statusUpdatedAt && (
          <p className="text-xs text-ink-3 min-[1200px]:w-full min-[1200px]:text-[13px] min-[1200px]:text-ink-2">
            <time data-testid="status-time" dateTime={room.statusUpdatedAt} title={fullTime ?? undefined}>
              Diperbarui {shortTime}
            </time>
          </p>
        )}
        {isDraft && (
          <span data-testid="verification" className={`${ROW_LABEL_CLASS} border-dashed`}>
            {VERIFICATION_LABELS.draft}
          </span>
        )}
        {isSimulatedRoom(room) && (
          <span data-testid="simulated-label" className={ROW_LABEL_CLASS}>
            {SIMULATED_ROW_LABEL}
          </span>
        )}
        {notInCatalog && (
          <p data-testid="not-in-catalog" className="w-full text-[13px] font-semibold text-ink-2">
            {NOT_IN_CATALOG_TEXT}
          </p>
        )}
      </div>
      {/* The edit icon of the wide row: the same address as the row link,
          hidden from screen readers and the tab order (one link per row,
          [turunan PF12]). */}
      <Link
        href={roomEditPath(room.code)}
        prefetch={false}
        aria-hidden="true"
        tabIndex={-1}
        className="hidden h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong min-[1200px]:inline-flex"
      >
        <PencilIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}
