import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogAsk, CatalogBand, CatalogFooter } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { CatalogLoading, CatalogRooms } from "@/components/catalog/catalog-rooms";
import { HomeJsonLd } from "@/components/catalog/home-json-ld";
import { MostAskedLoading, MostAskedRooms } from "@/components/catalog/most-asked-rooms";
import type { RawSearchParams } from "@/lib/room-filter";
import { readCatalogFaqLinkShown, readCatalogRooms } from "@/lib/server/catalog-page";
import { getConfig } from "@/lib/server/config";
import { loadPublicKostFacts } from "@/lib/server/public-kost-facts";
import { getSiteInfo } from "@/lib/server/site";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";
import { whatsappGeneralUrl } from "@/lib/whatsapp";

// public-refresh R1.1a, R1.12 (revision 1, owner, 9 December 2026): the
// opening waits for its data before the page is sent, so its title and facts
// are in the first HTML. With Cache Components, reading request-time data
// outside <Suspense> fails the build unless the route allows blocking; this is
// the "[block]" choice of the Next.js docs (building.md, instant.md). The
// other parts of the page keep their own Suspense boundaries.
export const instant = false;

// catalog-reach R8.2, R8.3 (CR11): the Search Console tag only on /, and
// only when GOOGLE_SITE_VERIFICATION is set. The rest of the metadata comes
// from the root layout.
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const token = getConfig().googleSiteVerification;
  return token === null ? {} : { verification: { google: token } };
}

// The public catalogue / (public-catalog R1; room-filter R1–R4;
// responsive-public R1–R5). Only CatalogRooms receives searchParams, so
// MostAskedRooms, CatalogAsk, and CatalogBand (QR, share link, "Tanya
// pengelola", location) are never affected by filter parameters (room-filter
// R4.1–R4.4). Nothing here calls kost-ml on page load (R7.5).
//
// public-redesign R6.4, R6.5 (design.md 6.1, 6.3, 6.4), in DOM order, which is
// also the phone order: opening, simulation notice, list, side column ("Paling
// banyak ditanyakan", "Ada pertanyaan?"), band ("Lokasi", "Bagikan katalog"),
// then the full-width footer. Tablet: the side column is two panels side by
// side under the list. Desktop (>= 1024 px): list 8/12 and the side column
// 4/12, sticky, then the band across both. Each part stays in its own
// Suspense boundary.

export default async function CatalogPage({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
}) {
  await connection();
  // One read of the rooms (shared with CatalogRooms through loadPublicRooms),
  // one of the kost profile, and one of the FAQ entries, side by side. Each
  // turns a failure into its fallback, so the opening always renders.
  const [rooms, kostFacts, faqLinkShown] = await Promise.all([
    readCatalogRooms(),
    loadPublicKostFacts(),
    readCatalogFaqLinkShown(),
  ]);
  const site = getSiteInfo();

  return (
    <>
      <CatalogHeader />
      <Suspense fallback={null}>
        <HomeJsonLd />
      </Suspense>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none flex max-w-[480px] flex-col gap-5 px-5 pt-5 pb-12 md:grid md:max-w-[960px] md:grid-cols-2 md:gap-x-6 md:gap-y-6 md:px-6 md:pt-6 lg:max-w-[1200px] lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:grid-rows-[auto_auto_auto_auto] lg:items-start lg:gap-x-8 lg:gap-y-0 lg:px-8 lg:pt-8 lg:pb-16">
        <CatalogHero
          rooms={rooms}
          kostFacts={kostFacts}
          faqLinkShown={faqLinkShown}
          whatsappUrl={whatsappGeneralUrl(site.whatsappNumber, site.name)}
          className="md:col-span-2 lg:row-start-1"
        />
        <Suspense fallback={<CatalogLoading />}>
          <CatalogRooms searchParams={searchParams} />
        </Suspense>
        {/* Contact, location, and share outside the rooms' boundary, so they
            stay when the list is empty or fails (R1.7). */}
        <aside
          aria-label="Info kamar dan kontak"
          data-testid="catalog-aside"
          className="flex flex-col gap-5 md:col-span-2 md:grid md:grid-cols-2 md:items-start md:gap-6 lg:sticky lg:top-6 lg:col-span-1 lg:col-start-2 lg:row-start-3 lg:mt-7 lg:flex lg:self-start"
        >
          <Suspense fallback={<MostAskedLoading />}>
            <MostAskedRooms />
          </Suspense>
          <Suspense fallback={null}>
            <CatalogAsk />
          </Suspense>
        </aside>
        <Suspense fallback={null}>
          <CatalogBand />
        </Suspense>
      </main>
      <CatalogFooter site={site} />
      <Suspense fallback={null}>
        <CatalogChat />
      </Suspense>
    </>
  );
}
