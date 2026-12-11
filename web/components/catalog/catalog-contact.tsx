import Link from "next/link";
import { connection } from "next/server";
import { HomeIcon, MapPinIcon, ShareIcon } from "@/components/ui/icons";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import type { SiteInfo } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";
import { ASK_MANAGER_LABEL } from "./ask-manager-link";
import { LOCATION_ANCHOR, ROOMS_ANCHOR } from "./catalog-header";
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
// - The ask block "Ada pertanyaan?" (CatalogAsk) was removed from / by
//   public-figma-v4 Task 10 (FV12, owner 11 December 2026): "Tanya pengelola"
//   lives in the phone bottom bar, the header from 768 px, and the footer.
// - CatalogShare ("Bagikan katalog") and CatalogFooter: public-figma-v4 Task 9.

export const SHARE_CATALOG_TITLE = "Bagikan katalog";
export const CATALOG_FOOTNOTE =
  "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.";

// public-figma-v4 Task 9: the white v4 card, corner 20, with the card shadow.
export const V4_PANEL_CLASS = "rounded-[20px] bg-surface p-5 shadow-card lg:p-6";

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
// keeps the text clear of the floating chatbot launcher (RP13) and, below
// 768 px, of the bottom bar with the launcher above it (Task 10 [asumsi] (e)).
// Without a number, from 768 to 1023 px a small "Bantuan" block holds the
// missing-number note (owner, 11 December 2026), since the link columns start
// at 1024 px and the bottom bar ends at 768 px.
export const FOOTER_EXPLORE_TITLE = "Jelajahi";
export const FOOTER_HELP_TITLE = "Bantuan";
export const FOOTER_LINK_CLASS =
  "inline-flex min-h-11 items-center text-[14px] text-primary-soft underline underline-offset-4 transition-colors hover:decoration-2";

// public-figma-v4 Task 14 (design.md 9.1 (h)): on the room page and the FAQ
// page the "Jelajahi" anchors lead to the parts of / ("/#kamar").
type FooterProps = {
  site: Pick<SiteInfo, "name" | "address" | "whatsappNumber">;
  chatbotEnabled?: boolean;
  anchorBase?: "" | "/";
  // The room page renders no floating launcher and no fixed bar (R14.6), so
  // its footer needs no room for them at the bottom.
  floatingSpace?: boolean;
};

export function CatalogFooter({ site, chatbotEnabled = false, anchorBase = "", floatingSpace = true }: FooterProps) {
  const whatsappUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  return (
    <footer data-testid="catalog-footer" className="on-navy bg-navy">
      <div className={`mx-auto max-w-[480px] px-5 pt-8 ${floatingSpace ? "pb-40 md:pb-28" : "pb-10"} md:max-w-[960px] md:px-6 lg:grid lg:max-w-[1184px] lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:gap-x-12 lg:gap-y-8 lg:px-8 lg:pb-12`}>
        <div className="space-y-2">
          <p className="flex items-center gap-2.5 text-[15px] leading-[22px] font-semibold text-surface">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-surface">
              <HomeIcon className="h-4 w-4" />
            </span>
            <span data-testid="footer-name" translate="no">
              {site.name}
            </span>
          </p>
          <p data-testid="footer-address" className="flex max-w-[70ch] items-start gap-2 text-[13px] leading-5 text-surface">
            <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{site.address}</span>
          </p>
          <p className="max-w-[70ch] text-[12px] leading-4 text-primary-soft">{CATALOG_FOOTNOTE}</p>
        </div>
        {whatsappUrl === null && (
          <div data-testid="footer-help-tablet" className="mt-6 hidden md:block lg:hidden">
            <p className="text-[13px] leading-5 font-semibold text-surface">{FOOTER_HELP_TITLE}</p>
            <p data-testid="whatsapp-missing" className="py-3 text-[13px] leading-5 text-surface">
              {WHATSAPP_MISSING_NOTE}
            </p>
          </div>
        )}
        <nav aria-labelledby="footer-explore-title" data-testid="footer-explore" className="hidden lg:block">
          <h2 id="footer-explore-title" className="text-[13px] leading-5 font-semibold text-surface">
            {FOOTER_EXPLORE_TITLE}
          </h2>
          <ul>
            <li>
              <a href={`${anchorBase}#${ROOMS_ANCHOR}`} className={FOOTER_LINK_CLASS}>
                Semua kamar
              </a>
            </li>
            <li>
              <a href={`${anchorBase}#${STATUS_GRID_ANCHOR}`} className={FOOTER_LINK_CLASS}>
                Status kamar
              </a>
            </li>
            <li>
              <a href={`${anchorBase}#${LOCATION_ANCHOR}`} className={FOOTER_LINK_CLASS}>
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
