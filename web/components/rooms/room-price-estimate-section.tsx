import { isSimulatedRoom } from "@/lib/room-format";
import { AppError } from "@/lib/server/errors";
import { getKostProfile } from "@/lib/server/kost-profile";
import { estimateRoomMarketPrice, type RoomPriceEstimateResult } from "@/lib/server/price-prediction";
import type { AdminRoom } from "@/lib/server/rooms";
import { PriceEstimateCard } from "./price-estimate-card";
import { RoomPriceContext } from "./room-price-context";

// Async Server Component mounted inside its own <Suspense> boundary on
// /pengelola/kamar/[code]. Full documents include the estimate or its
// fallback for readers without scripts. Streaming clients can load it later.
export async function RoomPriceEstimateSection({ room }: { room: AdminRoom }) {
  let result: RoomPriceEstimateResult;
  try {
    const profile = await getKostProfile();
    result = await estimateRoomMarketPrice(room, profile);
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      result = { status: "unavailable" };
    } else {
      throw error;
    }
  }

  return (
    <PriceEstimateCard
      code={room.code}
      monthlyPrice={room.monthlyPrice}
      isSimulated={isSimulatedRoom(room)}
      initial={result}
    >
      <RoomPriceContext
        room={room}
        district={result.status === "ready" ? result.prediction.resolvedSubdistrict : null}
      />
    </PriceEstimateCard>
  );
}
