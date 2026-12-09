import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { AppError } from "./errors";
import { loadPublicFaqEntries } from "./faq-page";
import { listPublicRooms, type PublicRoom } from "./rooms";

// Request-scoped deduplication for public catalogue rooms (responsive-public
// RP10): both the catalogue opening and CatalogRooms read from Firestore
// through this cached loader so each request hits Firestore at most once and
// never caches across requests (project-foundation 17.4).
export const loadPublicRooms = cache(async (): Promise<PublicRoom[]> => {
  await connection();
  return listPublicRooms();
});

// The rooms for the catalogue opening (public-refresh R1.2, R1.7, R1.12):
// null when Firestore is out of reach, so the opening shows no room facts and
// the "Lihat semua kamar" button. Any other error still reaches the error page,
// as it does for the list.
export async function readCatalogRooms(): Promise<PublicRoom[] | null> {
  try {
    return await loadPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return null;
    throw error;
  }
}

// Whether the opening shows the FAQ link of kost-faq R3.4: only when there is
// at least one verified, active entry. A failed read hides the link, as
// PublicFaqLink does.
export async function readCatalogFaqLinkShown(): Promise<boolean> {
  try {
    return (await loadPublicFaqEntries()).length > 0;
  } catch {
    return false;
  }
}
