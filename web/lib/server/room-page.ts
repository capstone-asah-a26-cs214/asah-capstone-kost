import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import { getPublicRoom } from "./rooms";

// The room read for /kamar/{code}: one Firestore read per request (18.7).
// generateMetadata and the page both call this; React's cache() hands the
// second caller the result of the first within the same request. Nothing is
// kept across requests (17.4): this is not 'use cache'.
//
// connection() makes the read wait for a real request. Without it, Next.js
// may run the read while prerendering a URL, where the Firestore client's
// random request IDs are rejected (blocking-prerender-random), and the room
// would not be read per request.
export const loadPublicRoom = cache(async (code: string) => {
  await connection();
  return getPublicRoom(code);
});
