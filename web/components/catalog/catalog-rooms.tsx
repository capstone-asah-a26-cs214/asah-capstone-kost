import { connection } from "next/server";
import { ChevronRightIcon, ClockIcon, MessageIcon } from "@/components/ui/icons";
import { roomsInfoCountText, sortCatalogRooms } from "@/lib/catalog";
import type { KostFact } from "@/lib/kost-facts";
import { shownStatus } from "@/lib/room-format";
import {
  activeRoomFilterChips,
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
import { getSiteInfo } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { ROOMS_ANCHOR } from "./catalog-header";
import { CatalogSearch } from "./catalog-search";
import { KostFacts } from "./kost-facts";
import { LoadingLine, PageStateCard } from "./page-state-card";
import { publicButtonClass } from "./public-button";
import { EAGER_CARD_COUNT, RoomCard } from "./room-card";
import { CLEAR_FILTER_LABEL, RoomFilterForm } from "./room-filter-form";
import emptySearchIcon from "./search-empty.svg";
import { STATUS_GRID_ANCHOR, StatusGrid } from "./status-grid";
import { VisitTracker } from "./visit-tracker";

// The rooms of the catalogue / (public-catalog R1.1 to R1.12; room-filter
// R1 to R3; responsive-public R2, RP3; public-figma-v4 R8, R9 with the Q4
// default). Read from Firestore on every request via request-scoped
// loadPublicRooms, never from a cross-request cache (17.4).
//
// In DOM order, which is also the phone order: the "Cari kamar" card, laid
// over the lower edge of the banner; the simulation notice; the card list;
// the "Info kosong" card when few rooms are free; the "Status N kamar" grid.
// Without a filter the list holds only the rooms available now ("Kamar
// tersedia") and links to the grid, which always shows every public room;
// with a filter the list holds every matching room ("Hasil saringan").

// [turunan C18] Loading view of the room list.
export const CATALOG_LOADING_TEXT = "Memuat daftar kamar…";
export const CATALOG_EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";
export const FILTER_EMPTY_TEXT = "Tidak ada kamar yang cocok";
// public-figma-v4 Task 17 (design.md 9.3 (b)): the one-line text split into
// the card's title and body; CATALOG_FAILED_TEXT is still what the card reads.
export const CATALOG_FAILED_TITLE = "Data kamar belum bisa dimuat.";
export const CATALOG_FAILED_BODY = "Muat ulang halaman ini sebentar lagi.";
export const CATALOG_FAILED_TEXT = `${CATALOG_FAILED_TITLE} ${CATALOG_FAILED_BODY}`;
// [turunan C13]
export const SIMULATED_NOTICE_TEXT =
  "Sebagian kamar di halaman ini memakai data simulasi untuk uji coba, bukan data usaha. Kamar itu diberi label Simulasi.";
export const AVAILABLE_LIST_TITLE = "Kamar tersedia";
export const FILTERED_LIST_TITLE = "Hasil saringan";
// design.md 6.2 (c) [asumsi]: titles of the "Info kosong" card.
export const NO_FREE_ROOM_TITLE = "Belum ada kamar yang kosong";
export const FEW_FREE_ROOMS_TITLE = "Kamar lain sedang terisi";

export const allRoomsLinkText = (count: number) => `Lihat semua ${count} kamar`;

// The loading view keeps at least one screen of room for the list (owner's
// decision of 8 December 2026, docs/tampilan.md "Status memuat"), so the
// sections below it stay off screen until the list arrives and nothing
// visible shifts when it does (Lighthouse CLS). The final list is unchanged.
export const CATALOG_LOADING_CLASS = "min-h-[100svh] space-y-4 md:col-span-2 lg:col-span-12";

// public-figma-v4 Task 17 (Figma 67:238; design.md 9.3 (e)): inside the same
// room, the still loading line, then a still skeleton of the search card and
// of two room cards. The skeleton is hidden from screen readers and never
// moves (owner, 11 December 2026).
const SKELETON_BAR = "rounded-lg bg-card-line";

function RoomCardSkeleton() {
  return (
    <div className="space-y-3 rounded-[20px] bg-surface p-3 shadow-card">
      <div className="h-[180px] rounded-2xl bg-photo" />
      <div className="space-y-2 px-1 pb-1">
        <div className={`h-[18px] w-[140px] ${SKELETON_BAR}`} />
        <div className={`h-3.5 w-[220px] max-w-full ${SKELETON_BAR}`} />
        <div className={`h-[22px] w-[100px] ${SKELETON_BAR}`} />
      </div>
    </div>
  );
}

export function CatalogLoading() {
  return (
    <div data-testid="catalog-loading" className={CATALOG_LOADING_CLASS}>
      <LoadingLine>{CATALOG_LOADING_TEXT}</LoadingLine>
      <div aria-hidden="true" data-testid="catalog-loading-skeleton" className="space-y-4">
        <div className="space-y-2.5 rounded-[20px] bg-surface p-4 shadow-card">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-11 rounded-xl bg-card-line" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <RoomCardSkeleton />
          <RoomCardSkeleton />
        </div>
      </div>
    </div>
  );
}

const RESET_LINK_CLASS = publicButtonClass({ variant: "soft", size: "md" });

export async function CatalogRooms({
  searchParams,
  facts = [],
}: {
  searchParams?: Promise<RawSearchParams>;
  facts?: readonly KostFact[];
} = {}) {
  await connection();
  const hasFacts = facts.length > 0;
  const filter = parseRoomFilter(searchParams ? await searchParams : undefined);
  const active = hasActiveRoomFilter(filter);
  const criteria = activeRoomFilterChips(filter);
  const budget = criteria.find((item) => item.key === "budget");
  const query = roomFilterQuery(filter);
  const retryHref = query ? `/${query}` : "/";

  let rooms: PublicRoom[];
  try {
    rooms = await loadPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <div className="contents">
          <CatalogFailed retryHref={retryHref} />
          {hasFacts && <KostFacts facts={facts} className="md:col-span-2 lg:col-span-4 lg:col-start-1" />}
        </div>
      );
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
      <div className="contents">
        <div className="space-y-3 md:col-span-2 lg:col-span-12">
          <VisitTracker page="katalog" filters={visitFilters} />
          <p data-testid="catalog-empty" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
            {CATALOG_EMPTY_TEXT}
          </p>
          {active && (
            /* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */
            <a href="/" className={RESET_LINK_CLASS}>
              {CLEAR_FILTER_LABEL}
            </a>
          )}
        </div>
        {hasFacts && <KostFacts facts={facts} className="md:col-span-2 lg:col-span-4 lg:col-start-1" />}
      </div>
    );
  }

  // Q4 default (design.md 7.3): only the rooms available now without a
  // filter; every matching room with one. Catalogue order in both.
  const shown = sortCatalogRooms(
    active ? filterPublicRooms(rooms, filter) : rooms.filter((room) => shownStatus(room.status) === "available"),
  );
  // [turunan F4] Show simulation notice only when a visible room is simulated.
  const hasSimulated = shown.some((room) => room.isDataSimulated || room.isStatusSimulated);
  const countText = filterResultCountText(shown.length, active ? rooms.length : shown.length, active);
  const occupiedCount = rooms.filter((room) => shownStatus(room.status) === "occupied").length;
  const unconfirmedCount = rooms.filter((room) => shownStatus(room.status) === "unconfirmed").length;
  // R8.9 (Q13) and design.md 9: "Info kosong" without a filter, on every
  // width when no room is free, from 1024 px when only one is.
  const info = active ? null : shown.length === 0 ? "none" : shown.length === 1 ? "few" : null;
  // public-figma-v4 Task 18 (Figma 67:366; design.md 9.4 (c)): with no free
  // room the card takes the list's place at every width, and holds #kamar.
  const listShown = info !== "none";
  const roomListSection = listShown ? (
    <section
      id={ROOMS_ANCHOR}
      aria-labelledby="all-rooms-title"
      className={`scroll-mt-20 space-y-4 md:col-span-2 ${info === null ? "lg:col-span-12" : ""}`}
    >
      {/* Owner's request of 11 December 2026: "Lihat semua N kamar" sits
          under the title on the left, never at the right end of a
          full-width list, where the fixed chat launcher covered it at
          1280x800 (docs/testing/public-figma-v4.md). */}
      <div data-filtered={active || undefined} className="flex flex-col items-start gap-y-0.5">
        <h2 id="all-rooms-title" className="text-[22px] leading-[30px] font-semibold text-ink lg:text-[26px] lg:leading-9">
          {active ? FILTERED_LIST_TITLE : AVAILABLE_LIST_TITLE}
        </h2>
        <p data-testid="filter-result-count" className="text-[13px] leading-5 text-ink-3">
          {countText}
        </p>
        {active && (
          <p data-testid="catalog-criteria" className="text-sm leading-6 text-ink-2">
            {criteria.map((item) => item.label).join(" · ")}
            {!filter.availableOnly && " · Semua status"}
          </p>
        )}
        {budget && (
          <a href={budget.removeHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-strong hover:underline">
            Hapus batas harga
          </a>
        )}
        {!active && (
          <a
            href={`#${STATUS_GRID_ANCHOR}`}
            data-testid="all-rooms-link"
            className="inline-flex min-h-11 items-center text-[14px] leading-5 font-semibold text-primary-strong hover:underline"
          >
            {allRoomsLinkText(rooms.length)}
          </a>
        )}
      </div>

      {active && shown.length === 0 ? (
        <div
          data-testid="filter-empty"
          className="space-y-2 rounded-2xl border border-card-line bg-surface p-5 text-ink"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
            <span
              aria-hidden="true"
              className="h-[18px] w-[18px] bg-contain bg-no-repeat"
              style={{ backgroundImage: `url("${emptySearchIcon.src}")` }}
            />
          </span>
          <p className="text-[15px] leading-[22px] font-semibold">{FILTER_EMPTY_TEXT}</p>
          <p className="text-[13px] leading-5 text-ink-2">Coba hapus salah satu saringan atau lihat semua kamar.</p>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full GET navigation to reset filter */}
          <a href="/" className={RESET_LINK_CLASS}>
            {CLEAR_FILTER_LABEL}
          </a>
        </div>
      ) : (
        shown.length > 0 && (
          <RoomCardList rooms={shown} label={active ? FILTERED_LIST_TITLE : AVAILABLE_LIST_TITLE} />
        )
      )}
    </section>
  ) : null;

  return (
    <div className="contents">
      <VisitTracker page="katalog" filters={visitFilters} />
      {/* Leave the controls clear of the fixed 56px launcher and its 16px
          inset until the centered column has enough space on its right. */}
      <div
        id="catalog-search-card"
        data-testid="catalog-search-card"
        className="relative z-10 mx-3 -mt-14 min-w-0 space-y-4 rounded-[20px] border border-card-line bg-surface p-4 shadow-card max-[34rem]:pr-11 md:col-span-2 md:mx-5 md:-mt-16 md:max-lg:pr-8 lg:col-span-12 lg:mx-8 lg:-mt-[120px] lg:p-6"
      >
        <CatalogSearch />
        <RoomFilterForm filter={filter} />
      </div>
      {/* Compact single-line bar for the whole page; each card keeps its own label (R1.12, R6.1). */}
      {hasSimulated && (
        <p
          role="note"
          data-testid="simulated-notice"
          className="rounded-xl bg-simulated-bg px-3.5 py-2 text-xs leading-snug font-medium text-simulated-ink md:col-span-2 lg:col-span-12"
        >
          {SIMULATED_NOTICE_TEXT}
        </p>
      )}

      {info !== null ? (
        <>
          {/* 15 December 2026: on desktop (>= 1024 px), the left 8 columns
              (list or 0-free card then status grid) and right 4 columns ("Info
              kosong" then "Kenapa di sini") flow independently 24 px apart;
              below 1024 px `contents` dissolves both wrappers so mobile and
              tablet DOM flow and spacing stay identical. */}
          <div
            data-testid="catalog-left-column"
            className="contents lg:col-span-8 lg:col-start-1 lg:flex lg:min-w-0 lg:flex-col lg:gap-6"
          >
            {roomListSection ?? (
              <RoomsInfoCard
                kind="none"
                countText={roomsInfoCountText(occupiedCount, unconfirmedCount) ?? ""}
                className="scroll-mt-20 md:col-span-2"
              />
            )}
            <StatusGrid rooms={sortCatalogRooms(rooms)} className="md:col-span-2" />
          </div>
          {(info === "few" || hasFacts) && (
            <div
              data-testid="catalog-right-column"
              className="contents lg:col-span-4 lg:col-start-9 lg:flex lg:min-w-0 lg:flex-col lg:gap-6"
            >
              {info === "few" && (
                <RoomsInfoCard
                  kind="few"
                  countText={roomsInfoCountText(occupiedCount, unconfirmedCount) ?? ""}
                  className="hidden lg:block"
                />
              )}
              {hasFacts && <KostFacts facts={facts} className="md:col-span-2" />}
            </div>
          )}
        </>
      ) : (
        <>
          {roomListSection}
          <StatusGrid rooms={sortCatalogRooms(rooms)} className="md:col-span-2 lg:col-span-8 lg:col-start-1" />
          {hasFacts && <KostFacts facts={facts} className="md:col-span-2 lg:col-span-4 lg:col-start-9" />}
        </>
      )}
    </div>
  );
}

