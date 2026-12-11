import Link from "next/link";
import { Suspense } from "react";
import { AdminGate } from "@/components/panel/admin-gate";
import { RoomForm } from "@/components/rooms/room-form";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";

// /pengelola/kamar/baru, the add-room form (room-management R2). The session
// is checked by AdminGate inside Suspense, with a loading view (R9.1). The
// form reads nothing from Firestore; it only writes through createRoomAction.

export default function NewRoomPage() {
  return (
    <Suspense fallback={<NewRoomLoading />}>
      <AdminGate>
        {() => (
          <section className="space-y-4">
            <Link href={ROOMS_PAGE_PATH} className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong">
              Kembali ke daftar kamar
            </Link>
            <h1 className="text-[26px] leading-tight font-extrabold">Tambah kamar</h1>
            <p className="text-sm text-ink-2">
              Kamar baru tersimpan sebagai draf dengan status belum terkonfirmasi, dan belum tampil di katalog.
            </p>
            <RoomForm />
          </section>
        )}
      </AdminGate>
    </Suspense>
  );
}

function NewRoomLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      Memuat form tambah kamar…
    </p>
  );
}
