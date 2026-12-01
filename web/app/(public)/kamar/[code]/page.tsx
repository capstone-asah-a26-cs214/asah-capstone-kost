import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoomDetailPage } from "@/components/catalog/room-detail-view";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { buildRoomMetadata, roomPageUrl } from "@/lib/server/room-metadata";
import { loadPublicRoom } from "@/lib/server/room-page";
import type { PublicRoom } from "@/lib/server/rooms";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";

// /kamar/{code}, the room page of the public catalogue (public-catalog R2;
// project-foundation 18). It replaces the minimal page of the real-world test.
//
// The params are request data, so everything that reads them sits inside
// Suspense with a loading view (R2.10; project-foundation 17.5). The room is
// read from Firestore on every request, never from a cache (17.4), once for
// the metadata and the page together (18.7). An unknown code, a draft, and an
// inactive room all get the same not-found page (R2.8; 18.5). Firestore out
// of reach gives a failure view with a reload link, never the not-found page
// (R2.9).

type Props = { params: Promise<{ code: string }> };

const ROOM_FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";

const isUnavailable = (error: unknown) => error instanceof AppError && error.code === "SERVICE_UNAVAILABLE";

// Title, description, and preview image for shared links (18.1 to 18.4),
// unchanged (R2.11). An unknown, draft, or inactive room gets no room
// metadata (18.5). [turunan C5] With Firestore out of reach, the site title
// with noindex, so the page does not fall to error.tsx and no preview keeps
// the failed page.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  let room: PublicRoom | null;
  try {
    room = await loadPublicRoom(code);
  } catch (error) {
    if (isUnavailable(error)) return { title: KOST_NAME, robots: { index: false } };
    throw error;
  }
  if (!room) notFound();
  return buildRoomMetadata(getConfig().publicBaseUrl, room);
}

export default function RoomPage({ params }: Props) {
  return (
    <main className="mx-auto max-w-[480px] px-5 pt-4 pb-10 md:max-w-[768px] md:px-6 lg:max-w-[1200px] lg:px-8 lg:pt-6">
      <Suspense fallback={<RoomLoading />}>
        <RoomDetail params={params} />
      </Suspense>
    </main>
  );
}

function RoomLoading() {
  return (
    <p role="status" className="py-4 text-sm text-ink-2">
      Memuat data kamar…
    </p>
  );
}

async function RoomDetail({ params }: Props) {
  const { code } = await params;
  let room: PublicRoom | null;
  try {
    room = await loadPublicRoom(code);
  } catch (error) {
    if (isUnavailable(error)) return <RoomFailed code={code} />;
    throw error;
  }
  if (!room) notFound();
  // The share link, QR Code, and room WhatsApp link all use PUBLIC_BASE_URL
  // read at request time, the same base as the canonical metadata URL (R3.2,
  // R4.1, R4.6; 18.8; C24). [turunan BI9] The visitor share link and QR Code
  // carry ?dari=tautan (never forwarding any incoming ?dari=), while canonical
  // metadata (og:url) and the WhatsApp message stay clean without ?dari=.
  const { publicBaseUrl, mlBaseUrl } = getConfig();
  return (
    <RoomDetailPage
      room={room}
      site={getSiteInfo()}
      shareUrl={appendTrafficSource(roomPageUrl(publicBaseUrl, room.code), "tautan")}
      publicBaseUrl={publicBaseUrl}
      chatbotEnabled={mlBaseUrl !== null}
    />
  );
}

function RoomFailed({ code }: { code: string }) {
  return (
    <section role="alert" data-testid="room-failed" className="mt-4 space-y-3 rounded-2xl bg-error-bg p-4 text-error-ink">
      <p className="text-sm font-semibold">{ROOM_FAILED_TEXT}</p>
      <div className="flex flex-wrap gap-3">
        {/* A plain link, so the retry is a full new request. */}
        <a
          href={`/kamar/${encodeURIComponent(code)}`}
          className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
        >
          Muat ulang
        </a>
        <Link href="/" className="inline-flex min-h-11 items-center text-base font-semibold text-error-ink underline">
          Kembali ke katalog
        </Link>
      </div>
    </section>
  );
}
