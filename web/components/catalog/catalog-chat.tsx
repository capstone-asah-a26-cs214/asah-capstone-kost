import { connection } from "next/server";
import { isHtmlDocument } from "@/components/ui/document-suspense";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo } from "@/lib/server/site";
import { ChatWidget } from "./chat-widget";
import { OpenChatButton } from "./open-chat-button";
import { publicButtonClass } from "./public-button";

// Server scheduling only, independent of motion. Give the catalogue a
// short head start to flush its readable HTML before optional chat. The
// footer queues clicks until the listener is ready. No client-side wait.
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

// A missing or unavailable room has neither a room card nor a bottom bar.
// Offer general help without suggesting that the room is in the catalogue.
export async function RoomStateChat() {
  await connection();
  if (getConfig().mlBaseUrl === null) return null;
  const site = getSiteInfo();
  return (
    <>
      <OpenChatButton
        label={CHAT_WIDGET_TITLE}
        showIcon
        className={`mt-4 ${publicButtonClass({ variant: "outline", size: "md" })}`}
      />
      <ChatWidget whatsappNumber={site.whatsappNumber} kostName={site.name} hideLauncher />
    </>
  );
}
