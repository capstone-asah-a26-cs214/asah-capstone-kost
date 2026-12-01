import { connection } from "next/server";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo } from "@/lib/server/site";
import { appendTrafficSource } from "@/lib/traffic-source";
import { AskManagerLink } from "./ask-manager-link";
import { ASK_MANAGER_ANCHOR } from "./catalog-header";
import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";
import { SiteLocation } from "./site-location";

// The location and contact part of the catalogue, outside the Suspense
// boundary of the rooms, so it stays when the room list is empty or fails
// (public-catalog R1.7). In the order of docs/tampilan.md: the "Tanya
// pengelola" block (R3.9), the "Lokasi" card (R5), the "Bagikan katalog" card
// with the QR Code and the link of the catalogue (R4.5, R4.9), and the
// footnote (C13). The configuration is read when the request arrives, so one
// build follows the values it is started with (project-foundation 2.7).

// [turunan C19] Text of the block and the card. The card has one sentence,
// the caption of the QR Code (owner, 24 November 2026).
export const ASK_MANAGER_TITLE = "Ada pertanyaan?";
export const ASK_MANAGER_TEXT = "Tanyakan kamar, harga, atau waktu melihat kamar langsung ke pengelola lewat WhatsApp.";
export const SHARE_CATALOG_TITLE = "Bagikan katalog";
// [turunan C13]
export const CATALOG_FOOTNOTE = "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.";

export async function CatalogContact() {
  await connection();
  const site = getSiteInfo();
  // [turunan BI9] Public catalogue QR Code and "Salin tautan" always carry
  // ?dari=tautan built from PUBLIC_BASE_URL without reading current searchParams,
  // so an incoming ?dari=... is never forwarded.
  const catalogShareUrl = appendTrafficSource(`${getConfig().publicBaseUrl}/`, "tautan");
  return (
    <div className="space-y-6">
      <div
        data-testid="catalog-contact-grid"
        className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
      >
        <section
          id={ASK_MANAGER_ANCHOR}
          aria-labelledby="ask-manager-title"
          className="scroll-mt-4 space-y-3 rounded-2xl bg-accent p-5 text-surface md:col-start-2 md:row-start-1"
        >
          <h2 id="ask-manager-title" className="text-lg font-extrabold">
            {ASK_MANAGER_TITLE}
          </h2>
          <p className="max-w-[70ch] text-[15px]">{ASK_MANAGER_TEXT}</p>
          <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} />
        </section>

        <SiteLocation site={site} className="md:col-start-1 md:row-span-2 md:row-start-1" />

        <section
          aria-labelledby="share-catalog-title"
          data-testid="share-catalog"
          className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 md:col-start-2 md:row-start-2"
        >
          <h2 id="share-catalog-title" className="text-lg font-extrabold text-ink">
            {SHARE_CATALOG_TITLE}
          </h2>
          {/* Side by side while both fit, stacked on a narrow screen (C13). */}
          <div className="flex flex-wrap items-start gap-4">
            <QrCode url={catalogShareUrl} />
            <div className="min-w-[12rem] flex-1">
              <ShareLink url={catalogShareUrl} label="Tautan katalog" />
            </div>
          </div>
        </section>
      </div>

      <p className="max-w-[70ch] text-[12px] text-ink-3">{CATALOG_FOOTNOTE}</p>
    </div>
  );
}
