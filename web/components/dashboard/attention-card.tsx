import Link from "next/link";
import { BedIcon, ChevronRightIcon, ClockIcon, InfoIcon, MessageIcon, ShareIcon, SlidersIcon } from "@/components/ui/icons";
import { RoomCode, TextWithRoomCode } from "@/components/ui/room-code";
import {
  ATTENTION_DETAILS_LABEL,
  ATTENTION_NONE_TEXT,
  ATTENTION_TITLE,
  DRAFT_LABEL,
  SIMULATED_LABEL,
  type AttentionItem,
  type AttentionKind,
} from "@/lib/panel-attention";

// panel-figma-v4 R8 (K7, Q3; Figma 28:48 and 29:278): the "Perlu perhatian"
// card of the dashboard. It only shows the items buildAttentionItems gave it,
// in that order. Every item is one link of at least 44 px to the page that
// fixes it, with a decorative icon in a soft box, its text, its small note,
// and a chevron. The yellow count badge has ink text (R3.5) and counts the
// items shown (R8.6); it is on the dashboard only, never in the navigation.
// Item (3) carries the rooms behind a <details> "Lihat rincian" (Q3), which
// works without JavaScript.

const ICONS: Record<AttentionKind, typeof ClockIcon> = {
  "expired-date": ClockIcon,
  maintenance: SlidersIcon,
  "rooms-to-finish": BedIcon,
  "faq-draft": MessageIcon,
  "official-date": ClockIcon,
  share: ShareIcon,
  simulated: InfoIcon,
};

const LABEL_CLASS =
  "inline-flex items-center rounded-full border border-control-line px-2 py-0.5 text-[12px] leading-4 font-semibold text-ink-2";

function AttentionRow({ item }: { item: AttentionItem }) {
  const Icon = ICONS[item.kind];
  return (
    <Link
      href={item.href}
      prefetch={item.prefetch}
      data-testid="attention-item"
      data-kind={item.kind}
      data-failed={item.failed ? "true" : undefined}
      className="flex min-h-14 items-center gap-3 rounded-xl py-2 hover:bg-page"
    >
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
          item.failed ? "bg-error-bg text-error-ink" : "bg-primary-soft text-primary-strong"
        }`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={`text-[15px] leading-[22px] font-medium ${item.failed ? "text-error-ink" : "text-ink"}`}>
            <TextWithRoomCode text={item.text} code={item.code} longClass="text-[13px]" />
          </span>
          {item.simulated && <span className={LABEL_CLASS}>{SIMULATED_LABEL}</span>}
        </span>
        <span className="block text-[13px] leading-[18px] text-ink-2">{item.note}</span>
      </span>
      <ChevronRightIcon className="h-4 w-4 shrink-0 text-ink-3" />
    </Link>
  );
}

export function AttentionCard({ items }: { items: readonly AttentionItem[] }) {
  return (
    <section
      aria-labelledby="attention-title"
      data-testid="attention-card"
      className="rounded-2xl border border-card-line bg-surface p-4 lg:p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="attention-title" className="text-[18px] leading-[26px] font-semibold text-ink">
          {ATTENTION_TITLE}
        </h2>
        {items.length > 0 && (
          <span
            data-testid="attention-count"
            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-2 text-[12px] leading-4 font-semibold text-ink"
          >
            {items.length}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p data-testid="attention-none" className="mt-3 text-[15px] leading-6 text-ink">
          {ATTENTION_NONE_TEXT}
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {items.map((item, index) => (
            <li key={`${item.kind}-${index}`}>
              <AttentionRow item={item} />
              {item.details && item.details.length > 0 && (
                <details data-testid="attention-details" className="group ml-[52px]">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[14px] font-semibold text-primary hover:text-primary-strong [&::-webkit-details-marker]:hidden">
                    {ATTENTION_DETAILS_LABEL}
                    <ChevronRightIcon className="h-4 w-4 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
                  </summary>
                  <ul className="divide-y divide-card-line">
                    {item.details.map((detail) => (
                      <li key={detail.code}>
                        {/* Not prefetched: a prefetch of a room's edit page
                            wrote its shell with the room code to the route
                            cache on disk (catalog-reach R10). */}
                        <Link
                          href={detail.href}
                          prefetch={false}
                          data-testid="attention-detail"
                          data-code={detail.code}
                          className="flex min-h-11 flex-col justify-center py-2 hover:text-primary-strong"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="text-[15px] font-semibold text-primary underline underline-offset-4">
                              Kamar <RoomCode code={detail.code} longClass="text-[13px]" />
                            </span>
                            {detail.isDraft && (
                              <span data-testid="attention-detail-draft" className={`${LABEL_CLASS} border-dashed`}>
                                {DRAFT_LABEL}
                              </span>
                            )}
                          </span>
                          <span className="text-[13px] text-ink-2">{detail.text}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
