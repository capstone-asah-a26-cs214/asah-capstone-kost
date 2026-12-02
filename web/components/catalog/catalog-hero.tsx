import { connection } from "next/server";
import { Suspense } from "react";
import { MessageIcon } from "@/components/ui/icons";
import { shownStatus } from "@/lib/room-format";
import { loadPublicRooms } from "@/lib/server/catalog-page";
import { AppError } from "@/lib/server/errors";
import { getSiteInfo } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { ASK_MANAGER_ANCHOR, ROOMS_ANCHOR } from "./catalog-header";
import { PublicFaqLink } from "./public-faq-link";

// Opening section of the public catalogue / (spec responsive-public R1.2,
// RP10): eyebrow, H1, concise intro paragraph, chips derived strictly from real
// public catalogue rooms (never invented), and desktop/tablet primary actions.

export const HERO_EYEBROW = "Kost dekat kampus UPN · Surabaya";
export const HERO_TITLE = "Lihat kamar, harga, dan statusnya sebelum datang.";
export const HERO_DESCRIPTION =
  "Cek foto, tarif bulanan, fasilitas, dan status ketersediaan setiap kamar sebelum datang atau menghubungi pengelola.";

export function CatalogHero({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="catalog-hero-title"
      data-testid="catalog-hero"
      className={`space-y-4${className ? ` ${className}` : ""}`}
    >
      <div className="space-y-2.5">
        <p className="text-[13px] font-bold text-accent">{HERO_EYEBROW}</p>
        <h1
          id="catalog-hero-title"
          className="text-[26px] leading-tight font-extrabold text-ink md:text-[32px] lg:text-[36px]"
        >
          {HERO_TITLE}
        </h1>
        <p className="max-w-[70ch] text-[15px] leading-relaxed text-ink-2">{HERO_DESCRIPTION}</p>
      </div>

      <Suspense fallback={null}>
        <CatalogHeroChips />
      </Suspense>

      <Suspense fallback={null}>
        <CatalogHeroCtas />
      </Suspense>

      <Suspense fallback={null}>
        <PublicFaqLink variant="catalog" />
      </Suspense>
    </section>
  );
}

async function CatalogHeroChips() {
  let rooms;
  try {
    rooms = await loadPublicRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return null;
    throw error;
  }
  if (rooms.length === 0) return null;

  const availableCount = rooms.filter((room) => shownStatus(room.status) === "available").length;
  const hasAc = rooms.some((room) => room.hasAc);
  const hasFront = rooms.some((room) => room.houseLocation === "front");
  const hasBack = rooms.some((room) => room.houseLocation === "back");

  if (availableCount === 0 && !hasAc && !(hasFront && hasBack)) return null;

  return (
    <ul aria-label="Ringkasan katalog" data-testid="hero-chips" className="flex flex-wrap gap-2">
      {availableCount > 0 && (
        <li
          data-testid="hero-chip-available"
          className="inline-flex items-center rounded-full bg-available-bg px-3 py-1.5 text-[13px] font-bold text-available-ink"
        >
          {availableCount} kamar tersedia
        </li>
      )}
      {hasAc && (
        <li
          data-testid="hero-chip-ac"
          className="inline-flex items-center rounded-full border border-card-line bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink-2"
        >
          Ada kamar ber-AC
        </li>
      )}
      {hasFront && hasBack && (
        <li
          data-testid="hero-chip-houses"
          className="inline-flex items-center rounded-full border border-card-line bg-surface px-3 py-1.5 text-[13px] font-semibold text-ink-2"
        >
          Rumah depan &amp; belakang
        </li>
      )}
    </ul>
  );
}

async function CatalogHeroCtas() {
  await connection();
  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  return (
    <div className="hidden flex-wrap items-center gap-3 pt-1 md:flex">
      <a
        href={`/?tersedia=1#${ROOMS_ANCHOR}`}
        data-testid="hero-available-cta"
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-accent px-5 text-base font-bold text-surface transition-colors hover:bg-accent-hover"
      >
        Lihat kamar tersedia
      </a>
      {waUrl ? (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="hero-whatsapp-cta"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-5 text-base font-semibold text-ink transition-colors hover:border-ink"
        >
          <MessageIcon className="h-5 w-5 shrink-0 text-accent" />
          Tanya pengelola
        </a>
      ) : (
        <a
          href={`#${ASK_MANAGER_ANCHOR}`}
          data-testid="hero-whatsapp-fallback"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-control-line bg-surface px-5 text-base font-semibold text-ink transition-colors hover:border-ink"
        >
          <MessageIcon className="h-5 w-5 shrink-0 text-accent" />
          Tanya pengelola
        </a>
      )}
    </div>
  );
}
