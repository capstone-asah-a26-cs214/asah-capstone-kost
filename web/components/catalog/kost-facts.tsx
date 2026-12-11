import type { ComponentType } from "react";
import { BanknoteIcon, BoltIcon, ClockIcon, LockIcon, UserIcon } from "@/components/ui/icons";
import type { KostFact } from "@/lib/kost-facts";
import type { FaqTopic } from "@/lib/schemas/faq";

// "Kenapa di sini" on / (public-figma-v4 R10; design.md 6.2, 7.2; Figma 24:250
// on a phone, 25:610 on a desktop). The facts come from pickKostFacts: the
// public kost profile and verified, active FAQ entries only. Nothing is
// rendered when there is no fact (R10.3) or when the FAQ could not be read
// (the page passes no facts then, R10.7). Icons are fixed per topic and
// decorative.

export const KOST_FACTS_TITLE = "Kenapa di sini";

// Shared with "Yang perlu diketahui" on a room page (room-know.tsx).
export const KOST_FACT_ICONS: Partial<Record<FaqTopic, ComponentType<{ className?: string }>>> = {
  jaminan: BanknoteIcon,
  jam_malam: ClockIcon,
  listrik: BoltIcon,
  keamanan: LockIcon,
  pembayaran: ClockIcon,
  sekamar_berdua: UserIcon,
};

export function KostFacts({ facts, className = "" }: { facts: readonly KostFact[]; className?: string }) {
  if (facts.length === 0) return null;
  return (
    <section data-testid="kost-facts" aria-labelledby="kost-facts-title" className={`space-y-3 ${className}`}>
      <h2 id="kost-facts-title" className="text-[20px] leading-7 font-semibold text-ink">
        {KOST_FACTS_TITLE}
      </h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-1">
        {facts.map((fact) => {
          const Icon = KOST_FACT_ICONS[fact.topic] ?? BoltIcon;
          return (
            <li
              key={fact.topic}
              data-testid="kost-fact"
              data-topic={fact.topic}
              className="flex flex-col gap-2 rounded-2xl border border-card-line bg-surface p-3.5 shadow-card lg:flex-row lg:items-start lg:gap-3 lg:p-4"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong lg:h-[42px] lg:w-[42px]"
              >
                <Icon className="h-5 w-5" />
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-[15px] leading-[22px] font-semibold break-words text-ink">{fact.title}</span>
                {fact.body !== "" && (
                  <span className="text-[12px] leading-4 break-words text-ink-3 lg:text-[13px] lg:leading-5">{fact.body}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
