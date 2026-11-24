import { connection } from "next/server";
import { getSiteInfo } from "@/lib/server/site";
import { SiteLocation } from "./site-location";

// The location and contact part of the catalogue, outside the Suspense
// boundary of the rooms, so it stays when the room list is empty or fails
// (public-catalog R1.7). The configuration is read when the request arrives,
// so one build follows the values it is started with (project-foundation
// 2.7).

export async function CatalogContact() {
  await connection();
  const site = getSiteInfo();
  return (
    <div className="space-y-6">
      <SiteLocation site={site} />
    </div>
  );
}
