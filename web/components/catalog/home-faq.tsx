import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "@/components/ui/icons";
import { FAQ_PUBLIC_ROUTE, type PublicFaqEntry } from "@/lib/schemas/faq";

// Questions on / (public-figma-v4 R11; design.md 6.2, Figma 24:310): the
// first verified, active FAQ entries in the order of /biaya-dan-aturan, as
// native <details> rows, so they open without JavaScript (R11.3). Three on a
// phone and a tablet, five from 1024 px [asumsi Task 8 (a)]. The whole
// <summary> row is the target, at least 44 px high (R11.2); the plus box is
// decoration. "Lihat semua" keeps the testid of the kost-faq R3.4 link, which
// moved here from the banner. Nothing is rendered without entries or when
// the FAQ could not be read (the page passes null then, R11.4).

export const HOME_FAQ_TITLE = "Biaya & aturan";
export const HOME_FAQ_MORE_LABEL = "Lihat semua";
export const HOME_FAQ_PHONE_COUNT = 3;
export const HOME_FAQ_DESKTOP_COUNT = 5;

export function HomeFaq({ entries, className = "" }: { entries: readonly PublicFaqEntry[] | null; className?: string }) {
  if (entries === null || entries.length === 0) return null;
  const shown = entries.slice(0, HOME_FAQ_DESKTOP_COUNT);
  return (
    <section data-testid="home-faq" aria-labelledby="home-faq-title" className={`space-y-3 ${className}`} data-motion-section="">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="home-faq-title" className="text-[20px] leading-7 font-semibold text-ink">
          {HOME_FAQ_TITLE}
        </h2>
        <Link
          href={FAQ_PUBLIC_ROUTE}
          data-testid="catalog-faq-link"
          className="inline-flex min-h-11 items-center gap-1.5 text-[14px] leading-5 font-semibold text-primary-strong underline underline-offset-4 transition-colors hover:decoration-2"
        >
          <span>{HOME_FAQ_MORE_LABEL}</span>
          <ArrowRightIcon className="h-4 w-4 shrink-0" />
        </Link>
      </div>
      <ul className="motion-trail space-y-2.5">
        {shown.map((entry, at) => (
          <li key={entry.id} data-testid="home-faq-entry" className={at >= HOME_FAQ_PHONE_COUNT ? "hidden lg:block" : undefined}>
            <details name="home-faq" className="group rounded-2xl border border-card-line bg-surface shadow-card">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[14px] leading-5 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 break-words">{entry.question}</span>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-strong"
                >
                  <PlusIcon className="h-4 w-4 group-open:rotate-45" />
                </span>
              </summary>
              <p className="px-4 pb-4 text-[13px] leading-5 break-words text-ink-2">{entry.answer}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
