import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { PublicFaqLink } from "@/components/catalog/public-faq-link";
import { RoomDetailPage } from "@/components/catalog/room-detail-view";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { buildRoomMetadata, roomPageUrl } from "@/lib/server/room-metadata";
import { loadPublicRoom } from "@/lib/server/room-page";
import type { PublicRoom } from "@/lib/server/rooms";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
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
      <main className="mx-auto max-w-[480px] px-5 pt-3 pb-0 md:max-w-[768px] md:px-6 md:pt-5 lg:max-w-[1200px] lg:px-8 lg:pt-6 lg:pb-24">
        <Suspense fallback={<RoomLoading />}>
          <RoomDetail params={params} />
        </Suspense>
      </main>
    </>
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
    <RoomDetailPage
      room={room}
      site={getSiteInfo()}
      shareUrl={appendTrafficSource(roomPageUrl(publicBaseUrl, room.code), "tautan")}
      publicBaseUrl={publicBaseUrl}
      chatbotEnabled={mlBaseUrl !== null}
      faqLinkSlot={
        <Suspense fallback={null}>
          <PublicFaqLink variant="room" />
        </Suspense>
      }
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
          className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink transition-colors hover:border-ink"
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