// The cards, already chosen and in catalogue order. The first three load
// their photo eagerly and the first one with priority (R8.6).
export function RoomCardList({ rooms, label }: { rooms: readonly PublicRoom[]; label: string }) {
  return (
    <ul data-testid="room-list" aria-label={label} className="grid gap-4 md:grid-cols-2 lg:grid-cols-1">
      {rooms.map((room, at) => (
        <li key={room.code} data-motion-section="" className="room-entry flex">
          <RoomCard room={room} eager={at < EAGER_CARD_COUNT} priority={at === 0} />
        </li>
      ))}
    </ul>
  );
}

// "Info kosong" (Figma 25:462) and the state with no free room (Figma
// 67:366; design.md 9.4): counts from the data, an outlined "Tanya pengelola"
// with the general template when a number is set, and a link to the status
// grid. With no free room the card stands in for the list and holds #kamar.
function RoomsInfoCard({
  kind,
  countText,
  className,
}: {
  kind: "none" | "few";
  countText: string;
  className: string;
}) {
  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  const none = kind === "none";
  const askLink =
    waUrl !== null ? (
      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={
          none ? `${publicButtonClass({ variant: "outline", size: "lg" })} w-full` : publicButtonClass({ variant: "outline", size: "md" })
        }
      >
        {none && <MessageIcon className="h-[18px] w-[18px] shrink-0" />}
        Tanya pengelola
      </a>
    ) : null;
  return (
    <aside
      id={none ? ROOMS_ANCHOR : undefined}
      data-testid="rooms-info-card"
      data-kind={kind}
      aria-labelledby="rooms-info-title"
      className={`w-full space-y-3 self-start rounded-[20px] bg-primary-soft p-5 text-ink ${className}`}
    >
      <span
        aria-hidden="true"
        className={
          none
            ? "flex h-11 w-11 items-center justify-center rounded-full bg-surface text-primary-strong"
            : "flex h-10 w-10 items-center justify-center rounded-xl bg-surface text-primary-strong"
        }
      >
        <ClockIcon className={none ? "h-[22px] w-[22px]" : "h-5 w-5"} />
      </span>
      <h2
        id="rooms-info-title"
        className={none ? "text-[18px] leading-[26px] font-semibold text-ink" : "text-[17px] leading-6 font-semibold text-ink"}
      >
        {none ? NO_FREE_ROOM_TITLE : FEW_FREE_ROOMS_TITLE}
      </h2>
      <p data-testid="rooms-info-occupied" className={none ? "text-[15px] leading-6 text-ink-2" : "text-[13px] leading-5 text-ink-2"}>
        {countText}
      </p>
      {none ? (
        <div className="space-y-1">
          {askLink}
          <a
            href={`#${STATUS_GRID_ANCHOR}`}
            data-testid="rooms-info-status-link"
            className="inline-flex min-h-11 items-center gap-1.5 text-[13px] leading-[18px] font-semibold text-primary-strong underline underline-offset-4"
          >
            <ChevronRightIcon className="h-[18px] w-[18px] shrink-0" />
            Lihat status semua kamar
          </a>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {askLink}
          <a
            href={`#${STATUS_GRID_ANCHOR}`}
            data-testid="rooms-info-status-link"
            className="inline-flex min-h-11 items-center text-[14px] leading-5 font-semibold text-primary-strong underline underline-offset-4"
          >
            Lihat status semua kamar
          </a>
        </div>
      )}
    </aside>
  );
}

// public-figma-v4 Task 17 (Figma 67:306; design.md 9.3 (c)) replaced the
// error-coloured box: the v4 state card with an h2 (the banner holds the H1),
// a plain "Muat ulang" link to the same filtered URL, and no way back, since
// this is the catalogue.
function CatalogFailed({ retryHref }: { retryHref: string }) {
  return (
    <PageStateCard
      testId="catalog-failed"
      alert
      headingLevel={2}
      title={CATALOG_FAILED_TITLE}
      body={CATALOG_FAILED_BODY}
      retryHref={retryHref}
      className="md:col-span-2 md:max-w-[560px] lg:col-span-12"
    />
  );
}
