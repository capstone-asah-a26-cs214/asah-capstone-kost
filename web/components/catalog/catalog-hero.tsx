import Link from "next/link";
import { BoltIcon, CheckIcon, HomeIcon, HousesIcon } from "@/components/ui/icons";
import {
  ELECTRICITY_FACT_TEXT,
  HERO_DESCRIPTION,
  heroTitle,
  STARTING_PRICE_LABEL,
  STARTING_PRICE_UNIT,
} from "@/lib/catalog-hero-text";
import { formatRupiah, shownStatus } from "@/lib/room-format";
import { FAQ_PUBLIC_LINK_LABEL, FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import type { PublicKostFacts } from "@/lib/server/public-kost-facts";
import type { PublicRoom } from "@/lib/server/rooms";
import { ACCENT_ON_PRIMARY_PILL } from "./public-button";

// Opening of the public catalogue / (spec public-figma-v4 R5, R6; design.md
// 6.2, Figma 24:21 and 25:315): the blue banner. It carries the yellow pill
// "N kamar tersedia" (only available rooms, only when N > 0), the H1 from the
// kost profile, and one short paragraph. From 768 px a white "Mulai dari" card
// shows the lowest monthly price of the available real rooms (Q1; computed by
// the page with startingMonthlyPrice, absent when there is none), and the
// electricity fact is a white card. Below 768 px the right side is not shown:
// the price waits for the bottom bar (Task 10) and the electricity fact is an
// item of "Kenapa di sini" (Task 8, design.md 6.2 [asumsi] (d), which also
// moved the FAQ link of kost-faq R3.4 to the home questions). The
// electricity card sits above the price card (every frame; Task 16). From
// 1280 px a white circle illustration fills the right side; at 1024-1279 px
// the two cards stand alone at the right (Figma 72:533; design.md 9.5 (c)). Circles and icons are
// decorative (aria-hidden). The banner holds no button: the one filled button
// of the screen belongs to the search card and the bottom bar (design.md 5).
//
// public-refresh revision 1 still holds (R1.3): the page reads the rooms and
// the kost profile together before it sends any HTML and passes them in, so
// every value is in the first HTML with its final value. No Suspense, no
// fallback, and no space kept for content that comes later.

export const HERO_TITLE_CLASS =
  "text-[30px] leading-[38px] font-bold tracking-[-0.6px] text-balance text-surface lg:text-[48px] lg:leading-[58px] lg:tracking-[-1px]";

export type CatalogHeroProps = {
  // null when the rooms could not be read (R5.5: no pill and no price).
  rooms: PublicRoom[] | null;
  kostFacts: PublicKostFacts;
  // startingMonthlyPrice(rooms): null leaves the price card out (R6.5).
  startingPrice: number | null;
  className?: string;
};

export function CatalogHero({ rooms, kostFacts, startingPrice, className }: CatalogHeroProps) {
  const availableCount = (rooms ?? []).filter((room) => shownStatus(room.status) === "available").length;
  const showElectricity = kostFacts.electricityIncluded;
  const showPrice = startingPrice !== null;

  return (
    <section aria-labelledby="catalog-hero-title" data-testid="catalog-hero" className={className}>
      <div
        data-testid="hero-banner"
        className="relative overflow-hidden rounded-3xl bg-primary px-5 pt-6 pb-16 md:grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-center md:gap-x-8 md:px-8 md:pt-9 md:pb-16 lg:rounded-[32px] lg:px-12 lg:pt-12 lg:pb-[104px]"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-12 h-44 w-44 rounded-full bg-surface/10"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-1/3 h-32 w-32 rounded-full bg-surface/5"
        />

        <div className="on-primary relative space-y-3">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface/15 text-surface lg:hidden"
          >
            <HomeIcon className="h-7 w-7" />
          </span>
          {availableCount > 0 && (
            <p data-testid="hero-chip-available" className={ACCENT_ON_PRIMARY_PILL}>
              <CheckIcon className="h-4 w-4 shrink-0" />
              <span>
                {`${availableCount} kamar tersedia`}
                <span className="hidden lg:inline"> sekarang</span>
              </span>
            </p>
          )}
          <h1 id="catalog-hero-title" className={HERO_TITLE_CLASS}>
            {heroTitle(kostFacts.gender)}
          </h1>
          <p className="max-w-[44ch] text-[13px] leading-5 text-surface md:text-[15px] md:leading-6">
            {HERO_DESCRIPTION}
          </p>
        </div>

        {(showPrice || showElectricity) && (
          <div data-testid="hero-facts" className="relative hidden md:block">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 right-0 hidden h-60 w-60 -translate-y-1/2 items-center justify-center rounded-full bg-surface/15 text-surface xl:flex"
            >
              <HousesIcon className="h-24 w-24" />
            </span>
            <div className="relative flex flex-col gap-3 lg:ml-auto lg:max-w-[240px] xl:ml-0 xl:pt-4">
              {showElectricity && (
                <div
                  data-testid="hero-fact-electricity"
                  className="flex items-start gap-3 rounded-2xl bg-surface px-4 py-3 text-ink shadow-card"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
                  >
                    <BoltIcon className="h-5 w-5" />
                  </span>
                  <span className="flex flex-col items-start">
                    <span className="text-[15px] leading-[22px] font-semibold">{ELECTRICITY_FACT_TEXT}</span>
                    <Link
                      href={FAQ_PUBLIC_ROUTE}
                      data-testid="hero-electricity-faq-link"
                      className="inline-flex min-h-11 items-center text-[13px] font-medium text-primary-strong underline underline-offset-4 transition-colors hover:decoration-2"
                    >
                      {FAQ_PUBLIC_LINK_LABEL}
                    </Link>
                  </span>
                </div>
              )}
              {showPrice && (
                <p
                  data-testid="hero-starting-price"
                  className="hidden flex-col rounded-2xl bg-surface px-4 py-3 shadow-card md:flex"
                >
                  <span className="text-[12px] leading-4 font-medium text-ink-3">{STARTING_PRICE_LABEL}</span>
                  <span className="flex items-baseline gap-1">
                    <span className="text-[20px] leading-7 font-bold tracking-[-0.2px] text-primary">
                      {formatRupiah(startingPrice)}
                    </span>
                    <span className="text-[12px] leading-4 font-medium text-ink-3">{STARTING_PRICE_UNIT}</span>
                  </span>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
