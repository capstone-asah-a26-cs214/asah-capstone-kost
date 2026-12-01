import { connection } from "next/server";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";

// Server wrapper for the floating public chat widget (spec 11 R4.1,
// responsive-public R4). Reads ML_BASE_URL on every request (never importing
// ml-client.ts). Renders nothing at all when ML_BASE_URL is empty, so there is
// never a non-functional chat button on the public site.

export async function CatalogChat({
  hasStickyWhatsappBar = false,
}: {
  hasStickyWhatsappBar?: boolean;
} = {}) {
  await connection();
  if (getConfig().mlBaseUrl === null) return null;
  const site = getSiteInfo();
  return (
    <ChatWidget
      whatsappNumber={site.whatsappNumber}
      kostName={site.name}
      hasStickyWhatsappBar={hasStickyWhatsappBar}
    />
  );
}
