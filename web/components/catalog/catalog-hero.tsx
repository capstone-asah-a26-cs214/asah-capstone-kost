import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckIcon, MessageIcon } from "@/components/ui/icons";
import {
  ELECTRICITY_FACT_TEXT,
  HERO_CTA_ALL,
  HERO_CTA_AVAILABLE,
  HERO_DESCRIPTION,
  HERO_TITLE_GENERAL,
  heroTitle,
} from "@/lib/catalog-hero-text";
import { shownStatus } from "@/lib/room-format";
import { FAQ_PUBLIC_LINK_LABEL, FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { loadPublicRooms } from "@/lib/server/catalog-page";
import { AppError } from "@/lib/server/errors";
import { loadPublicKostFacts } from "@/lib/server/public-kost-facts";
import type { PublicRoom } from "@/lib/server/rooms";
import { getSiteInfo } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { ASK_MANAGER_ANCHOR, ROOMS_ANCHOR } from "./catalog-header";
import { HeroHouses } from "./hero-houses";
import { PublicFaqLink } from "./public-faq-link";

// Opening of the public catalogue / (spec public-refresh R1, R3, R4;
// design.md 4, 6, 9). Three layers:
// - back: the Langit field with the two-house drawing (aria-hidden), the one
//   element that moves while scrolling;
// - middle: H1 from the kost profile, one short paragraph, and the list of
//   facts taken only from the catalogue rooms and the profile;
// - front: one primary button with the front-layer shadow.
//
// Layout of the back layer: below 1024 px the Langit field is the box of the
// title block, and the drawing sits under the paragraph. From 1024 px the
// title block becomes static, so the field and the drawing are placed against
// the whole opening (lg:relative) and reach under the Lokasi card in the next
// grid column, which covers part of the drawing (R3.6). Text keeps clear of the
// drawing (R3.3).
//
// The H1 has its own Suspense boundary whose fallback is the general title in
// the same box (R1.1a); both titles take two lines at every size. The buttons
// and the facts share one boundary. Its fallback already shows "Lihat semua
// kamar" in the same place and keeps the height of the facts (R1.7, R1.9).
// The primary button comes before the facts, so the space kept for a shorter
// list falls below the opening rather than between the facts and the button
// (design.md 9, revised during task 3).

// Width of the buttons and facts from 1024 px, leaving room for the drawing
// at the bottom right of the opening. The title and paragraph sit above it.
const TEXT_COLUMN = "lg:max-w-[calc(100%-144px)] xl:max-w-[calc(100%-192px)]";

// R1.9: room kept for the facts while they load, equal to the tallest content
// (all four facts; without the electricity fact the FAQ link of kost-faq
// R3.4 fits in the same room). Measured in e2e/public-refresh.spec.ts.
const FACTS_BOX = "min-h-[166px]";

const PRIMARY_CTA =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-5 text-base font-bold text-surface shadow-front transition-colors hover:bg-accent-hover md:w-auto";

const SECONDARY_CTA =
  "hidden min-h-12 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-5 text-base font-semibold text-ink transition-colors hover:border-ink md:inline-flex";

export const HERO_TITLE_CLASS =
  "min-h-[2lh] text-[30px] leading-[1.1] font-extrabold tracking-[-0.02em] text-balance text-ink md:text-[40px] xl:text-[46px]";

export function CatalogHero({ className }: { className?: string }) {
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
          <Suspense fallback={<HeroTitle title={HERO_TITLE_GENERAL} />}>
            <ProfileHeroTitle />
          </Suspense>
          <p className="max-w-[60ch] text-[15px] leading-relaxed text-ink-2">{HERO_DESCRIPTION}</p>
        </div>
      </div>

      <div className={`relative mt-5 space-y-5 ${TEXT_COLUMN}`}>
        <Suspense fallback={<HeroFactsFallback />}>
          <HeroFacts />
        </Suspense>
      </div>
    </section>
  );
}

function HeroTitle({ title }: { title: string }) {
  return (
    <h1 id="catalog-hero-title" className={HERO_TITLE_CLASS}>
      {title}
    </h1>
  );
}

async function ProfileHeroTitle() {
  const facts = await loadPublicKostFacts();
  return <HeroTitle title={heroTitle(facts.gender)} />;
}

function HeroFactsFallback() {
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <a href={`#${ROOMS_ANCHOR}`} data-testid="hero-available-cta" className={PRIMARY_CTA}>
          {HERO_CTA_ALL}
        </a>
      </div>
      <div className={FACTS_BOX} />
    </>
  );
}

// null when the rooms could not be read (R1.7: "Lihat semua kamar").
async function readRooms(): Promise<PublicRoom[] | null> {
  try {
    return await loadPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return null;
    throw error;
  }
}

async function HeroFacts() {
  await connection();
  const [rooms, kostFacts] = await Promise.all([readRooms(), loadPublicKostFacts()]);
  const list = rooms ?? [];
  const availableCount = list.filter((room) => shownStatus(room.status) === "available").length;
  const hasAc = list.some((room) => room.hasAc);
  const hasFront = list.some((room) => room.houseLocation === "front");
  const hasBack = list.some((room) => room.houseLocation === "back");
  const showElectricity = kostFacts.electricityIncluded;
  const hasFacts = availableCount > 0 || showElectricity || hasAc || (hasFront && hasBack);

  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);

  return (
    <>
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
        {waUrl ? (
          <a
            href={waUrl}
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

      <div className={FACTS_BOX}>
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
                    className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent underline underline-offset-4 transition-colors hover:text-accent-hover"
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
        {/* R1.2a: the electricity fact already carries the one link to
            /biaya-dan-aturan; otherwise the FAQ link of kost-faq R3.4 stays. */}
        {!showElectricity && <PublicFaqLink variant="catalog" />}
      </div>
    </>
  );
}

const FACT_ROW = "flex items-start gap-2 text-[15px] leading-[22px] font-semibold text-ink-2";

function FactDot() {
  return <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-ink-3" />;
}
