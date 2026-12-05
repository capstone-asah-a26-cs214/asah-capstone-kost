import "server-only";

import type { MetadataRoute } from "next";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import type { SitemapRoom } from "./rooms";

// The contents of robots.txt and sitemap.xml (spec catalog-reach R6),
// built from values the route files read at request time. Plain functions,
// so the rules are tested without a request.

export const MANAGER_PATH_PREFIX = "/pengelola";

export function robotsRules(baseUrl: string): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: MANAGER_PATH_PREFIX },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

// `hasFaq` and `rooms` are null when their read failed (R6.4): the entry
// is left out rather than guessed.
export function sitemapEntries(
  baseUrl: string,
  hasFaq: boolean | null,
  rooms: readonly SitemapRoom[] | null,
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [{ url: `${baseUrl}/` }];
  if (hasFaq) entries.push({ url: `${baseUrl}${FAQ_PUBLIC_ROUTE}` });
  for (const room of rooms ?? []) {
    entries.push({
      url: `${baseUrl}/kamar/${encodeURIComponent(room.code)}`,
      ...(room.updatedAt ? { lastModified: room.updatedAt } : {}),
    });
  }
  // R6.3: never a manager page, whatever a caller passes in.
  return entries.filter((entry) => !new URL(entry.url).pathname.startsWith(MANAGER_PATH_PREFIX));
}
