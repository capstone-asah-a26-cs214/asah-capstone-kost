import Link from "next/link";
import { ArrowRightIcon, BoltIcon } from "@/components/ui/icons";
import { type KostFact, pickKostFacts, ROOM_FACT_TOPICS } from "@/lib/kost-facts";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { readCatalogFaqEntries } from "@/lib/server/catalog-page";
import { loadPublicKostFacts } from "@/lib/server/public-kost-facts";
import { KOST_FACT_ICONS } from "./kost-facts";

// "Yang perlu diketahui" on a room page (public-figma-v4 R10, R14.2; design.md
// 6.5 [asumsi Task 11] (b), 7.2; Figma 25:209). The facts come only from the
// public kost profile (electricity) and verified, active FAQ entries, one per
// topic in the order electricity, deposit, payment (moving in mid-month),
// sharing a room. Payment and sharing show only with a verified entry
// (R10.4); no fact is written here. The section ends with the link to
// /biaya-dan-aturan when there is a public entry (R10.6, kost-faq R3.4, testid
// room-faq-link). With entries but no item, only that link is rendered. When
// the FAQ could not be read, nothing is rendered and the page stays (R10.7).
// It has its own Suspense boundary, so the room itself never waits for it.

export const ROOM_KNOW_TITLE = "Yang perlu diketahui";
export const ROOM_KNOW_MORE_LABEL = "Lihat semua biaya & aturan";

type ViewProps = { facts: readonly KostFact[]; linkShown: boolean; className?: string };

function MoreLink() {
  return (
    <Link
      href={FAQ_PUBLIC_ROUTE}
      data-testid="room-faq-link"
      className="inline-flex min-h-11 items-center gap-1.5 text-[14px] leading-5 font-semibold text-primary-strong underline underline-offset-4 transition-colors hover:decoration-2"
    >
      <span>{ROOM_KNOW_MORE_LABEL}</span>
      <ArrowRightIcon className="h-4 w-4 shrink-0" />
    </Link>
  );
}

export function RoomKnowView({ facts, linkShown, className = "" }: ViewProps) {
  if (facts.length === 0) {
    return linkShown ? (
      <div className={className}>
        <MoreLink />
      </div>
    ) : null;
  }
  return (
    <section data-testid="room-know" aria-labelledby="room-know-title" className={`space-y-3 ${className}`}>
      <h2 id="room-know-title" className="text-[18px] leading-[26px] font-semibold text-ink">
        {ROOM_KNOW_TITLE}
      </h2>
      <ul className="space-y-3">
        {facts.map((fact) => {
          const Icon = KOST_FACT_ICONS[fact.topic] ?? BoltIcon;
          return (
            <li key={fact.topic} data-testid="room-know-item" data-topic={fact.topic} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] leading-[22px] font-semibold break-words text-ink">{fact.title}</span>
                {fact.body !== "" && <span className="text-[13px] leading-5 break-words text-ink-3">{fact.body}</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {linkShown && <MoreLink />}
    </section>
  );
}

export async function RoomKnowSection({ className }: { className?: string }) {
  const [profile, entries] = await Promise.all([loadPublicKostFacts(), readCatalogFaqEntries()]);
  if (entries === null) return null;
  const facts = pickKostFacts(ROOM_FACT_TOPICS, entries, profile.electricityIncluded);
  return <RoomKnowView facts={facts} linkShown={entries.length > 0} className={className} />;
}
