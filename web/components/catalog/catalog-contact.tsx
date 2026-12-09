import { connection } from "next/server";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";
import { AskManagerLink } from "./ask-manager-link";
import { ASK_MANAGER_ANCHOR } from "./catalog-header";
import { OpenChatButton } from "./open-chat-button";
import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";
import { SiteLocation } from "./site-location";

// The location, contact, share, and footer parts of the catalogue, outside the
// Suspense boundary of the rooms so they stay when the room list is empty or
// fails (public-catalog R1.7; responsive-public R1.4, R2, RP3).
//
// Desktop (>= 1024 px): SiteLocation sits in the Hero right column (5/12),
// while AskManager and ShareCatalog form an equal-height 2-card bottom band.
// Tablet (768-1023 px): 2 columns — SiteLocation on the left, AskManager and
// compact ShareCatalog stacked on the right.
// Mobile (< 768 px): AskManager (with WhatsApp + optional "Tanya chatbot"),
// SiteLocation, compact ShareCatalog, and footer.

export const ASK_MANAGER_TITLE = "Ada pertanyaan?";
export const ASK_MANAGER_TEXT =
  "Tanyakan kamar, harga, atau waktu melihat kamar langsung ke pengelola lewat WhatsApp.";
export const SHARE_CATALOG_TITLE = "Bagikan katalog";
export const CATALOG_FOOTNOTE =
  "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.";

export async function CatalogContact() {
  await connection();
  const site = getSiteInfo();
  const { publicBaseUrl, mlBaseUrl } = getConfig();
  const chatbotEnabled = mlBaseUrl !== null;
  // [turunan BI9] Public catalogue QR Code and "Salin tautan" always carry
  // ?dari=tautan built from PUBLIC_BASE_URL without forwarding incoming ?dari=.
  const catalogShareUrl = appendTrafficSource(`${publicBaseUrl}/`, "tautan");

  return (
    <div className="contents">
      <div
        data-testid="catalog-contact-grid"
        className="grid grid-cols-1 gap-5 md:col-span-2 md:grid-cols-2 md:items-start md:gap-6 lg:contents"
      >
        <section
          id={ASK_MANAGER_ANCHOR}
          aria-labelledby="ask-manager-title"
          className="scroll-mt-20 flex flex-col justify-between space-y-4 rounded-2xl border border-card-line bg-surface p-5 md:col-start-2 md:row-start-1 lg:col-span-2 lg:col-start-1 lg:row-start-5 lg:mt-8 lg:self-stretch"
        >
          <div className="space-y-2">
            <h2 id="ask-manager-title" className="text-lg font-bold text-ink">
              {ASK_MANAGER_TITLE}
            </h2>
            <p className="max-w-[70ch] text-[15px] text-ink-2">{ASK_MANAGER_TEXT}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} variant="catalog" />
            {chatbotEnabled && (
              <OpenChatButton
                label={CHAT_WIDGET_TITLE}
                showIcon
                testId="ask-card-chatbot-button"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-5 text-base font-bold text-ink transition-colors hover:border-ink md:hidden"
              />
            )}
          </div>
        </section>

        <SiteLocation
          site={site}
          className="md:col-start-1 md:row-span-2 md:row-start-1 lg:relative lg:col-span-1 lg:col-start-4 lg:row-span-1 lg:row-start-1 lg:self-center"
        />

        <section
          aria-labelledby="share-catalog-title"
          data-testid="share-catalog"
          className="flex flex-col justify-between space-y-3 rounded-2xl border border-card-line bg-surface p-5 md:col-start-2 md:row-start-2 lg:col-span-2 lg:col-start-3 lg:row-start-5 lg:mt-8 lg:self-stretch"
        >
          <h2 id="share-catalog-title" className="text-lg font-bold text-ink">
            {SHARE_CATALOG_TITLE}
          </h2>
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

      <footer
        data-testid="catalog-footer"
        className="space-y-1 border-t border-card-line pt-5 text-[13px] text-ink-3 md:col-span-2 lg:col-span-4 lg:row-start-6 lg:mt-8"
      >
        <p className="max-w-[70ch] font-bold text-ink-2">
          {site.name} · {site.address}
        </p>
        <p className="max-w-[70ch] text-[12px] text-ink-3">{CATALOG_FOOTNOTE}</p>
      </footer>
    </div>
  );
}
