import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import {
  FAQ_PUBLIC_EMPTY_MESSAGE,
  FAQ_PUBLIC_TITLE,
  groupFaqByTopic,
  type PublicFaqEntry,
} from "@/lib/schemas/faq";
import type { SiteInfo } from "@/lib/server/site";
import { AskManagerLink } from "./ask-manager-link";
import { ASK_MANAGER_ANCHOR } from "./catalog-header";

// Server-rendered public view for /biaya-dan-aturan (spec kost-faq R3).
// Follows docs/tampilan.md: mobile-first 360 px, tablet max 960 px, desktop
// max 1200 px with sticky topic navigation and readable max-w-[70ch] answers,
// zero new color tokens, pb-24 space clear of floating chatbot launcher.

export const FAQ_PUBLIC_SUBTITLE =
  "Ringkasan aturan umum, jadwal survei, dan ketentuan kost yang sudah diverifikasi pengelola.";
export const FAQ_PUBLIC_VERIFIED_NOTE =
  "Informasi di halaman ini diisi dan diverifikasi pengelola Kost Umik Susi. Untuk hal yang belum tercantum, tanyakan langsung lewat WhatsApp.";

type Props = {
  entries: readonly PublicFaqEntry[];
  site: SiteInfo;
};

export function PublicFaqView({ entries, site }: Props) {
  const groups = groupFaqByTopic(entries);

  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="space-y-3">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent transition-colors hover:text-accent-hover"
        >
          <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
          Kembali ke katalog kamar
        </Link>

        <header className="space-y-2">
          <p className="text-[13px] font-bold text-accent">Informasi umum · {site.name}</p>
          <h1 className="text-[26px] leading-tight font-extrabold text-ink md:text-[32px]">
            {FAQ_PUBLIC_TITLE}
          </h1>
          <p className="max-w-[70ch] text-[15px] leading-relaxed text-ink-2">{FAQ_PUBLIC_SUBTITLE}</p>
        </header>
      </div>

      {groups.length === 0 ? (
        <section
          data-testid="public-faq-empty"
          className="space-y-4 rounded-2xl border border-card-line bg-surface p-5"
        >
          <p className="max-w-[70ch] text-[15px] text-ink">{FAQ_PUBLIC_EMPTY_MESSAGE}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-control-line bg-surface px-4 text-sm font-semibold text-ink hover:border-ink"
            >
              Lihat katalog kamar
            </Link>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Topic jump navigation */}
          <nav
            aria-label="Daftar topik"
            data-testid="faq-topic-nav"
            className="rounded-2xl border border-card-line bg-surface p-4 lg:sticky lg:top-6"
          >
            <p className="text-xs font-bold tracking-wide text-ink-3 uppercase">Topik ({groups.length})</p>
            <ul className="mt-2.5 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {groups.map((group) => (
                <li key={group.topic}>
                  <a
                    href={`#topik-${group.topic}`}
                    className="inline-flex min-h-11 items-center rounded-xl border border-card-line bg-page px-3 text-sm font-semibold text-ink transition-colors hover:border-accent hover:text-accent lg:w-full lg:border-0 lg:bg-transparent lg:px-2"
                  >
                    {group.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Grouped FAQ sections */}
          <div className="space-y-5">
            {groups.map((group) => (
              <section
                key={group.topic}
                id={`topik-${group.topic}`}
                aria-labelledby={`heading-${group.topic}`}
                data-testid="faq-topic-group"
                data-topic={group.topic}
                className="scroll-mt-20 space-y-3 rounded-2xl border border-card-line bg-surface p-4 md:p-5"
              >
                <h2 id={`heading-${group.topic}`} className="text-lg font-extrabold text-ink">
                  {group.label}
                </h2>
                <dl className="divide-y divide-card-line">
                  {group.entries.map((entry) => (
                    <div
                      key={entry.id}
                      data-testid="public-faq-entry"
                      className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <dt className="text-[15px] font-bold text-ink">{entry.question}</dt>
                      <dd className="max-w-[70ch] text-[15px] leading-relaxed text-ink-2">{entry.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            <p className="max-w-[70ch] text-[13px] text-ink-3">{FAQ_PUBLIC_VERIFIED_NOTE}</p>
          </div>
        </div>
      )}

      <section
        id={ASK_MANAGER_ANCHOR}
        aria-labelledby="faq-ask-title"
        className="flex flex-col gap-4 rounded-2xl border border-card-line bg-surface p-5 md:flex-row md:items-center md:justify-between"
      >
        <div className="space-y-1">
          <h2 id="faq-ask-title" className="text-lg font-extrabold text-ink">
            Masih ada pertanyaan lain?
          </h2>
          <p className="max-w-[70ch] text-[15px] text-ink-2">
            Tanyakan langsung ke pengelola lewat WhatsApp atau cek daftar kamar yang tersedia di katalog.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} />
          <Link
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border border-control-line bg-surface px-4 text-sm font-bold text-ink transition-colors hover:border-ink"
          >
            Lihat semua kamar
          </Link>
        </div>
      </section>
    </div>
  );
}
