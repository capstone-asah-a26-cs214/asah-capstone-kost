import { connection } from "next/server";
import { sortCatalogRooms } from "@/lib/catalog";
import {
  filterPublicRooms,
  filterResultCountText,
  hasActiveRoomFilter,
  parseRoomFilter,
  roomFilterQuery,
  type RawSearchParams,
} from "@/lib/room-filter";
import { AppError } from "@/lib/server/errors";
import { listPublicRooms, type PublicRoom } from "@/lib/server/rooms";
import { EAGER_CARD_COUNT, RoomCard } from "./room-card";
import { CLEAR_FILTER_LABEL, RoomFilterForm } from "./room-filter-form";
import { VisitTracker } from "./visit-tracker";

// The rooms of the catalogue / (public-catalog R1.1 to R1.12; room-filter
// R1 to R3). Read from Firestore on every request inside the page's Suspense
// boundary, never from a cache (project-foundation 17.4, 17.5). Only
// listPublicRooms is used, so a draft or an inactive room never reaches the
// page (R1.1). Filtering runs on the server from URL searchParams against
// that same room list. Firestore out of reach gives a failure message with a
// reload link, never the "no rooms" text (R1.8).

// [turunan C18] Loading view of the room list.
export const CATALOG_LOADING_TEXT = "Memuat daftar kamar…";
export const CATALOG_EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";
export const FILTER_EMPTY_TEXT = "Tidak ada kamar yang cocok";
export const CATALOG_FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
// [turunan C13]
export const SIMULATED_NOTICE_TEXT =
  "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi.";
export const ROOM_ORDER_TEXT = "Kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi.";

export function CatalogLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {CATALOG_LOADING_TEXT}
    </p>
  );
}

export async function CatalogRooms({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
} = {}) {
  await connection();
  const filter = parseRoomFilter(searchParams ? await searchParams : undefined);
  const active = hasActiveRoomFilter(filter);
  const query = roomFilterQuery(filter);
  const retryHref = query ? `/${query}` : "/";

  let rooms: PublicRoom[];
  try {
    rooms = await listPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <CatalogFailed retryHref={retryHref} />;
    }
    throw error;
  }

  const visitFilters = {
    ac: filter.ac !== null,
    kmd: filter.privateBathroom,
    rumah: filter.house !== null,
    tersedia: filter.availableOnly,
  };

  if (rooms.length === 0) {
    return (
      <div className="space-y-3">
        <VisitTracker page="katalog" filters={visitFilters} />
        <p data-testid="catalog-empty" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
          {CATALOG_EMPTY_TEXT}
        </p>
        {active && (
          /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink"
          >
            {CLEAR_FILTER_LABEL}
          </a>
        )}
      </div>
    );
  }

  const sorted = sortCatalogRooms(filterPublicRooms(rooms, filter));
  // [turunan F4] Show simulation notice only when a visible room is simulated.
  const hasSimulated = sorted.some((room) => room.isDataSimulated || room.isStatusSimulated);
  return (
    <div className="space-y-5">
      <VisitTracker page="katalog" filters={visitFilters} />
      {/* One notice for the whole page; each card keeps its own label (R1.12, R6.1). */}
      {hasSimulated && (
        <p
          role="note"
          data-testid="simulated-notice"
          className="rounded-2xl bg-simulated-bg p-4 text-sm text-simulated-ink"
        >
          <span className="block max-w-[70ch]">{SIMULATED_NOTICE_TEXT}</span>
        </p>
      )}
      <section aria-labelledby="all-rooms-title" className="space-y-3 md:space-y-4">
        <div>
          <h2 id="all-rooms-title" className="text-lg font-extrabold text-ink">
            Semua kamar
          </h2>
          <p className="max-w-[70ch] text-[13px] text-ink-3">{ROOM_ORDER_TEXT}</p>
        </div>
        <RoomFilterForm filter={filter} />
        <p data-testid="filter-result-count" className="text-sm font-medium text-ink-2">
          {filterResultCountText(sorted.length, rooms.length, active)}
        </p>
        {sorted.length === 0 ? (
          <div
            data-testid="filter-empty"
            className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 text-ink"
          >
            <p className="max-w-[70ch] text-sm font-semibold">{FILTER_EMPTY_TEXT}</p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */}
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
            >
              {CLEAR_FILTER_LABEL}
            </a>
          </div>
        ) : (
          <ul
            aria-label="Daftar kamar"
            data-testid="room-list"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-3"
          >
            {sorted.map((room, index) => (
              <li key={room.code} className="flex">
                <RoomCard room={room} eager={index < EAGER_CARD_COUNT} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CatalogFailed({ retryHref }: { retryHref: string }) {
  return (
    <section role="alert" data-testid="catalog-failed" className="rounded-2xl bg-error-bg p-4 text-error-ink">
      <p className="text-sm font-semibold">{CATALOG_FAILED_TEXT}</p>
      {/* A plain link, so the retry is a full new request. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a reload, not client navigation */}
      <a
        href={retryHref}
        className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
      >
        Muat ulang
      </a>
    </section>
  );
}
