import Link from "next/link";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import {
  catalogCountText,
  isCatalogRoom,
  NEW_ROOM_PATH,
  ROW_HINT_TEXT,
  RoomList,
} from "@/components/rooms/room-list";
import { RoomStatusChips } from "@/components/rooms/room-status-chips";
import { buttonClass } from "@/components/ui/button-class";
import { pageTitleClass } from "@/components/ui/form-styles";
import { PlusIcon } from "@/components/ui/icons";
import type { RawSearchParams } from "@/lib/room-filter";
import { parsePanelStatusFilter, roomListHref } from "@/lib/room-list-filter";
import { AppError } from "@/lib/server/errors";
import { listAdminRooms, summarizeCatalogRooms, type AdminRoom } from "@/lib/server/rooms";

// /pengelola/kamar, every room for the manager (room-management R1;
// panel-figma-v4 R10, [turunan PF22]). The session is checked by AdminGate
// inside Suspense, with a loading view the size of the page (R1.7, R9.1,
// R10.11). Firestore out of reach gives a failure message with a retry link,
// never the "no rooms yet" text (R1.6, R10.10). The status chips are links
// with `?status=`, read here on the server, so the filter works without
// JavaScript (R10.2 to R10.4). One room read gives the rows and the chip
// numbers (R1.11, R10.6).

const ROOMS_LOADING_TEXT = "Memuat daftar kamar…";
const NO_ROOMS_TEXT = "Belum ada kamar.";
const ADD_ROOM_TEXT = "Tambah kamar";
const ADD_ROOM_SHORT_TEXT = "Tambah";
const FILTER_LABEL = "Saring status kamar";

const CHIPS_CLASS = "-mx-1 flex gap-2 overflow-x-auto px-1 py-1";

export default function RoomsPage({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<RoomsLoading />}>
      <AdminGate>{() => <RoomsSection searchParams={searchParams} />}</AdminGate>
    </Suspense>
  );
}

// The same blocks as the page, so nothing jumps when the rooms arrive
// (R10.11): the heading row, the chip row, and three row cards.
function RoomsLoading() {
  return (
    <div data-testid="rooms-loading" className="space-y-5">
      <p role="status" className="sr-only">
        {ROOMS_LOADING_TEXT}
      </p>
      <div aria-hidden="true" className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-8 w-28 rounded-lg bg-card-line" />
          <div className="h-4 w-40 rounded bg-card-line" />
        </div>
        <div className="h-11 w-24 rounded-xl bg-card-line" />
      </div>
      <div aria-hidden="true" className="flex gap-2 overflow-hidden py-1">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="h-11 w-24 shrink-0 rounded-full bg-card-line" />
        ))}
      </div>
      <div aria-hidden="true" className="space-y-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-[172px] rounded-2xl border border-card-line bg-surface min-[1200px]:h-20" />
        ))}
      </div>
    </div>
  );
}

async function RoomsSection({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  const filter = parsePanelStatusFilter(searchParams ? await searchParams : undefined);
  let rooms: AdminRoom[];
  try {
    rooms = await listAdminRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title="Daftar kamar belum bisa dimuat" message={error.message} retryHref={roomListHref(filter)} />;
    }
    throw error;
  }
  const catalog = rooms.filter(isCatalogRoom).length;
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className={pageTitleClass}>Kamar</h1>
          {rooms.length > 0 && (
            <p data-testid="catalog-count" className="text-[13px] text-ink-2">
              {catalogCountText(catalog)}
            </p>
          )}
        </div>
        <AddRoomLink />
      </div>
      {rooms.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
          <p>{NO_ROOMS_TEXT}</p>
          <p className="text-sm text-ink-2">Tambahkan kamar pertama. Kamar baru tersimpan sebagai draf.</p>
        </div>
      ) : (
        <>
          <div role="group" aria-label={FILTER_LABEL}>
            <RoomStatusChips
              counts={summarizeCatalogRooms(rooms)}
              active={filter}
              testId="room-list-chip"
              className={CHIPS_CLASS}
            />
          </div>
          <p data-testid="room-list-hint" className="text-[13px] text-ink-2">
            {ROW_HINT_TEXT}
          </p>
          <RoomList rooms={rooms} filter={filter} />
        </>
      )}
    </section>
  );
}

// The one filled button of the page (design 5): "Tambah" below 1024 px,
// "Tambah kamar" from 1024 px, always named "Tambah kamar".
function AddRoomLink() {
  return (
    <Link href={NEW_ROOM_PATH} aria-label={ADD_ROOM_TEXT} className={buttonClass({ variant: "primary", size: "md" })}>
      <PlusIcon className="h-4 w-4" />
      <span className="lg:hidden">{ADD_ROOM_SHORT_TEXT}</span>
      <span className="max-lg:hidden">{ADD_ROOM_TEXT}</span>
    </Link>
  );
}
