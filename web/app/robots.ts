import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getConfig } from "@/lib/server/config";
import { robotsRules } from "@/lib/server/seo";

// robots.txt (18.9): crawlers stay out of the manager pages. Since
// catalog-reach R6.5 it also names the sitemap under PUBLIC_BASE_URL, read
// at request time, so one build serves any base URL.
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  return robotsRules(getConfig().publicBaseUrl);
}
