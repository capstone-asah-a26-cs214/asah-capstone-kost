import Link from "next/link";
import { connection } from "next/server";
import { HomeIcon, MapPinIcon, MessageIcon, ShareIcon } from "@/components/ui/icons";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo, type SiteInfo } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";
import { ASK_MANAGER_LABEL, AskManagerLink } from "./ask-manager-link";
import { ASK_MANAGER_ANCHOR, LOCATION_ANCHOR, ROOMS_ANCHOR } from "./catalog-header";
import { HOME_FAQ_TITLE } from "./home-faq";
import { OpenChatButton } from "./open-chat-button";
import { PanelTitle } from "./panel-title";
import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";
import { STATUS_GRID_ANCHOR } from "./status-grid";

// The contact, share, and footer parts of the catalogue, outside the
// Suspense boundary of the rooms so they stay when the room list is empty or
// fails (public-catalog R1.7; responsive-public R1.4, R2).
//
// - CatalogAsk ("Ada pertanyaan?") sits beside "Paling banyak ditanyakan"
//   (public-redesign R6.4) until public-figma-v4 Task 10 removes it from /.
// - CatalogShare ("Bagikan katalog") and CatalogFooter: public-figma-v4 Task 9.

export const ASK_MANAGER_TITLE = "Ada pertanyaan?";
export const ASK_MANAGER_TEXT =
  "Tanyakan kamar, harga, atau waktu melihat kamar langsung ke pengelola lewat WhatsApp.";
export const SHARE_CATALOG_TITLE = "Bagikan katalog";
export const CATALOG_FOOTNOTE =
  "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.";

const PANEL_CLASS = "rounded-xl border border-card-line bg-surface p-5";
// public-figma-v4 Task 9: the white v4 card, corner 20, with the card shadow.
export const V4_PANEL_CLASS = "rounded-[20px] bg-surface p-5 shadow-card lg:p-6";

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

// public-figma-v4 Task 9 (design.md 6.2 Lokasi [asumsi] (d)): the band of
// "Lokasi" and "Bagikan katalog" is split. The page places SiteLocation
// beside the home questions, and this share card near the end, before the
// footer.
export async function CatalogShare({ className }: { className?: string }) {
  await connection();
  const { publicBaseUrl } = getConfig();
  // [turunan BI9] Public catalogue QR Code and "Salin tautan" always carry
  // ?dari=tautan built from PUBLIC_BASE_URL without forwarding incoming ?dari=.
  const catalogShareUrl = appendTrafficSource(`${publicBaseUrl}/`, "tautan");

  return (
    <section
      aria-labelledby="share-catalog-title"
      data-testid="share-catalog"
      className={`flex flex-col space-y-4 ${V4_PANEL_CLASS}${className ? ` ${className}` : ""}`}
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
  );
}

// public-figma-v4 R13.5 (design.md 6.2 Kaki [asumsi] (a) to (c)): the navy
// footer, `.on-navy` so the focus ring is white. The house square, the name,
// the address from KOST_ADDRESS, and the locked note. From 1024 px two link
// columns in light blue, underlined, at least 44 px high: "Jelajahi" (the
// room list, the status grid, the location) and "Bantuan" (the FAQ page, the
// chatbot only when ML_BASE_URL is set and JavaScript runs, and the general
// "Tanya pengelola" link, or the missing-number note). The bottom padding
// keeps the text clear of the floating chatbot launcher (RP13).
export const FOOTER_EXPLORE_TITLE = "Jelajahi";
export const FOOTER_HELP_TITLE = "Bantuan";
export const FOOTER_LINK_CLASS =
  "inline-flex min-h-11 items-center text-[14px] text-primary-soft underline underline-offset-4 transition-colors hover:decoration-2";

type FooterProps = {
  site: Pick<SiteInfo, "name" | "address" | "whatsappNumber">;
  chatbotEnabled?: boolean;
};

export function CatalogFooter({ site, chatbotEnabled = false }: FooterProps) {
  const whatsappUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  return (
    <footer data-testid="catalog-footer" className="on-navy bg-navy">
      <div className="mx-auto max-w-[480px] px-5 pt-8 pb-28 md:max-w-[960px] md:px-6 lg:grid lg:max-w-[1200px] lg:grid-cols-[minmax(0,6fr)_minmax(0,3fr)_minmax(0,3fr)] lg:gap-8 lg:px-8 lg:pb-12">
        <div className="space-y-2">
          <p className="flex items-center gap-2.5 text-[15px] leading-[22px] font-semibold text-surface">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-surface">
              <HomeIcon className="h-4 w-4" />
            </span>
            {site.name}
          </p>
          <p data-testid="footer-address" className="flex max-w-[70ch] items-start gap-2 text-[13px] leading-5 text-surface">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{site.address}</span>
          </p>
          <p className="max-w-[70ch] text-[12px] leading-4 text-primary-soft">{CATALOG_FOOTNOTE}</p>
        </div>
        <nav aria-labelledby="footer-explore-title" data-testid="footer-explore" className="hidden lg:block">
          <h2 id="footer-explore-title" className="text-[13px] leading-5 font-semibold text-surface">
            {FOOTER_EXPLORE_TITLE}
          </h2>
          <ul>
            <li>
              <a href={`#${ROOMS_ANCHOR}`} className={FOOTER_LINK_CLASS}>
                Semua kamar
              </a>
            </li>
            <li>
              <a href={`#${STATUS_GRID_ANCHOR}`} className={FOOTER_LINK_CLASS}>
                Status kamar
              </a>
            </li>
            <li>
              <a href={`#${LOCATION_ANCHOR}`} className={FOOTER_LINK_CLASS}>
                Lokasi
              </a>
            </li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-help-title" data-testid="footer-help" className="hidden lg:block">
          <h2 id="footer-help-title" className="text-[13px] leading-5 font-semibold text-surface">
            {FOOTER_HELP_TITLE}
          </h2>
          <ul>
            <li>
              <Link href={FAQ_PUBLIC_ROUTE} className={FOOTER_LINK_CLASS}>
                {HOME_FAQ_TITLE}
              </Link>
            </li>
            {chatbotEnabled && (
              <li>
                <OpenChatButton label={CHAT_WIDGET_TITLE} testId="footer-chatbot-button" className={FOOTER_LINK_CLASS} />
              </li>
            )}
            <li>
              {whatsappUrl === null ? (
                <p data-testid="whatsapp-missing" className="py-3 text-[13px] leading-5 text-surface">
                  {WHATSAPP_MISSING_NOTE}
                </p>
              ) : (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="footer-ask-manager-link"
                  className={FOOTER_LINK_CLASS}
                >
                  {ASK_MANAGER_LABEL}
                </a>
              )}
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
