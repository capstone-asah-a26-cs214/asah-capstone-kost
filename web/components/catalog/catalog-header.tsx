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
// - Desktop (>= 1024 px): brand + anchor nav (Kamar, Lokasi, Tanya) + optional
//   "Tanya chatbot" button (when ML_BASE_URL is set & JS active) + primary
//   "Chat pengelola" button (general wa.me message, or #tanya-pengelola when
//   WHATSAPP_NUMBER is empty).
// - Tablet (768-1023 px): no anchor nav; both right buttons remain.
// - Mobile (< 768 px): sticky header with one primary "Chat" button.

export const ASK_MANAGER_ANCHOR = "tanya-pengelola";
export const ROOMS_ANCHOR = "kamar";
export const LOCATION_ANCHOR = "lokasi";

type Props = {
  context?: "catalog" | "room";
  className?: string;
};

export function CatalogHeader({ context = "catalog", className }: Props) {
  const roomsHref = context === "room" ? `/#${ROOMS_ANCHOR}` : `#${ROOMS_ANCHOR}`;
  const locationHref = `#${LOCATION_ANCHOR}`;
  const askHref = context === "room" ? `/#${ASK_MANAGER_ANCHOR}` : `#${ASK_MANAGER_ANCHOR}`;

  return (
    <header
      className={`sticky top-0 z-20 border-b border-card-line bg-surface md:static${className ? ` ${className}` : ""}`}
    >
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-5 py-3 md:max-w-[960px] md:px-6 lg:max-w-[1200px] lg:px-8">
        <Link href="/" className="flex min-h-11 min-w-0 items-center gap-3 rounded-xl">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-surface">
            <HomeIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-base leading-tight font-extrabold text-ink">{KOST_NAME}</span>
            <span className="block text-[13px] text-ink-3">{KOST_CITY}</span>
          </span>
        </Link>

        <nav aria-label="Navigasi halaman" className="hidden items-center gap-1 lg:flex">
          <a
            href={roomsHref}
            className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-page hover:text-ink"
          >
            Kamar
          </a>
          <a
            href={locationHref}
            className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-page hover:text-ink"
          >
            Lokasi
          </a>
          <a
            href={askHref}
            className="inline-flex min-h-11 items-center rounded-xl px-3.5 text-sm font-semibold text-ink-2 transition-colors hover:bg-page hover:text-ink"
          >
            Tanya
          </a>
        </nav>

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
          className="hidden min-h-11 items-center justify-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-ink md:inline-flex"
        />
      )}
      {waUrl ? (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="header-whatsapp-link"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-surface transition-colors hover:bg-accent-hover"
        >
          <MessageIcon className="h-4 w-4 shrink-0" />
          <span className="md:hidden">Chat</span>
          <span className="hidden md:inline">Chat pengelola</span>
        </a>
      ) : (
        <a
          href={askHref}
          data-testid="header-whatsapp-fallback"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-surface transition-colors hover:bg-accent-hover"
        >
          <MessageIcon className="h-4 w-4 shrink-0" />
          <span className="md:hidden">Chat</span>
          <span className="hidden md:inline">Chat pengelola</span>
        </a>
      )}
    </>
  );
}
