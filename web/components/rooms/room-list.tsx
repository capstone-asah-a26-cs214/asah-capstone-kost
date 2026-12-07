import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/status-pill";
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
import type { CatalogRoomCounts, AdminRoom } from "@/lib/server/rooms";
import type { RoomStatus } from "@/lib/schemas/room";

// The rows of /pengelola/kamar (room-management R1.1 to R1.4, R1.8, R1.10 to
// R1.12; K16 to K18), after docs/tampilan.md. Active rooms come first, by
// code, then the inactive rooms in their own "Tidak aktif" section, by code
// too; listAdminRooms already gives them by code. Each row is one link to
// the edit page, large enough for a finger.

export const ROOMS_PAGE_PATH = "/pengelola/kamar";
export const NEW_ROOM_PATH = "/pengelola/kamar/baru";
export const roomEditPath = (code: string) => `/pengelola/kamar/${code}`;

// [turunan K16] Text of the count boxes.
export const COUNTS_CAPTION = "Kamar yang tampil di katalog.";
export const NOT_IN_CATALOG_TEXT = "Belum tampil di katalog";
export const INACTIVE_TITLE = "Tidak aktif";

// The order of R1.11, which is also the catalogue's order of groups.
const COUNT_ORDER: readonly RoomStatus[] = ["available", "unconfirmed", "occupied"];

export function draftCountText(drafts: number): string {
  return drafts === 0 ? "Tidak ada draf." : `${drafts} draf belum tampil di katalog.`;
}

// The background and text of each count box, in its status colours (K16,
// changed by the owner in task 17).
const COUNT_LOOK: Record<RoomStatus, string> = {
  available: "bg-available-bg text-available-ink",
  unconfirmed: "bg-unconfirmed-bg text-unconfirmed-ink",
  occupied: "bg-occupied-soft-bg text-occupied-soft-ink",
};

// A small neutral outlined label of a row: draft and simulation (R1.2, R1.3,
// R1.4, K17). No check icon, so none looks like the available status. A
// verified room gets no verification label: that is the usual state, and the
// edit page shows the full verification status (owner, 24 November 2026).
// The simulation label is the short "Simulasi" of the catalogue card, so it
// fits next to the status pill at 360 px (owner, 24 November 2026).
const ROW_LABEL_CLASS =
  "inline-flex items-center rounded-full border border-control-line px-2.5 py-1 text-[13px] leading-none font-semibold text-ink-2";
export const SIMULATED_ROW_LABEL = SIMULATED_SHORT_LABEL;

// Three boxes in their status colours, and the drafts on their own line
// (R1.11, K16).
export function RoomCounts({ counts }: { counts: CatalogRoomCounts }) {
  return (
    <section aria-labelledby="room-counts-title" className="space-y-2">
      <h2 id="room-counts-title" className="text-[13px] text-ink-3">
        {COUNTS_CAPTION}
      </h2>
      <dl className="grid grid-cols-3 gap-2">
        {COUNT_ORDER.map((status) => (
          <div
            key={status}
            data-testid="room-count"
            data-status={status}
            className={`flex flex-col-reverse justify-end rounded-2xl p-3 ${COUNT_LOOK[status]}`}
          >
            <dt className="text-[12px] leading-tight font-semibold">{ROOM_STATUS_LABELS[status]}</dt>
            <dd className="text-[22px] leading-tight font-extrabold">{counts.byStatus[status]}</dd>
          </div>
        ))}
      </dl>
      <p data-testid="draft-count" className="text-[13px] text-ink-2">
        {draftCountText(counts.drafts)}
      </p>
    </section>
  );
}

export function RoomList({ rooms }: { rooms: AdminRoom[] }) {
  const active = rooms.filter((room) => room.isActive);
  const inactive = rooms.filter((room) => !room.isActive);
  return (
    <div className="space-y-6">
      {active.length > 0 ? (
        <ul aria-label="Daftar kamar" className="space-y-3">
          {active.map((room) => (
            <li key={room.code}>
              <RoomRow room={room} />
            </li>
          ))}
        </ul>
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
    </div>
  );
}

// A card row (K17, made shorter in task 17): thumbnail; code and type on one
// line; price; one line of labels (status pill, "Draf" for a draft only,
// simulation);
// the short status time; and an arrow. The section tells whether a room is
// active, so the row has no activity label (R1.2). The simulation note box
// is on the edit page only (R1.3). An active draft has a dashed border and
// says it is not in the catalogue yet (R1.12).
function RoomRow({ room }: { room: AdminRoom }) {
  const [cover] = room.photos;
  const shortTime = formatWibShortDateTime(room.statusUpdatedAt);
  const fullTime = formatWibDateTime(room.statusUpdatedAt);
  const isDraft = room.verificationStatus !== "verified";
  const notInCatalog = room.isActive && isDraft;
  // Not prefetched: after a room save had revalidated the panel layout, a
  // prefetch of one room's edit page made the standalone server write the
  // shell of /pengelola/kamar/[code] again with that room's code in it, under
  // .next/server/route-cache on disk (catalog-reach R10.5, R10.6, found by
  // e2e/standalone-prefetch.spec.ts; CLAUDE.md section 11 allows only shells
  // without room data there). Same fix as the dashboard links.
  return (
    <Link
      href={roomEditPath(room.code)}
      prefetch={false}
      data-testid="room-row"
      data-code={room.code}
      className={`flex min-h-11 items-start gap-3 rounded-2xl bg-surface p-3 hover:border-ink ${
        notInCatalog ? "border-[1.5px] border-dashed border-control-line" : "border border-card-line"
      }`}
    >
      {cover ? (
        <Image
          src={`/foto/${room.code}/${cover.id}/thumb.webp`}
          alt={photoAltText(room.code, cover.altText)}
          width={56}
          height={56}
          unoptimized
          className="h-14 w-14 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[repeating-linear-gradient(135deg,var(--color-placeholder-a)_0_8px,var(--color-placeholder-b)_8px_16px)] p-1 text-center text-[11px] leading-tight font-semibold text-placeholder-ink">
          Belum ada foto
        </div>
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="break-words">
          <span className="text-base font-bold text-ink">{room.code}</span>{" "}
          <span className="text-sm text-ink-2">
            {room.roomType}
            {room.name ? ` · ${room.name}` : ""}
          </span>
        </p>
        <p className="text-sm font-semibold text-ink">
          {room.monthlyPrice === null ? PRICE_NOT_FILLED_LABEL : formatMonthlyPrice(room.monthlyPrice)}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusPill status={room.status} />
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
        </div>
        {shortTime && room.statusUpdatedAt && (
          <p className="text-xs text-ink-3">
            <time data-testid="status-time" dateTime={room.statusUpdatedAt} title={fullTime ?? undefined}>
              Diperbarui {shortTime}
            </time>
          </p>
        )}
        {notInCatalog && (
          <p data-testid="not-in-catalog" className="text-[13px] font-semibold text-ink-2">
            {NOT_IN_CATALOG_TEXT}
          </p>
        )}
      </div>
      <ArrowRightIcon className="mt-1 h-5 w-5 shrink-0 text-ink-3" />
    </Link>
  );
}
