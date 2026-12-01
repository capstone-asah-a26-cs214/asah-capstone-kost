import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { listPublicRooms, type PublicRoom } from "./rooms";

// Request-scoped deduplication for public catalogue rooms (responsive-public
// RP10): both CatalogHeroChips and CatalogRooms read from Firestore through
// this cached loader so each request hits Firestore at most once and never
// caches across requests (project-foundation 17.4).
export const loadPublicRooms = cache(async (): Promise<PublicRoom[]> => {
  await connection();
  return listPublicRooms();
});
