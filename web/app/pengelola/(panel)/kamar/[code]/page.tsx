import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminGate } from "@/components/panel/admin-gate";
import { ActivityControl } from "@/components/rooms/activity-control";
import { LoadFailed } from "@/components/rooms/load-failed";
import { PhotoManager } from "@/components/rooms/photo-manager";
import { RoomEditForm } from "@/components/rooms/room-form";
import { roomEditPath, ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { RoomPriceEstimateSection } from "@/components/rooms/room-price-estimate-section";
import { SimulatedBadge } from "@/components/rooms/simulated-badge";
import { SourceNote } from "@/components/rooms/source-note";
import { StatusControl } from "@/components/rooms/status-control";
import { VerificationControl } from "@/components/rooms/verification-control";
import { availableFromRange } from "@/lib/available-from";
import { formatWibDateTime } from "@/lib/room-format";
import { wibDate } from "@/lib/server/day";
import { valuesFromRoom } from "@/lib/room-form";
import { AppError } from "@/lib/server/errors";
import { getAdminRoom, type AdminRoom } from "@/lib/server/rooms";

// /pengelola/kamar/{code}, the edit page of one room (room-management R3 to
// R8), with the Status section first (R3.8). The session is checked by AdminGate inside Suspense, with a loading
// view (R9.1). The room is read with getAdminRoom, the same read as the
// catalogue and the dashboard. An unknown code gets the not-found page of
// this folder (R3.2); Firestore out of reach gets a failure with a retry
// link.

type Props = { params: Promise<{ code: string }> };

export default function RoomEditPage({ params }: Props) {
  return (
    <Suspense fallback={<RoomEditLoading />}>
      <AdminGate>{() => <RoomEditSection params={params} />}</AdminGate>
    </Suspense>
  );
}

function RoomEditLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      Memuat data kamar…
    </p>
  );
}

async function RoomEditSection({ params }: Props) {
  const { code } = await params;
  let room: AdminRoom | null;
  try {
    room = await getAdminRoom(code);
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title="Data kamar belum bisa dimuat"
          message={error.message}
          retryHref={roomEditPath(encodeURIComponent(code))}
        />
      );
    }
    throw error;
  }
  if (!room) notFound();
  // catalog-reach R2.2: the date range from today's WIB date, computed here
  // on the server (AdminGate has already waited for the request).
  const dateRange = availableFromRange(wibDate(new Date()));

  return (
    <div className="space-y-6">
      <Link href={ROOMS_PAGE_PATH} className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong">
        Kembali ke daftar kamar
      </Link>

      <SimulatedBadge dataSource={room.dataSource} statusSource={room.statusSource}>
        {room.dataSource === "simulated" && (
          <p className="mt-1">
            Kamar simulasi tidak diubah menjadi kamar sungguhan. Untuk kamar sungguhan, tambah kamar baru dengan kode
            lain, lalu nonaktifkan kamar ini.
          </p>
        )}
      </SimulatedBadge>

      <header className="space-y-2">
        <h1 className="text-[26px] leading-tight font-extrabold break-words">Kamar {room.code}</h1>
        <p className="text-sm">
          Kode kamar: <span data-testid="room-code">{room.code}</span>. Kode tidak bisa diubah.
        </p>
        <SourceNote dataSource={room.dataSource} statusSource={room.statusSource} />
      </header>

      {/* Status first, the part the manager changes most (R3.8). */}
      <section aria-labelledby="room-status-heading" className="space-y-3">
        <h2 id="room-status-heading" className="text-lg font-bold">
          Status
        </h2>
        <StatusControl
          code={room.code}
          status={room.status}
          statusTime={formatWibDateTime(room.statusUpdatedAt)}
          availableFrom={room.availableFrom}
          minDate={dateRange.min}
          maxDate={dateRange.max}
        />
      </section>

      <section aria-labelledby="room-data-heading" className="space-y-3">
        <h2 id="room-data-heading" className="text-lg font-bold">
          Data kamar
        </h2>
        {/* No key from the stored time: a refresh after saving must not
            reset the form and its success message. */}
        <RoomEditForm code={room.code} initial={valuesFromRoom(room)} />
      </section>

      <Suspense
        fallback={
          <p role="status" className="text-sm text-ink-2">
            Menghitung perkiraan harga pasar…
          </p>
        }
      >
        <RoomPriceEstimateSection room={room} />
      </Suspense>

      <section aria-labelledby="room-verification-heading" className="space-y-3">
        <h2 id="room-verification-heading" className="text-lg font-bold">
          Verifikasi
        </h2>
        <VerificationControl
          code={room.code}
          verificationStatus={room.verificationStatus}
          dataSource={room.dataSource}
          statusSource={room.statusSource}
        />
      </section>

      <section aria-labelledby="room-activity-heading" className="space-y-3">
        <h2 id="room-activity-heading" className="text-lg font-bold">
          Keaktifan
        </h2>
        <ActivityControl code={room.code} isActive={room.isActive} />
      </section>

      <section aria-labelledby="room-photos-heading" className="space-y-3">
        <h2 id="room-photos-heading" className="text-lg font-bold">
          Foto
        </h2>
        <PhotoManager code={room.code} photos={room.photos} />
      </section>
    </div>
  );
}
