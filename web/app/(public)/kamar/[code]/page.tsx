import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getConfig } from "@/lib/server/config";
import { buildRoomMetadata } from "@/lib/server/room-metadata";
import {
  formatMonthlyPrice,
  HOUSE_LABELS,
  photoAltText,
  SIMULATED_DATA_LABEL,
  SIMULATED_STATUS_LABEL,
} from "@/lib/room-format";
import { loadPublicRoom } from "@/lib/server/room-page";

// /kamar/{code}, the minimal room page of the real-world test (task 18). The
// full detail screen belongs to the public-catalog spec.
//
// The params are request data, so everything that reads them sits inside
// Suspense with a loading view (17.5). The room is read from Firestore on
// every request, never from a cache (17.4). An unknown code, a draft, and an
// inactive room all get the same not-found page (18.5).

type Props = { params: Promise<{ code: string }> };

// Title, description, and preview image for shared links (18.1 to 18.4). It
// shares the room read with the page (18.7). An unknown, draft, or inactive
// room gets no room metadata (18.5). The base URL is read from the
// configuration at request time, after the request-bound room read.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const room = await loadPublicRoom(code);
  if (!room) notFound();
  return buildRoomMetadata(getConfig().publicBaseUrl, room);
}

export default function RoomPage({ params }: Props) {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <Suspense fallback={<RoomLoading />}>
        <RoomDetail params={params} />
      </Suspense>
    </main>
  );
}

function RoomLoading() {
  return (
    <p role="status" className="text-sm text-neutral-600">
      Memuat data kamar…
    </p>
  );
}

async function RoomDetail({ params }: Props) {
  const { code } = await params;
  const room = await loadPublicRoom(code);
  if (!room) notFound();

  const [cover] = room.photos;
  return (
    <article className="space-y-4">
      {(room.isDataSimulated || room.isStatusSimulated) && (
        <div
          role="note"
          className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          {room.isDataSimulated && <p>{SIMULATED_DATA_LABEL}</p>}
          {room.isStatusSimulated && <p>{SIMULATED_STATUS_LABEL}</p>}
        </div>
      )}

      {cover && (
        <Image
          src={`/foto/${room.code}/${cover.id}/large.webp`}
          alt={photoAltText(room.code, cover.altText)}
          width={cover.width}
          height={cover.height}
          unoptimized
          priority
          className="h-auto w-full rounded-md"
        />
      )}

      <header>
        <h1 className="text-xl font-semibold">Kamar {room.code}</h1>
        <p className="text-neutral-700">{room.roomType}</p>
      </header>

      <p className="text-lg font-semibold">{formatMonthlyPrice(room.monthlyPrice)}</p>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <dt className="text-neutral-600">Letak</dt>
        <dd>{HOUSE_LABELS[room.houseLocation]}</dd>
        <dt className="text-neutral-600">AC</dt>
        <dd>{room.hasAc ? "Ada" : "Tidak ada"}</dd>
        {room.facilities.length > 0 && (
          <>
            <dt className="text-neutral-600">Fasilitas</dt>
            <dd>{room.facilities.join(", ")}</dd>
          </>
        )}
      </dl>
    </article>
  );
}
