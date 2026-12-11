import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogFooter } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { JsonLd } from "@/components/catalog/json-ld";
import { RoomDetailPage } from "@/components/catalog/room-detail-view";
import { RoomKnowSection } from "@/components/catalog/room-know";
import { SimilarRoomsSection } from "@/components/catalog/similar-rooms";
import { BACK_TO_CATALOG_LABEL } from "@/lib/not-found-text";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { roomJsonLd } from "@/lib/server/json-ld";
import { buildRoomMetadata, roomPageUrl } from "@/lib/server/room-metadata";
import { loadPublicRoom } from "@/lib/server/room-page";
import type { PublicRoom } from "@/lib/server/rooms";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";
import { appendTrafficSource } from "@/lib/traffic-source";

// /kamar/{code}, the room page of the public catalogue (public-catalog R2;
// project-foundation 18; responsive-public R3). Read from Firestore on every
// request via request-scoped loadPublicRoom inside Suspense with a loading
// view. Metadata and canonical URL stay unchanged.

type Props = { params: Promise<{ code: string }> };

const ROOM_FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";

const isUnavailable = (error: unknown) => error instanceof AppError && error.code === "SERVICE_UNAVAILABLE";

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
    <>
      <CatalogHeader context="room" className="hidden lg:block" />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none max-w-[480px] px-5 pt-3 pb-0 md:max-w-[768px] md:px-6 md:pt-5 lg:max-w-[1200px] lg:px-8 lg:pt-6 lg:pb-24">
        <Suspense fallback={<RoomLoading />}>
          <RoomDetail params={params} />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <RoomFooter />
      </Suspense>
    </>
  );
}

// public-figma-v4 Task 14 (Figma 65:324; design.md 9.1 (h)): the navy footer
// of the public pages, with the "Jelajahi" anchors leading to /. The room
// page has no floating launcher and no fixed bar, so no extra bottom room.
async function RoomFooter() {
  await connection();
  return (
    <CatalogFooter
      site={getSiteInfo()}
      chatbotEnabled={getConfig().mlBaseUrl !== null}
      anchorBase="/"
      floatingSpace={false}
    />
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
  const { publicBaseUrl, mlBaseUrl } = getConfig();
  return (
    <>
      {/* catalog-reach R7.2: structured data of this room. */}
      <JsonLd data={roomJsonLd(room, publicBaseUrl)} testId="room-json-ld" />
      <RoomDetailPage
        room={room}
        site={getSiteInfo()}
        shareUrl={appendTrafficSource(roomPageUrl(publicBaseUrl, room.code), "tautan")}
        publicBaseUrl={publicBaseUrl}
        chatbotEnabled={mlBaseUrl !== null}
        knowSlot={
          // public-figma-v4 R10, R14.2: "Yang perlu diketahui" from the
          // profile and verified FAQ entries, read in its own boundary, so
          // the room, its metadata, and its JSON-LD never wait for it.
          <Suspense fallback={null}>
            <RoomKnowSection />
          </Suspense>
        }
        similarRoomsSlot={
          // catalog-reach R4: only for an occupied or unconfirmed room; the
          // list read happens inside, so an available room reads once.
          <Suspense fallback={null}>
            <SimilarRoomsSection room={room} />
          </Suspense>
        }
      />
    </>
  );
}

// public-redesign R7.6: the failure view in the public style. The message
// keeps the error colours; the retry is an outlined white button and the way
// back an ink underlined link, like every public link (R2.3).
function RoomFailed({ code }: { code: string }) {
  return (
    <section role="alert" data-testid="room-failed" className="mt-4 space-y-3 rounded-xl bg-error-bg p-4 text-error-ink">
      <p className="text-[15px] font-bold">{ROOM_FAILED_TEXT}</p>
      <div className="flex flex-wrap items-center gap-3">
        {/* A plain link, so the retry is a full new request. */}
        <a
          href={`/kamar/${encodeURIComponent(code)}`}
          className="inline-flex min-h-11 items-center rounded-md border-2 border-control-line bg-surface px-4 text-base font-bold text-ink transition-colors hover:border-ink"
        >
          Muat ulang
        </a>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-base font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
        >
          {BACK_TO_CATALOG_LABEL}
        </Link>
      </div>
    </section>
  );
}
