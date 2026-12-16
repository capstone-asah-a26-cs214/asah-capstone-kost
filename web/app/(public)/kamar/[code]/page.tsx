import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { DocumentSuspense as Suspense, isHtmlDocument } from "@/components/ui/document-suspense";
import { RoomStateChat } from "@/components/catalog/catalog-chat";
import { CatalogFooter } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { JsonLd } from "@/components/catalog/json-ld";
import { LoadingLine, PageStateCard } from "@/components/catalog/page-state-card";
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
import RoomNotFound from "./not-found";

// /kamar/{code}, the room page of the public catalogue (public-catalog R2;
// project-foundation 18; responsive-public R3). Read from Firestore on every
// request via request-scoped loadPublicRoom inside Suspense with a loading
// view. Metadata and canonical URL stay unchanged.

type Props = { params: Promise<{ code: string }> };

// The old one-line failure text, split into title and body (design.md 9.3 (b)).
const ROOM_FAILED_TITLE = "Data kamar belum bisa dimuat.";
const ROOM_FAILED_BODY = "Muat ulang halaman ini sebentar lagi.";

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

export default async function RoomPage({ params }: Props) {
  // A missing room also needs a readable way back when a browser cannot
  // run Next's recovery script. Metadata still handles notFound and noindex.
  if (await isHtmlDocument()) {
    const { code } = await params;
    let missing = false;
    try {
      missing = (await loadPublicRoom(code)) === null;
    } catch (error) {
      if (!isUnavailable(error)) throw error;
    }
    if (missing) return <RoomNotFound />;
  }
  return (
    <>
      {/* Below 1024 px the gallery comes first, without the header (Task 11);
          when the room fails to load there is no gallery, so the header shows
          at every width (Figma 67:306; design.md 9.3 (d)), by CSS alone. */}
      <CatalogHeader context="room" className="hidden lg:block [body:has([data-testid=room-failed])_&]:block" />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none max-w-[480px] px-5 pt-3 pb-0 md:max-w-[768px] md:px-6 lg:max-w-[1184px] lg:px-8 lg:pt-6 lg:pb-24">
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

// public-figma-v4 Task 17 (design.md 9.3 (f)): the still v4 loading line.
function RoomLoading() {
  return <LoadingLine className="py-4">Memuat data kamar…</LoadingLine>;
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

// public-figma-v4 Task 17 (Figma 67:306; design.md 9.3 (a)–(d)) replaced the
// error-coloured box of public-redesign R7.6: the v4 state card, with a plain
// "Muat ulang" link to this same URL and the way back to the catalogue.
function RoomFailed({ code }: { code: string }) {
  return (
    <>
      <PageStateCard
        testId="room-failed"
        alert
        headingLevel={1}
        title={ROOM_FAILED_TITLE}
        body={ROOM_FAILED_BODY}
        retryHref={`/kamar/${encodeURIComponent(code)}`}
        back={{ href: "/", label: BACK_TO_CATALOG_LABEL }}
        className="mt-4 lg:mt-0 lg:max-w-[560px]"
      />
      <RoomStateChat />
    </>
  );
}
