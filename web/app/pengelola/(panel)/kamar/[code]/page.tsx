import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentSuspense as Suspense, isHtmlDocument } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { ActivityControl } from "@/components/rooms/activity-control";
import { BackToRoomsLink } from "@/components/rooms/back-to-rooms-link";
import { EditCard } from "@/components/rooms/edit-card";
import { LoadFailed } from "@/components/rooms/load-failed";
import { PhotoManager } from "@/components/rooms/photo-manager";
import { RoomEditForm } from "@/components/rooms/room-form";
import { RoomEditStatus } from "@/components/rooms/room-edit-status";
import { roomEditPath } from "@/components/rooms/room-list";
import { RoomPriceEstimateSection } from "@/components/rooms/room-price-estimate-section";
import { SimulatedBadge } from "@/components/rooms/simulated-badge";
import { SourceNote } from "@/components/rooms/source-note";
import { VerificationControl } from "@/components/rooms/verification-control";
import { EyeIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { availableFromRange } from "@/lib/available-from";
import { PRICE_ESTIMATE_INTERNAL_LABEL, PRICE_ESTIMATE_TITLE } from "@/lib/price-estimate";
import { formatWibDateTime, PHOTOS_TITLE } from "@/lib/room-format";
import { wibDate } from "@/lib/server/day";
import { valuesFromRoom } from "@/lib/room-form";
import { AppError } from "@/lib/server/errors";
import { getAdminRoom, type AdminRoom } from "@/lib/server/rooms";
import RoomNotFound from "./not-found";

// /pengelola/kamar/{code}, the edit page of one room (room-management R3 to
// R8). The session is checked by AdminGate inside Suspense, with a loading
// view (R9.1). The room is read with getAdminRoom, the same read as the
// catalogue and the dashboard. An unknown code gets the not-found page of
// this folder (R3.2); Firestore out of reach gets a failure with a retry
// link.
//
// panel-figma-v4 R13 ([turunan PF25]; Figma 28:438, 86:744; owner K15, K16):
// the way back, the title, and "Lihat publik" for a room in the catalogue;
// then eight white cards in one HTML order, Status, Foto, Data kamar,
// Fasilitas kamar, Perkiraan harga pasar, Verifikasi, Keaktifan, Sumber data.
// Below 1024 px they stack in that order; from 1024 px the first four make
// the left column and the last four the right one, with no CSS order, so the
// Tab order is the order on the screen at every width (WCAG 2.4.3). Each card
// saves with its own action; "Simpan perubahan" is for Data kamar and
// Fasilitas kamar only. Below 1024 px the bottom tabs are not rendered here
// (R5.8).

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
    <div className="space-y-4">
      <p role="status" className="text-sm text-ink-2">
        Memuat data kamar…
      </p>
      <div aria-hidden="true" className="h-[420px] rounded-2xl border border-card-line bg-surface" />
    </div>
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
  if (!room) {
    if (await isHtmlDocument()) return <RoomNotFound />;
    notFound();
  }
  // catalog-reach R2.2: the date range from today's WIB date, computed here
  // on the server (AdminGate has already waited for the request).
  const dateRange = availableFromRange(wibDate(new Date()));
  // The public room page answers "not found" for a draft or an inactive room,
  // so "Lihat publik" is only there for a room in the catalogue.
  const inCatalogue = room.isActive && room.verificationStatus === "verified";

  return (
    <div className="space-y-4">
      <header className="space-y-2">
        <div className="flex items-center gap-3 lg:flex-col lg:items-start lg:gap-5">
          <BackToRoomsLink />
          <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-2 lg:w-full">
            <div className="min-w-0">
              <p className="text-[12px] leading-4 font-medium text-ink-3 lg:hidden">Ubah kamar</p>
              <h1 className="text-[22px] leading-7 font-bold text-ink lg:text-[30px] lg:leading-9">
                Kamar <RoomCode code={room.code} longClass="max-sm:text-[18px]" />
              </h1>
            </div>
            {inCatalogue ? (
              <Link
                href={`/kamar/${encodeURIComponent(room.code)}`}
                target="_blank"
                rel="noopener"
                prefetch={false}
                data-testid="view-public"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-primary-soft px-4 text-[14px] leading-5 font-semibold text-primary-strong hover:underline hover:underline-offset-4"
              >
                <EyeIcon className="h-5 w-5 shrink-0" />
                Lihat publik<span className="sr-only"> (membuka tab baru)</span>
              </Link>
            ) : (
              <p data-testid="not-in-catalogue" className="text-[13px] leading-[18px] font-medium text-ink-2">
                Belum tampil di katalog
              </p>
            )}
          </div>
        </div>
        <p className="text-[13px] leading-[18px] text-ink-2">
          Kode kamar tidak bisa diubah. Kamar tampil di katalog bila aktif dan terverifikasi.
        </p>
      </header>

      <SimulatedBadge dataSource={room.dataSource} statusSource={room.statusSource}>
        {room.dataSource === "simulated" && (
          <p className="mt-1">
            Kamar simulasi tidak diubah menjadi kamar sungguhan. Untuk kamar sungguhan, tambah kamar baru dengan kode
            lain, lalu nonaktifkan kamar ini.
          </p>
        )}
      </SimulatedBadge>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <EditCard section="status" title="Status kamar">
            <RoomStatusPart room={room} minDate={dateRange.min} maxDate={dateRange.max} />
          </EditCard>

          <EditCard section="photos" title={PHOTOS_TITLE}>
            <PhotoManager code={room.code} photos={room.photos} />
          </EditCard>

          {/* No key from the stored time: a refresh after any save on this
              page must not reset the form, its typed values, or its message. */}
          <RoomEditForm
            code={room.code}
            initial={valuesFromRoom(room)}
            savedTime={formatWibDateTime(room.updatedAt)}
          />
        </div>

        <div className="min-w-0 space-y-4">
          <Suspense fallback={<PriceEstimateLoading />}>
            <RoomPriceEstimateSection room={room} />
          </Suspense>

          <EditCard section="verification" title="Verifikasi">
            <VerificationControl
              code={room.code}
              verificationStatus={room.verificationStatus}
              dataSource={room.dataSource}
              statusSource={room.statusSource}
            />
          </EditCard>

          <EditCard section="activity" title="Keaktifan">
            <ActivityControl code={room.code} isActive={room.isActive} />
          </EditCard>

          <EditCard section="source" title="Sumber data">
            <SourceNote dataSource={room.dataSource} statusSource={room.statusSource} />
          </EditCard>
        </div>
      </div>
    </div>
  );
}

function RoomStatusPart({ room, minDate, maxDate }: { room: AdminRoom; minDate: string; maxDate: string }) {
  return (
    <RoomEditStatus
      code={room.code}
      status={room.status}
      statusTime={formatWibDateTime(room.statusUpdatedAt)}
      availableFrom={room.availableFrom}
      minDate={minDate}
      maxDate={maxDate}
    />
  );
}

// The price card's place while kost-ml answers, as a card with its title.
function PriceEstimateLoading() {
  return (
    <section
      data-edit-section="price"
      className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 lg:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-[16px] leading-6 font-semibold text-ink">{PRICE_ESTIMATE_TITLE}</p>
        <span className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-[12px] leading-4 font-semibold text-primary-strong">
          {PRICE_ESTIMATE_INTERNAL_LABEL}
        </span>
      </div>
      <p role="status" className="text-sm text-ink-2">
        Menghitung perkiraan harga pasar…
      </p>
    </section>
  );
}
