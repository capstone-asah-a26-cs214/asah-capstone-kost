import Link from "next/link";
import { Suspense } from "react";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { NEW_ROOM_PATH, RoomCounts, RoomList, ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { AppError } from "@/lib/server/errors";
import { listAdminRooms, summarizeCatalogRooms, type AdminRoom } from "@/lib/server/rooms";

// /pengelola/kamar, every room for the manager (room-management R1). The
// session is checked by AdminGate inside Suspense, with a loading view
// (R1.7, R9.1). Firestore out of reach gives a failure message with a retry
// link, never the "no rooms yet" text (R1.6).

const ROOMS_LOADING_TEXT = "Memuat daftar kamar…";
const NO_ROOMS_TEXT = "Belum ada kamar.";

export default function RoomsPage() {
  return (
    <Suspense fallback={<RoomsLoading />}>
      <AdminGate>{() => <RoomsSection />}</AdminGate>
    </Suspense>
  );
}

function RoomsLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {ROOMS_LOADING_TEXT}
    </p>
  );
}

async function RoomsSection() {
  let rooms: AdminRoom[];
  try {
    rooms = await listAdminRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title="Daftar kamar belum bisa dimuat" message={error.message} retryHref={ROOMS_PAGE_PATH} />;
    }
    throw error;
  }
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] leading-tight font-extrabold">Kamar</h1>
        <AddRoomLink />
      </div>
      {rooms.length === 0 ? (
        <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
          <p>{NO_ROOMS_TEXT}</p>
          <p className="text-sm text-ink-2">Tambahkan kamar pertama. Kamar baru tersimpan sebagai draf.</p>
        </div>
      ) : (
        <>
          {/* Counted from the same read as the rows (R1.11, K16). */}
          <RoomCounts counts={summarizeCatalogRooms(rooms)} />
          <p className="text-sm text-ink-2">
            {rooms.length} kamar, termasuk draf dan yang tidak aktif. Kamar draf tidak tampil di katalog.
          </p>
          <RoomList rooms={rooms} />
        </>
      )}
    </section>
  );
}

function AddRoomLink() {
  return (
    <Link
      href={NEW_ROOM_PATH}
      className="inline-flex h-12 items-center rounded-xl bg-accent px-4 text-base font-bold text-surface hover:bg-accent-hover"
    >
      Tambah kamar
    </Link>
  );
}
