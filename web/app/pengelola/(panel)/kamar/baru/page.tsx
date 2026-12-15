import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { BackToRoomsLink } from "@/components/rooms/back-to-rooms-link";
import { RoomForm } from "@/components/rooms/room-form";

// /pengelola/kamar/baru, the add-room form (room-management R2). The session
// is checked by AdminGate inside Suspense, with a loading view (R9.1). The
// form reads nothing from Firestore; it only writes through createRoomAction.
//
// panel-figma-v4 R12.1 ([turunan PF24]; Figma 82:496, 86:1160): the way back,
// the title, and the form's cards with their sticky save bar. Below 1024 px
// the bottom tabs are not rendered here (R5.8).

const NEW_ROOM_NOTE =
  "Kamar baru tersimpan sebagai draf dengan status belum terkonfirmasi, dan belum tampil di katalog.";

export default function NewRoomPage() {
  return (
    <Suspense fallback={<NewRoomLoading />}>
      <AdminGate>
        {() => (
          <section className="space-y-4">
            <header className="space-y-2">
              <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-5">
                <BackToRoomsLink />
                <div>
                  <p className="text-[12px] leading-4 font-medium text-ink-3 lg:hidden">Kamar baru</p>
                  <h1 className="text-[22px] leading-7 font-bold text-ink lg:text-[30px] lg:leading-9">Tambah kamar</h1>
                </div>
              </div>
              <p className="text-[13px] leading-[18px] text-ink-2">{NEW_ROOM_NOTE}</p>
            </header>
            <RoomForm />
          </section>
        )}
      </AdminGate>
    </Suspense>
  );
}

function NewRoomLoading() {
  return (
    <div className="space-y-4">
      <p role="status" className="text-sm text-ink-2">
        Memuat form tambah kamar…
      </p>
      <div aria-hidden="true" className="h-[420px] rounded-2xl border border-card-line bg-surface" />
    </div>
  );
}
