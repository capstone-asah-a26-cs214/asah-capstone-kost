import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HomeIcon, MessageIcon } from "@/components/ui/icons";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo, KOST_CITY, KOST_NAME } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { OpenChatButton } from "./open-chat-button";

// Shared public header (spec responsive-public R1.1, RP12):
// - Tablet & Desktop (>= 768 px): brand on left; optional "Tanya chatbot"
//   button (when ML_BASE_URL is set & JS active) + "Chat pengelola" button
//   (general wa.me message, or #tanya-pengelola when WHATSAPP_NUMBER is
//   empty) on right. No anchor navigation links.
// - Mobile (< 768 px): sticky header with one "Chat" button.
// public-refresh R2.2, R2.3: the logo box is ink and the header buttons are
// outlined, because the header shows on every screen and the one accent
// button of a screen belongs to its content (hero button, room WhatsApp
// button, "Tanya pengelola" in the ask block).
// public-redesign Task 4 (design.md 6.1): white header with a 4 px navy
// (`sign`) bottom rule and the logo box in `sign`, like the sign board below.

export const ASK_MANAGER_ANCHOR = "tanya-pengelola";
export const ROOMS_ANCHOR = "kamar";
export const LOCATION_ANCHOR = "lokasi";

type Props = {
  context?: "catalog" | "room";
  className?: string;
};

export function CatalogHeader({ context = "catalog", className }: Props) {
  const askHref = context === "room" ? `/#${ASK_MANAGER_ANCHOR}` : `#${ASK_MANAGER_ANCHOR}`;

  return (
    <header
      className={`sticky top-0 z-20 border-b-4 border-sign bg-surface md:static${className ? ` ${className}` : ""}`}
    >
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-5 py-3 md:max-w-[960px] md:px-6 lg:max-w-[1200px] lg:px-8">
        {/* public-redesign R13.7: the kost name underlines on hover. */}
        <Link href="/" className="group flex min-h-11 min-w-0 items-center gap-3 rounded-xl">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sign text-surface">
            <HomeIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span
              data-testid="header-brand-name"
              className="block text-lg leading-tight font-bold text-ink underline-offset-4 group-hover:underline"
            >
              {KOST_NAME}
            </span>
            <span className="block text-sm text-ink-3">{KOST_CITY}</span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <Suspense fallback={null}>
            <CatalogHeaderActions askHref={askHref} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function CatalogHeaderActions({ askHref }: { askHref: string }) {
  await connection();
  const { mlBaseUrl } = getConfig();
  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  const chatbotEnabled = mlBaseUrl !== null;

  return (
    <>
      {chatbotEnabled && (
        <OpenChatButton
          label={CHAT_WIDGET_TITLE}
          testId="header-chatbot-button"
          className="hidden min-h-11 items-center justify-center rounded-md border-2 border-control-line bg-surface px-3.5 text-[15px] font-bold text-ink transition-colors hover:border-ink md:inline-flex"
        />
      )}
      {waUrl ? (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="header-whatsapp-link"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border-2 border-control-line bg-surface px-3.5 text-[15px] font-bold text-ink transition-colors hover:border-ink"
        >
          <MessageIcon className="h-4 w-4 shrink-0" />
          <span className="md:hidden">Chat</span>
          <span className="hidden md:inline">Chat pengelola</span>
        </a>
      ) : (
        <a
          href={askHref}
          data-testid="header-whatsapp-fallback"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border-2 border-control-line bg-surface px-3.5 text-[15px] font-bold text-ink transition-colors hover:border-ink"
        >
          <MessageIcon className="h-4 w-4 shrink-0" />
          <span className="md:hidden">Chat</span>
          <span className="hidden md:inline">Chat pengelola</span>
        </a>
      )}
    </>
  );
}
