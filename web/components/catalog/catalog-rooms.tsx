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
import { loadPublicRooms } from "@/lib/server/catalog-page";
import { AppError } from "@/lib/server/errors";
import type { PublicRoom } from "@/lib/server/rooms";
import { ROOMS_ANCHOR } from "./catalog-header";
import { EAGER_CARD_COUNT, RoomCard } from "./room-card";
import { CLEAR_FILTER_LABEL, RoomFilterForm } from "./room-filter-form";
import { VisitTracker } from "./visit-tracker";

// The rooms of the catalogue / (public-catalog R1.1 to R1.12; room-filter
// R1 to R3; responsive-public R2, RP3). Read from Firestore on every request
// via request-scoped loadPublicRooms, never from a cross-request cache (17.4).

// [turunan C18] Loading view of the room list.
export const CATALOG_LOADING_TEXT = "Memuat daftar kamar…";
export const CATALOG_EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";
export const FILTER_EMPTY_TEXT = "Tidak ada kamar yang cocok";
export const CATALOG_FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
// [turunan C13]
export const SIMULATED_NOTICE_TEXT =
  "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi.";
export const ROOM_ORDER_TEXT = "Kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi.";

// The loading view keeps at least one screen of room for the list (owner's
// decision of 8 December 2026, docs/tampilan.md "Status memuat"), so the
// sections below it stay off screen until the list arrives and nothing
// visible shifts when it does (Lighthouse CLS). The final list is unchanged.
export const CATALOG_LOADING_CLASS =
  "min-h-[100svh] text-sm text-ink-2 md:col-span-2 lg:col-span-4 lg:col-start-1 lg:row-start-3 lg:mt-6";

export function CatalogLoading() {
  return (
    <p role="status" className={CATALOG_LOADING_CLASS}>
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
    rooms = await loadPublicRooms();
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
      <div className="space-y-3 md:col-span-2 lg:col-span-4 lg:row-start-3 lg:mt-6">
        <VisitTracker page="katalog" filters={visitFilters} />
        <p data-testid="catalog-empty" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
          {CATALOG_EMPTY_TEXT}
        </p>
        {active && (
          /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink"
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
  const countText = filterResultCountText(sorted.length, rooms.length, active);

  return (
    <div className="contents">
      <VisitTracker page="katalog" filters={visitFilters} />
      {/* Compact single-line bar for the whole page; each card keeps its own label (R1.12, R6.1). */}
      {hasSimulated && (
        <p
          role="note"
          data-testid="simulated-notice"
          className="rounded-xl bg-simulated-bg px-3.5 py-2 text-xs leading-snug font-medium text-simulated-ink md:col-span-2 lg:col-span-4 lg:row-start-2 lg:mt-6"
        >
          {SIMULATED_NOTICE_TEXT}
        </p>
      )}

      <RoomFilterForm
        filter={filter}
        resultCountText={countText}
        className="md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3 lg:mt-7"
      />

      <section
        id={ROOMS_ANCHOR}
        aria-labelledby="all-rooms-title"
        className="scroll-mt-20 space-y-3 md:col-span-2 md:space-y-4 lg:col-span-3 lg:col-start-2 lg:row-span-2 lg:row-start-3 lg:mt-7"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="all-rooms-title" className="text-lg font-extrabold text-ink lg:text-xl">
              Semua kamar
            </h2>
            <p data-testid="filter-result-count" className="text-sm font-medium text-ink-2">
              {countText}
            </p>
          </div>
          <p className="max-w-[70ch] text-[13px] text-ink-3">{ROOM_ORDER_TEXT}</p>
        </div>

        {sorted.length === 0 ? (
          <div
            data-testid="filter-empty"
            className="space-y-3 rounded-2xl border border-card-line bg-surface p-5 text-ink"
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
            className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 lg:grid-cols-2 xl:grid-cols-3"
          >
            {sorted.map((room, index) => (
              <li key={room.code} className="flex">
                <RoomCard room={room} eager={index < EAGER_CARD_COUNT} priority={index === 0} />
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
    <section
      role="alert"
      data-testid="catalog-failed"
      className="rounded-2xl bg-error-bg p-4 text-error-ink md:col-span-2 lg:col-span-4 lg:row-start-3 lg:mt-6"
    >
      <p className="text-sm font-semibold">{CATALOG_FAILED_TEXT}</p>
      {/* A plain link, so the retry is a full new request. */}
      <a
        href={retryHref}
        className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink transition-colors hover:border-ink"
      >
        Muat ulang
      </a>
    </section>
  );
}
