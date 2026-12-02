import "server-only";

import {
  buildPricePredictionInput,
  classifyPricePosition,
  type RoomPriceEstimateResult,
  type SimulatedPriceResult,
  type SimulationToggleState,
} from "@/lib/price-estimate";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";
import { getConfig } from "./config";
import { AppError } from "./errors";
import { getKostProfile } from "./kost-profile";
import { predictKostMlPrice } from "./ml-client";
import { type AdminRoom, getAdminRoom, roomNotFoundMessage } from "./rooms";

// Server-side orchestration for the manager-only market price estimate
// (price-prediction Tahap 2). Reads server coordinates (KOST_MAP_LAT/LNG)
// at request time, never writes them to Firestore or logs, and never writes
// to Firestore during estimation or what-if simulation.

export type { RoomPriceEstimateResult, SimulatedPriceResult };

export async function estimateRoomMarketPrice(
  room: AdminRoom,
  profile: StoredKostProfile | null,
): Promise<RoomPriceEstimateResult> {
  const config = getConfig();
  const built = buildPricePredictionInput(room, profile, {
    kostMapLat: config.kostMapLat,
    kostMapLng: config.kostMapLng,
  });
  if (!built.ok) {
    return { status: "incomplete", missing: built.missing };
  }
  const prediction = await predictKostMlPrice(built.payload);
  if (!prediction) {
    return { status: "unavailable" };
  }
  return {
    status: "ready",
    prediction,
    position: classifyPricePosition(room.monthlyPrice, prediction.lowerBound, prediction.upperBound),
    initialToggles: built.toggles,
  };
}

// Runs a read-only what-if simulation for one room. Reads the room and
// kostProfile from Firestore and calls kost-ml POST /predict-price; writes
// nothing to Firestore.
export async function simulateRoomMarketPrice(
  code: string,
  overrides: SimulationToggleState,
): Promise<SimulatedPriceResult> {
  const [room, profile] = await Promise.all([getAdminRoom(code), getKostProfile()]);
  if (!room) {
    throw new AppError("NOT_FOUND", roomNotFoundMessage(code));
  }
  const config = getConfig();
  const built = buildPricePredictionInput(
    room,
    profile,
    { kostMapLat: config.kostMapLat, kostMapLng: config.kostMapLng },
    overrides,
  );
  if (!built.ok) {
    return { status: "incomplete", missing: built.missing };
  }
  const prediction = await predictKostMlPrice(built.payload);
  if (!prediction) {
    return { status: "unavailable" };
  }
  return {
    status: "ready",
    prediction,
    position: classifyPricePosition(room.monthlyPrice, prediction.lowerBound, prediction.upperBound),
  };
}
