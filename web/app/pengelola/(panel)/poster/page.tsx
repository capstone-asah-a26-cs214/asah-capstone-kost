import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { PosterView } from "@/components/promotion/poster-view";
import { LoadFailed } from "@/components/rooms/load-failed";
import {
  derivePosterHighlights,
  PROMOTION_ROUTES,
  publicAvailableCatalogUrl,
} from "@/lib/room-promotion";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { qrCodeDataUri } from "@/lib/server/qr-code";
import { listPublicRooms, type PublicRoom } from "@/lib/server/rooms";
import { getSiteInfo } from "@/lib/server/site";

// /pengelola/poster (spec room-promotion R2, R4). Session and admin claim are
// checked by AdminGate inside Suspense. Data comes from listPublicRooms(),
// PUBLIC_BASE_URL, and KOST_ADDRESS at request time without caching.

const LOADING_TEXT = "Memuat poster cetak…";
const FAILED_TITLE = "Poster belum bisa dimuat";

export default function PosterPage() {
  return (
    <Suspense fallback={<PosterLoading />}>
      <AdminGate>{() => <PosterSection />}</AdminGate>
    </Suspense>
  );
}

function PosterLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function PosterSection() {
  let rooms: PublicRoom[];
  try {
    rooms = await listPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title={FAILED_TITLE}
          message={error.message}
          retryHref={PROMOTION_ROUTES.poster}
        />
      );
    }
    throw error;
  }

  const site = getSiteInfo();
  const availableUrl = publicAvailableCatalogUrl(getConfig().publicBaseUrl, "poster");
  const qrDataUri = qrCodeDataUri(availableUrl);
  const highlights = derivePosterHighlights(rooms);

  return (
    <PosterView
      kostName={site.name}
      address={site.address}
      availableUrl={availableUrl}
      qrDataUri={qrDataUri}
      highlights={highlights}
    />
  );
}
