import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getConfig } from "@/lib/server/config";
import { listPublicFaqEntries } from "@/lib/server/faq";
import { listSitemapRooms, type SitemapRoom } from "@/lib/server/rooms";
import { sitemapEntries } from "@/lib/server/seo";

// sitemap.xml (spec catalog-reach R6; design 8): the catalogue, the fees and
// rules page when it has entries, and the page of every public room whose
// data is not simulated, all under PUBLIC_BASE_URL read at request time
// (R6.2). Manager pages, drafts, inactive rooms, and simulated rooms never
// appear (R6.3). A failed read leaves out what it would have added and is
// logged without values, so the sitemap still answers 200 (R6.4).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base = getConfig().publicBaseUrl;

  let hasFaq: boolean | null = null;
  try {
    hasFaq = (await listPublicFaqEntries()).length > 0;
  } catch {
    console.error("sitemap_partial source=faq");
  }

  let rooms: SitemapRoom[] | null = null;
  try {
    rooms = await listSitemapRooms();
  } catch {
    console.error("sitemap_partial source=rooms");
  }

  return sitemapEntries(base, hasFaq, rooms);
}
