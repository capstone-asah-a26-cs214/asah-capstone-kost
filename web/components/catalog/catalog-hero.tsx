import Link from "next/link";
import { CheckIcon, MessageIcon } from "@/components/ui/icons";
import {
  ELECTRICITY_FACT_TEXT,
  HERO_CTA_ALL,
  HERO_CTA_AVAILABLE,
  HERO_DESCRIPTION,
  heroTitle,
} from "@/lib/catalog-hero-text";
import { shownStatus } from "@/lib/room-format";
import { FAQ_PUBLIC_LINK_LABEL, FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import type { PublicKostFacts } from "@/lib/server/public-kost-facts";
import type { PublicRoom } from "@/lib/server/rooms";
import { ASK_MANAGER_ANCHOR, ROOMS_ANCHOR } from "./catalog-header";
import { HeroHouses } from "./hero-houses";
import { CatalogFaqLink } from "./public-faq-link";

// Opening of the public catalogue / (spec public-refresh R1, R3, R4;
// design.md 4, 6, 9, 15). Three layers:
// - back: the Langit field with the two-house drawing (aria-hidden), the one
//   element that moves while scrolling;
// - middle: H1 from the kost profile, one short paragraph, and the list of
//   facts taken only from the catalogue rooms and the profile;
// - front: one primary button with the front-layer shadow.
//
// Revision 1 (R1.1a, R1.9, R1.12): the page reads the rooms, the kost profile,
// and the FAQ count together before it sends any HTML and passes them in, so
// the title and the facts are in the first HTML with their final values. No
// Suspense, no fallback, and no space kept for content that comes later.
//
// Layout of the back layer: below 1024 px the Langit field is the box of the
// title block, and the drawing sits under the paragraph. From 1024 px the
// title block becomes static, so the field and the drawing are placed against
// the whole opening (lg:relative) and reach under the Lokasi card in the next
// grid column, which covers part of the drawing (R3.6). Text keeps clear of the
// drawing (R3.3).

// Width of the buttons and facts from 1024 px, leaving room for the drawing
// at the bottom right of the opening. The title and paragraph sit above it.
const TEXT_COLUMN = "lg:max-w-[calc(100%-144px)] xl:max-w-[calc(100%-192px)]";

const PRIMARY_CTA =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl border-2 border-ink bg-accent px-5 text-base font-bold text-ink shadow-front transition-colors hover:bg-accent-hover md:w-auto";

const SECONDARY_CTA =
  "hidden min-h-12 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-5 text-base font-semibold text-ink transition-colors hover:border-ink md:inline-flex";

export const HERO_TITLE_CLASS =
  "text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance text-ink md:text-[40px] xl:text-[46px]";

const FACT_ROW = "flex items-start gap-2 text-[15px] leading-[22px] font-semibold text-ink-2";

export type CatalogHeroProps = {
  // null when the rooms could not be read (R1.7: "Lihat semua kamar").
  rooms: PublicRoom[] | null;
  kostFacts: PublicKostFacts;
  // kost-faq R3.4: at least one verified, active FAQ entry.
  faqLinkShown: boolean;
  // The general WhatsApp chat, or null without WHATSAPP_NUMBER.
  whatsappUrl: string | null;
  className?: string;
};

export function CatalogHero({ rooms, kostFacts, faqLinkShown, whatsappUrl, className }: CatalogHeroProps) {
  const list = rooms ?? [];
  const availableCount = list.filter((room) => shownStatus(room.status) === "available").length;
  const hasAc = list.some((room) => room.hasAc);
  const hasFront = list.some((room) => room.houseLocation === "front");
  const hasBack = list.some((room) => room.houseLocation === "back");
  const showElectricity = kostFacts.electricityIncluded;
  const hasFacts = availableCount > 0 || showElectricity || hasAc || (hasFront && hasBack);
  // R1.2a: the electricity fact already carries the one link to
  // /biaya-dan-aturan; otherwise the FAQ link of kost-faq R3.4 stays.
  const showFaqLink = !showElectricity && faqLinkShown;

  return (
    <section
      aria-labelledby="catalog-hero-title"
      data-testid="catalog-hero"
      className={`lg:relative lg:flex lg:flex-col lg:justify-center lg:py-6${className ? ` ${className}` : ""}`}
    >
      <div className="relative -mx-5 -mt-5 px-5 pt-6 pb-[88px] md:mx-0 md:mt-0 md:px-6 md:pb-[136px] lg:static lg:p-0">
        <div
          aria-hidden="true"
          data-testid="hero-backdrop"
          className="absolute inset-0 rounded-b-3xl bg-backdrop md:rounded-3xl lg:-top-4 lg:right-[calc(-71.4286%-44.57px)] lg:-bottom-4 lg:-left-6"
        />
        <HeroHouses className="absolute right-3 bottom-1 w-40 md:right-6 md:bottom-3 md:w-60 lg:right-[-112px] lg:bottom-6 lg:w-[240px] xl:w-[288px]" />
        <div className="relative space-y-3">
          <h1 id="catalog-hero-title" className={HERO_TITLE_CLASS}>
            {heroTitle(kostFacts.gender)}
          </h1>
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{HERO_DESCRIPTION}</p>
        </div>
      </div>

      <div className={`relative mt-5 space-y-5 ${TEXT_COLUMN}`}>
        <div className="flex flex-wrap items-center gap-3">
          {availableCount > 0 ? (
            <a href={`/?tersedia=1#${ROOMS_ANCHOR}`} data-testid="hero-available-cta" className={PRIMARY_CTA}>
              {HERO_CTA_AVAILABLE}
            </a>
          ) : (
            <a href={`#${ROOMS_ANCHOR}`} data-testid="hero-available-cta" className={PRIMARY_CTA}>
              {HERO_CTA_ALL}
            </a>
          )}
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="hero-whatsapp-cta"
              className={SECONDARY_CTA}
            >
              <MessageIcon className="h-5 w-5 shrink-0 text-ink" />
              Tanya pengelola
            </a>
          ) : (
            <a href={`#${ASK_MANAGER_ANCHOR}`} data-testid="hero-whatsapp-fallback" className={SECONDARY_CTA}>
              <MessageIcon className="h-5 w-5 shrink-0 text-ink" />
              Tanya pengelola
            </a>
          )}
        </div>

        {(hasFacts || showFaqLink) && (
          <div data-testid="hero-facts">
            {hasFacts && (
              <ul aria-label="Ringkasan katalog" data-testid="hero-chips" className="flex flex-col items-start gap-2">
                {availableCount > 0 && (
                  <li
                    data-testid="hero-chip-available"
                    className="inline-flex items-center gap-1.5 rounded-full bg-available-bg px-3 py-1.5 text-[13px] leading-5 font-bold text-available-ink"
                  >
                    <CheckIcon className="h-4 w-4 shrink-0" />
                    {availableCount} kamar tersedia
                  </li>
                )}
                {showElectricity && (
                  <li data-testid="hero-fact-electricity" className={FACT_ROW}>
                    <FactDot />
                    <span className="flex flex-col items-start">
                      <span>{ELECTRICITY_FACT_TEXT}</span>
                      <Link
                        href={FAQ_PUBLIC_ROUTE}
                        data-testid="hero-electricity-faq-link"
                        className="inline-flex min-h-11 items-center text-[15px] font-semibold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
                      >
                        {FAQ_PUBLIC_LINK_LABEL}
                      </Link>
                    </span>
                  </li>
                )}
                {hasAc && (
                  <li data-testid="hero-chip-ac" className={FACT_ROW}>
                    <FactDot />
                    Ada kamar ber-AC
                  </li>
                )}
                {hasFront && hasBack && (
                  <li data-testid="hero-chip-houses" className={FACT_ROW}>
                    <FactDot />
                    Rumah depan &amp; belakang
                  </li>
                )}
              </ul>
            )}
            {showFaqLink && <CatalogFaqLink />}
          </div>
        )}
      </div>
    </section>
  );
}

function FactDot() {
  return <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink-3" />;
}
