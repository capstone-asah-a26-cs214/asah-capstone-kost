import { connection } from "next/server";
import { isHtmlDocument } from "@/components/ui/document-suspense";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";

// Server scheduling only, independent of motion. Give the catalogue a
// short head start to flush its readable HTML before optional chat. The
// header queues clicks until the listener is ready. No client-side wait.
const CATALOG_FLUSH_BUDGET_MS = 32;

// Server wrapper for the floating public chat widget (spec 11 R4.1,
// responsive-public R4). Reads ML_BASE_URL on every request (never importing
// ml-client.ts). Renders nothing at all when ML_BASE_URL is empty, so there is
// never a non-functional chat button on the public site.

export async function CatalogChat({
  hasStickyBar = false,
}: {
  hasStickyBar?: boolean;
} = {}) {
  await connection();
  if (getConfig().mlBaseUrl === null) return null;
  if (hasStickyBar && (await isHtmlDocument())) {
    await new Promise<void>((resolve) => setTimeout(resolve, CATALOG_FLUSH_BUDGET_MS));
  }
  const site = getSiteInfo();
  return (
    <ChatWidget
      whatsappNumber={site.whatsappNumber}
      kostName={site.name}
      hasStickyBar={hasStickyBar}
    />
  );
}
