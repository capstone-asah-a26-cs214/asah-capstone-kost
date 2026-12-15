import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { PromotionPrioritySection } from "@/components/promotion/promotion-priority";
import { PromotionPriorityLoading } from "@/components/promotion/promotion-priority-view";
import { ShareAvailableRooms } from "@/components/promotion/share-available-rooms";
import { LoadFailed } from "@/components/rooms/load-failed";
import {
  buildAvailableRoomsShareText,
  filterAvailablePromotionRooms,
  isSimulatedPromotionRoom,
  PROMOTION_ROUTES,
} from "@/lib/room-promotion";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { listPublicRooms, type PublicRoom } from "@/lib/server/rooms";
import { KOST_NAME } from "@/lib/server/site";

// /pengelola/bagikan (spec room-promotion R1, R4). Session and admin claim are
// checked by AdminGate inside Suspense. Rooms come from listPublicRooms() on
// every request without caching, and links come from PUBLIC_BASE_URL.

const LOADING_TEXT = "Memuat daftar kamar tersedia…";
const FAILED_TITLE = "Daftar kamar belum bisa dimuat";

export default function ShareRoomsPage() {
  return (
    <Suspense fallback={<ShareLoading />}>
      <AdminGate>{() => <ShareSection />}</AdminGate>
    </Suspense>
  );
}

function ShareLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function ShareSection() {
  const now = new Date();
  let rooms: PublicRoom[];
  try {
    rooms = await listPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title={FAILED_TITLE}
          message={error.message}
          retryHref={PROMOTION_ROUTES.share}
        />
      );
    }
    throw error;
  }

  const available = filterAvailablePromotionRooms(rooms);
  const publicBaseUrl = getConfig().publicBaseUrl;
  const shareText = buildAvailableRoomsShareText(rooms, KOST_NAME, publicBaseUrl, now);
  const hasSimulated = available.some(isSimulatedPromotionRoom);

  return (
    <ShareAvailableRooms
      shareText={shareText}
      availableCount={available.length}
      hasSimulated={hasSimulated}
      priority={
        <Suspense fallback={<PromotionPriorityLoading />}>
          <PromotionPrioritySection rooms={available} now={now} />
        </Suspense>
      }
      shareTitle={`Kamar tersedia di ${KOST_NAME}`}
    />
  );
}
