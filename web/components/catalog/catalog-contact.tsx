import { connection } from "next/server";
import { MapPinIcon, MessageIcon, ShareIcon } from "@/components/ui/icons";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo, type SiteInfo } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";
import { AskManagerLink } from "./ask-manager-link";
import { ASK_MANAGER_ANCHOR } from "./catalog-header";
import { OpenChatButton } from "./open-chat-button";
import { PanelTitle } from "./panel-title";
import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";
import { SiteLocation } from "./site-location";

// The contact, location, share, and footer parts of the catalogue, outside the
// Suspense boundary of the rooms so they stay when the room list is empty or
// fails (public-catalog R1.7; responsive-public R1.4, R2).
//
// public-redesign R6.4 to R6.7 (design.md 6.1, 6.3, 6.4):
// - CatalogAsk ("Ada pertanyaan?") sits in the side column with "Paling banyak
//   ditanyakan": under the list on a phone, side by side on a tablet, and in
//   the sticky side column from 1024 px.
// - CatalogBand holds "Lokasi" (3fr) and "Bagikan katalog" (2fr) in one band
//   under the list and the side column (Q2: Lokasi no longer next to the
//   opening).
// - CatalogFooter is the full-width navy sign band (Q3).

export const ASK_MANAGER_TITLE = "Ada pertanyaan?";
export const ASK_MANAGER_TEXT =
  "Tanyakan kamar, harga, atau waktu melihat kamar langsung ke pengelola lewat WhatsApp.";
export const SHARE_CATALOG_TITLE = "Bagikan katalog";
export const CATALOG_FOOTNOTE =
  "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.";

const PANEL_CLASS = "rounded-xl border border-card-line bg-surface p-5";

export async function CatalogAsk() {
  await connection();
  const site = getSiteInfo();
  const chatbotEnabled = getConfig().mlBaseUrl !== null;

  return (
    <section
      id={ASK_MANAGER_ANCHOR}
      aria-labelledby="ask-manager-title"
      className={`md:scroll-mt-20 flex flex-col justify-between space-y-4 ${PANEL_CLASS}`}
    >
      <div className="space-y-2">
        <PanelTitle id="ask-manager-title" icon={<MessageIcon className="h-5 w-5" />}>
          {ASK_MANAGER_TITLE}
        </PanelTitle>
        <p className="max-w-[70ch] text-[15px] text-ink-2">{ASK_MANAGER_TEXT}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} variant="catalog" />
        {chatbotEnabled && (
          <OpenChatButton
            label={CHAT_WIDGET_TITLE}
            showIcon
            testId="ask-card-chatbot-button"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border-2 border-control-line bg-surface px-5 text-base font-bold text-ink transition-colors hover:border-ink md:hidden"
          />
        )}
      </div>
    </section>
  );
}

export async function CatalogBand() {
  await connection();
  const site = getSiteInfo();
  const { publicBaseUrl } = getConfig();
  // [turunan BI9] Public catalogue QR Code and "Salin tautan" always carry
  // ?dari=tautan built from PUBLIC_BASE_URL without forwarding incoming ?dari=.
  const catalogShareUrl = appendTrafficSource(`${publicBaseUrl}/`, "tautan");

  return (
    <div
      data-testid="catalog-band"
      className="grid grid-cols-1 gap-5 md:col-span-2 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-stretch md:gap-6 lg:row-start-4 lg:mt-10"
    >
      <SiteLocation site={site} wideMap />

      <section
        aria-labelledby="share-catalog-title"
        data-testid="share-catalog"
        className={`flex flex-col space-y-4 ${PANEL_CLASS}`}
      >
        <PanelTitle id="share-catalog-title" icon={<ShareIcon className="h-5 w-5" />}>
          {SHARE_CATALOG_TITLE}
        </PanelTitle>
        <div className="flex flex-wrap items-start gap-4">
          <QrCode
            url={catalogShareUrl}
            imageClassName="h-20 w-20 shrink-0 md:h-[88px] md:w-[88px] lg:h-[104px] lg:w-[104px]"
          />
          <div className="min-w-[11rem] flex-1">
            <ShareLink url={catalogShareUrl} label="Tautan katalog" />
          </div>
        </div>
      </section>
    </div>
  );
}

// Q3 (owner, 10 December 2026): white text on the sign board; a link here, if
// one is ever added, is white and underlined (text-surface underline). The
// bottom padding keeps the text clear of the floating chatbot launcher (RP13).
export function CatalogFooter({ site }: { site: Pick<SiteInfo, "name" | "address"> }) {
  return (
    <footer data-testid="catalog-footer" className="on-sign bg-sign">
      <div className="mx-auto max-w-[480px] space-y-1.5 px-5 pt-8 pb-28 md:max-w-[960px] md:px-6 lg:max-w-[1200px] lg:px-8 lg:pb-12">
        <p className="flex max-w-[70ch] items-start gap-2 text-[15px] font-bold text-surface">
          <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {site.name}, {site.address}
          </span>
        </p>
        <p className="max-w-[70ch] text-[13px] text-sign-ink-2">{CATALOG_FOOTNOTE}</p>
      </div>
    </footer>
  );
}
