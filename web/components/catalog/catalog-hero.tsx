import Link from "next/link";
import type { ReactNode } from "react";
import { BoltIcon, CheckIcon, HousesIcon, MessageIcon, SnowflakeIcon } from "@/components/ui/icons";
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
import { CatalogFaqLink } from "./public-faq-link";

// Opening of the public catalogue / (spec public-redesign R1; design.md 6.1,
// 6.4): the sign board. A navy board (`sign`) carries the H1 from the kost
// profile, one short paragraph, and the facts taken only from the catalogue
// rooms and the profile, each with a pictogram (PD1). The yellow accent
// button, and from 768 px the outlined "Tanya pengelola" button, sit half on
// the lower edge of the board (PD2). They stay in the normal flow, pulled up
// by a negative margin into the board's bottom padding, so they never cover
// text and add no layout shift. No label above the title, no drawing, and no
// entrance animation (R1.8).
//
// public-refresh revision 1 still holds (R1.3): the page reads the rooms, the
// kost profile, and the FAQ count together before it sends any HTML and
// passes them in, so the title and the facts are in the first HTML with their
// final values. No Suspense, no fallback, and no space kept for content that
// comes later.

// Both buttons straddle the board edge: the lower half lies on the page
// ground, the upper half on the navy board. The ink focus outline of the
// public pages shows on the ground; a 2 px white ring inside it shows on the
// board (R2.4).
const STRADDLE_FOCUS = "focus-visible:shadow-[0_0_0_2px_var(--color-surface)]";

const PRIMARY_CTA = `inline-flex min-h-14 items-center justify-center rounded-md border-2 border-ink bg-accent px-6 text-lg font-bold text-ink shadow-front transition-colors hover:bg-accent-hover ${STRADDLE_FOCUS}`;

const SECONDARY_CTA = `hidden min-h-14 items-center justify-center gap-2 rounded-md border-2 border-control-line bg-surface px-6 text-lg font-bold text-ink transition-colors hover:border-ink md:inline-flex ${STRADDLE_FOCUS}`;

export const HERO_TITLE_CLASS =
  "text-[34px] leading-[1.1] font-bold tracking-[-0.01em] text-balance text-surface md:text-[44px] lg:text-[54px]";

const FACT_ROW = "flex min-h-11 items-center gap-3 text-[17px] leading-snug text-surface";

export type CatalogHeroProps = {
  // null when the rooms could not be read (R1.9: "Lihat semua kamar").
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
  // public-refresh R1.2a: the electricity fact already carries the one link
  // to /biaya-dan-aturan; otherwise the FAQ link of kost-faq R3.4 stays.
  const showFaqLink = !showElectricity && faqLinkShown;

  return (
    <section
      aria-labelledby="catalog-hero-title"
      data-testid="catalog-hero"
      className={`lg:flex lg:flex-col${className ? ` ${className}` : ""}`}
    >
      <div
        data-testid="hero-sign"
        className="on-sign -mx-5 -mt-5 bg-sign px-5 pt-7 pb-[52px] md:mx-0 md:mt-0 md:rounded-xl md:px-8 md:pt-10 md:pb-16 lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:px-8 lg:pt-12 lg:pb-[72px] xl:px-12"
      >
        <div className="space-y-3">
          <h1 id="catalog-hero-title" className={HERO_TITLE_CLASS}>
            {heroTitle(kostFacts.gender)}
          </h1>
          <p className="max-w-[44ch] text-[17px] leading-relaxed text-sign-ink-2">{HERO_DESCRIPTION}</p>
        </div>

        {(hasFacts || showFaqLink) && (
          <div data-testid="hero-facts" className="mt-6">
            {hasFacts && (
              <ul aria-label="Ringkasan katalog" data-testid="hero-chips" className="grid gap-2">
                {availableCount > 0 && (
                  <li data-testid="hero-chip-available" className={`${FACT_ROW} font-bold`}>
                    <Pictogram available>
                      <CheckIcon className="h-5 w-5" />
                    </Pictogram>
                    {availableCount} kamar tersedia
                  </li>
                )}
                {showElectricity && (
                  <li data-testid="hero-fact-electricity" className={FACT_ROW}>
                    <Pictogram>
                      <BoltIcon className="h-5 w-5" />
                    </Pictogram>
                    <span className="flex flex-col items-start">
                      <span>{ELECTRICITY_FACT_TEXT}</span>
                      <Link
                        href={FAQ_PUBLIC_ROUTE}
                        data-testid="hero-electricity-faq-link"
                        className="inline-flex min-h-11 items-center text-[15px] font-bold text-surface underline underline-offset-4 transition-colors hover:decoration-2"
                      >
                        {FAQ_PUBLIC_LINK_LABEL}
                      </Link>
                    </span>
                  </li>
                )}
                {hasAc && (
                  <li data-testid="hero-chip-ac" className={FACT_ROW}>
                    <Pictogram>
                      <SnowflakeIcon className="h-5 w-5" />
                    </Pictogram>
                    Ada kamar ber-AC
                  </li>
                )}
                {hasFront && hasBack && (
                  <li data-testid="hero-chip-houses" className={FACT_ROW}>
                    <Pictogram>
                      <HousesIcon className="h-5 w-5" />
                    </Pictogram>
                    Rumah depan &amp; belakang
                  </li>
                )}
              </ul>
            )}
            {showFaqLink && <CatalogFaqLink />}
          </div>
        )}
      </div>

      <div className="-mt-7 flex flex-wrap items-center gap-2.5 md:px-8 xl:px-12">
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
    </section>
  );
}

// A 36 px pictogram box next to a fact (PD1). Decorative: the fact text next
// to it is what screen readers read.
function Pictogram({ available = false, children }: { available?: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${available ? "bg-available-bg text-available-ink" : "bg-surface text-sign"}`}
    >
      {children}
    </span>
  );
}
