import { connection } from "next/server";
import { HomeIcon } from "@/components/ui/icons";
import {
  groupRoomsByHouse,
  HOUSE_GROUP_LABELS,
  type HouseGroup,
  type HouseGroupKey,
  sortCatalogRooms,
} from "@/lib/catalog";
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
// public-redesign R4.7: the order holds inside each house route.
export const ROOM_ORDER_TEXT =
  "Di tiap rumah, kamar tersedia tampil lebih dulu, lalu yang belum terkonfirmasi, lalu yang terisi.";

// public-redesign R4.2, R4.8 (design.md 5.1, 5.2): the colours of a route. The
// house name is always written in the tag; the colour never stands alone.
const ROUTE_COLOURS: Record<HouseGroupKey, { tag: string; line: string; stop: string }> = {
  front: { tag: "bg-route-front", line: "bg-route-front", stop: "border-route-front" },
  back: { tag: "bg-route-back", line: "bg-route-back", stop: "border-route-back" },
  unknown: { tag: "bg-ink-2", line: "bg-ink-3", stop: "border-ink-3" },
};

// The loading view keeps at least one screen of room for the list (owner's
// decision of 8 December 2026, docs/tampilan.md "Status memuat"), so the
// sections below it stay off screen until the list arrives and nothing
// visible shifts when it does (Lighthouse CLS). The final list is unchanged.
export const CATALOG_LOADING_CLASS =
  "min-h-[100svh] text-sm text-ink-2 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3 lg:mt-7";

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
      <div className="space-y-3 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3 lg:mt-7">
        <VisitTracker page="katalog" filters={visitFilters} />
        <p data-testid="catalog-empty" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
          {CATALOG_EMPTY_TEXT}
        </p>
        {active && (
          /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
          <a
            href="/"
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink"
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
          className="rounded-xl bg-simulated-bg px-3.5 py-2 text-xs leading-snug font-medium text-simulated-ink md:col-span-2 lg:col-span-2 lg:row-start-2 lg:mt-6"
        >
          {SIMULATED_NOTICE_TEXT}
        </p>
      )}

      <section
        id={ROOMS_ANCHOR}
        aria-labelledby="all-rooms-title"
        className="md:scroll-mt-20 space-y-4 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3 lg:mt-7"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="all-rooms-title" className="text-[26px] leading-tight font-bold text-ink lg:text-[28px]">
              Semua kamar
            </h2>
            <p data-testid="filter-result-count" className="text-sm font-medium text-ink-2">
              {countText}
            </p>
          </div>
          <p className="max-w-[70ch] text-[13px] text-ink-3">{ROOM_ORDER_TEXT}</p>
        </div>

        <RoomFilterForm filter={filter} />

        {sorted.length === 0 ? (
          <div
            data-testid="filter-empty"
            className="space-y-3 rounded-2xl border border-card-line bg-surface p-5 text-ink"
          >
            <p className="max-w-[70ch] text-sm font-bold">{FILTER_EMPTY_TEXT}</p>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */}
            <a
              href="/"
              className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink"
            >
              {CLEAR_FILTER_LABEL}
            </a>
          </div>
        ) : (
          <HouseRoutes rooms={sorted} />
        )}
      </section>
    </div>
  );
}

// R4.1, R4.8: the rooms, already filtered and in catalogue order, as one route
// per house: front, back, then "Letak belum dicatat" only when such rooms
// exist. No room is dropped. The first three rows of the whole list load
// their photo eagerly.
export function HouseRoutes({ rooms }: { rooms: PublicRoom[] }) {
  const groups = groupRoomsByHouse(rooms);
  const firstIndex = new Map<HouseGroupKey, number>();
  groups.reduce((start, group) => {
    firstIndex.set(group.house, start);
    return start + group.rooms.length;
  }, 0);
  return (
    <div data-testid="room-list" className="space-y-7">
      {groups.map((group) => (
        <HouseRoute key={group.house} group={group} firstIndex={firstIndex.get(group.house) ?? 0} />
      ))}
    </div>
  );
}

// One house route (design.md 5.2): the tag with the house name as an h3 and
// the room count, then the rows hung on a 6 px line with a round stop each.
// The line and the stops are decoration; the house is also written in every
// row (R4.3).
function HouseRoute({ group, firstIndex }: { group: HouseGroup<PublicRoom>; firstIndex: number }) {
  const label = HOUSE_GROUP_LABELS[group.house];
  const colours = ROUTE_COLOURS[group.house];
  const titleId = `route-${group.house}-title`;
  return (
    <section aria-labelledby={titleId} data-testid="route-group" data-house={group.house}>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <h3
          id={titleId}
          className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[17px] leading-snug font-bold text-surface ${colours.tag}`}
        >
          <HomeIcon className="h-5 w-5 shrink-0" />
          {label}
        </h3>
        <span data-testid="route-count" className="text-[15px] text-ink-2">
          {group.rooms.length} kamar
        </span>
      </div>
      <div className="relative">
        <span
          aria-hidden="true"
          data-testid="route-line"
          className={`route-line absolute top-0 bottom-0 left-[9px] w-1.5 rounded-full ${colours.line}`}
        />
        <ul aria-label={`Kamar di ${label}`} className="grid gap-3 pl-[30px]">
          {group.rooms.map((room, index) => {
            const at = firstIndex + index;
            return (
              <li key={room.code} className="relative flex">
                <span
                  aria-hidden="true"
                  className={`absolute top-[26px] -left-6 h-3 w-3 rounded-full border-[3px] bg-surface md:top-[60px] ${colours.stop}`}
                />
                <RoomCard room={room} eager={at < EAGER_CARD_COUNT} priority={at === 0} />
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function CatalogFailed({ retryHref }: { retryHref: string }) {
  return (
    <section
      role="alert"
      data-testid="catalog-failed"
      className="rounded-2xl bg-error-bg p-4 text-error-ink md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-3 lg:mt-7"
    >
      <p className="text-sm font-bold">{CATALOG_FAILED_TEXT}</p>
      {/* A plain link, so the retry is a full new request. */}
      <a
        href={retryHref}
        className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-bold text-ink transition-colors hover:border-ink"
      >
        Muat ulang
      </a>
    </section>
  );
}
