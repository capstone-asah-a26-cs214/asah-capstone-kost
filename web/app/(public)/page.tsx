import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense as Stream } from "react";
import { DocumentSuspense as Suspense, isHtmlDocument } from "@/components/ui/document-suspense";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogFooter, CatalogShare } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { CatalogLoading, CatalogRooms } from "@/components/catalog/catalog-rooms";
import { HomeBottomBar } from "@/components/catalog/home-bottom-bar";
import { HomeFaq } from "@/components/catalog/home-faq";
import { HomeJsonLd } from "@/components/catalog/home-json-ld";
import { MostAskedLoading, MostAskedRooms, readMostAsked } from "@/components/catalog/most-asked-rooms";
import { SectionEntries } from "@/components/catalog/section-entries";
import { SiteLocation } from "@/components/catalog/site-location";
import { pickSurveyEntry, SurveyInvite } from "@/components/catalog/survey-invite";
import { startingMonthlyPrice } from "@/lib/catalog";
import { HOME_FACT_TOPICS, pickKostFacts } from "@/lib/kost-facts";
import type { RawSearchParams } from "@/lib/room-filter";
import { readCatalogFaqEntries, readCatalogRooms } from "@/lib/server/catalog-page";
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
// MostAskedRooms, SiteLocation, SurveyInvite, CatalogShare, CatalogFooter,
// and HomeBottomBar (QR, share link, "Tanya pengelola", location) are never
// affected by filter parameters (room-filter R4.1–R4.4). Nothing here calls
// kost-ml on page load (R7.5).
//
// public-figma-v4 Tasks 7 to 10 (design.md 6.2 [asumsi]), in DOM order, which
// is also the phone order: banner; the rooms part (the "Cari kamar" card over
// the banner edge, simulation notice, card list with "Info kosong", status
// grid); "Kenapa di sini"; "Paling banyak ditanyakan"; "Lokasi" and the home
// questions; the survey invite; "Bagikan katalog"; the phone bottom bar (fixed, below
// 768 px; before the footer so the chat widget's boundary stays right
// after it); then the full-width footer. The ask block "Ada pertanyaan?"
// is gone (Task 10, FV12). From 1024 px the page is a grid of 12 columns, 24
// px apart, with 64 px between the rows (Task 16, Figma 72:533, 72:73,
// 72:929; design.md 9.5 (b); updated 15 December 2026): when "Info kosong"
// shows (0 or 1 free room without a filter), the left 8 columns (room list or
// 0-free card then status grid) and the right 4 columns ("Info kosong" when 1
// free then "Kenapa di sini") flow in independent flex columns 24 px apart so
// neither column creates row gaps in the other; without "Info kosong", the
// list spans 12 columns above the 8/4 status grid and facts row. "Lokasi" is
// 6 and the questions 6, or "Lokasi" 12 without questions; the banner, the
// search card, "Paling banyak ditanyakan", the survey invite, and the share
// card span all 12. Each streamed part stays in its own Suspense boundary; the
// facts, the questions, and the survey invite use the FAQ entries read with
// the opening.

async function readOpening() {
  return await Promise.all([
    readCatalogRooms(),
    loadPublicKostFacts(),
    readCatalogFaqEntries(),
  ]);
}

export default async function CatalogPage({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
}) {
  await connection();
  // Avoid a waterfall on full documents. Leave client navigations free to
  // stream the independent section as soon as its own data arrives.
  const html = await isHtmlDocument();
  const [[rooms, kostFacts, faqEntries]] = await Promise.all([
    readOpening(),
    html ? readMostAsked() : null,
  ]);
  const site = getSiteInfo();
  // public-figma-v4 R10.7: no facts at all when the FAQ could not be read.
  const homeFacts =
    faqEntries === null ? [] : pickKostFacts(HOME_FACT_TOPICS, faqEntries, kostFacts.electricityIncluded);
  // Task 9: the location takes the whole row when the questions are absent.
  const homeFaqShown = faqEntries !== null && faqEntries.length > 0;
  // One starting price for the banner (from 768 px) and the bottom bar (below
  // 768 px): null when the rooms failed or no price is valid (R6.5).
  const startingPrice = startingMonthlyPrice(rooms);

  return (
    <>
      <CatalogHeader />
      <Stream fallback={null}>
        <HomeJsonLd />
      </Stream>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none flex max-w-[480px] flex-col gap-5 px-5 pt-5 pb-12 md:grid md:max-w-[960px] md:grid-cols-2 md:gap-x-6 md:gap-y-6 md:px-6 md:pt-6 lg:max-w-[1184px] lg:grid-cols-12 lg:items-start lg:gap-x-6 lg:gap-y-16 lg:px-8 lg:pt-16 lg:pb-16">
        <CatalogHero
          rooms={rooms}
          kostFacts={kostFacts}
          startingPrice={startingPrice}
          className="md:col-span-2 lg:col-span-12"
        />
        <Suspense fallback={<CatalogLoading />}>
          <CatalogRooms searchParams={searchParams} facts={homeFacts} />
        </Suspense>
        {/* Contact, location, and share outside the rooms' boundary, so they
            stay when the list is empty or fails (R1.7). */}
        <div data-testid="catalog-most-asked" className="md:col-span-2 lg:col-span-12">
          <Suspense fallback={<MostAskedLoading />}>
            <MostAskedRooms />
          </Suspense>
        </div>
        <SiteLocation
          site={site}
          wideMap
          className={homeFaqShown ? "md:col-span-2 lg:col-span-6 lg:col-start-1" : "md:col-span-2 lg:col-span-12"}
          enterOnScroll
        />
        <HomeFaq entries={faqEntries} className="md:col-span-2 lg:col-span-6 lg:col-start-7" />
        <SurveyInvite
          entry={pickSurveyEntry(faqEntries)}
          whatsappUrl={whatsappGeneralUrl(site.whatsappNumber, site.name)}
          className="md:col-span-2 lg:col-span-12"
        />
        <Suspense fallback={null}>
          <CatalogShare className="md:col-span-2 lg:col-span-12" />
        </Suspense>
        <SectionEntries />
      </main>
      <HomeBottomBar
        startingPrice={startingPrice}
        whatsappNumber={site.whatsappNumber}
        kostName={site.name}
      />
      <CatalogFooter site={site} chatbotEnabled={getConfig().mlBaseUrl !== null} />
      <Stream fallback={null}>
        <CatalogChat hasStickyBar />
      </Stream>
    </>
  );
}
