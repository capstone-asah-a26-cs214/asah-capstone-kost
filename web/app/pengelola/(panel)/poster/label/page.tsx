import { Suspense } from "react";
import { AdminGate } from "@/components/panel/admin-gate";
import { RoomQrLabels, type RoomLabelItem } from "@/components/promotion/room-qr-labels";
import { LoadFailed } from "@/components/rooms/load-failed";
import {
  isSimulatedPromotionRoom,
  PROMOTION_ROUTES,
  publicPromotionRoomUrl,
} from "@/lib/room-promotion";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { qrCodeDataUri } from "@/lib/server/qr-code";
import { listPublicRooms, type PublicRoom } from "@/lib/server/rooms";
import { KOST_NAME } from "@/lib/server/site";

// /pengelola/poster/label (spec room-promotion R3, R4). Session and admin
// claim are checked by AdminGate inside Suspense. Every verified active room
// gets a server-generated QR data URI pointing to <PUBLIC_BASE_URL>/kamar/<code>.

const LOADING_TEXT = "Memuat label QR kamar…";
const FAILED_TITLE = "Label QR belum bisa dimuat";

export default function PosterLabelsPage() {
  return (
    <Suspense fallback={<LabelsLoading />}>
      <AdminGate>{() => <LabelsSection />}</AdminGate>
    </Suspense>
  );
}

function LabelsLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function LabelsSection() {
  let rooms: PublicRoom[];
  try {
    rooms = await listPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title={FAILED_TITLE}
          message={error.message}
          retryHref={PROMOTION_ROUTES.labels}
        />
      );
    }
    throw error;
  }

  const publicBaseUrl = getConfig().publicBaseUrl;
  const items: RoomLabelItem[] = rooms.map((room) => {
    const url = publicPromotionRoomUrl(publicBaseUrl, room.code, "label");
    return {
      code: room.code,
      roomType: room.roomType,
      url,
      qrDataUri: qrCodeDataUri(url),
      isSimulated: isSimulatedPromotionRoom(room),
    };
  });

  return <RoomQrLabels kostName={KOST_NAME} items={items} />;
}
