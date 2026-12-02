import "server-only";

import { connection } from "next/server";
import { cache } from "react";
import type { PublicFaqEntry } from "@/lib/schemas/faq";
import { listPublicFaqEntries } from "./faq";

// Request-scoped loader for verified & active FAQ entries (spec kost-faq R3.1).
// Never cached across requests (no 'use cache'); React.cache deduplicates
// metadata + page body or multiple Suspense slots within the same request.
export const loadPublicFaqEntries = cache(async (): Promise<PublicFaqEntry[]> => {
  await connection();
  return listPublicFaqEntries();
});
