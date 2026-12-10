import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRightIcon,
  BanknoteIcon,
  BoltIcon,
  ClockIcon,
  EyeIcon,
  HomeIcon,
  HousesIcon,
  InfoIcon,
  LockIcon,
  MapPinIcon,
  MessageIcon,
  StarIcon,
} from "@/components/ui/icons";
import {
  FAQ_PUBLIC_EMPTY_MESSAGE,
  FAQ_PUBLIC_TITLE,
  groupFaqByTopic,
  type FaqTopic,
  type PublicFaqEntry,
} from "@/lib/schemas/faq";
import type { SiteInfo } from "@/lib/server/site";
import { AskManagerLink } from "./ask-manager-link";

// The FAQ page owns the "Tanya pengelola" anchor (public-figma-v4 Task 10
// removed the ask block of /).
export const ASK_MANAGER_ANCHOR = "tanya-pengelola";

// Server-rendered public view for /biaya-dan-aturan (spec kost-faq R3;
// public-redesign R8, design.md 6.6):
// - "Kembali ke katalog kamar" as an ink underlined link, then a compact navy
//   sign board with "Informasi umum, {kost}" (PD8: a comma, not a middle dot),
//   the H1, and the subtitle in light text.
// - The topic navigation: outlined (`control-line`) links of at least 44 px
//   that wrap on a phone, and a sticky 260 px left column from 1024 px.
// - Each topic is a white panel headed by a navy pictogram and the topic name,
//   with the same questions and answers (answers at most 70ch wide).
// - "Masih ada pertanyaan lain?": one yellow "Tanya pengelola" and one outlined
//   "Lihat semua kamar"; the only accent fill on that screen (R8.4).
// The content, the topic order, and every text stay as they were. The page
// keeps pb-24 in its <main> for the floating chat launcher, and no footer.

export const FAQ_PUBLIC_SUBTITLE =
  "Ringkasan aturan umum, jadwal survei, dan ketentuan kost yang sudah diverifikasi pengelola.";
export const FAQ_PUBLIC_VERIFIED_NOTE =
  "Informasi di halaman ini diisi dan diverifikasi pengelola Kost Umik Susi. Untuk hal yang belum tercantum, tanyakan langsung lewat WhatsApp.";

const PICTOGRAM_ICON = "h-5 w-5";

// One decorative pictogram per topic; a topic without a fitting drawing takes
// the info circle. The topic name next to it is what screen readers read.
const TOPIC_ICONS: Record<FaqTopic, ReactNode> = {
  jenis_kost: <HousesIcon className={PICTOGRAM_ICON} />,
  sekamar_berdua: <HomeIcon className={PICTOGRAM_ICON} />,
  jam_malam: <ClockIcon className={PICTOGRAM_ICON} />,
  tamu: <HomeIcon className={PICTOGRAM_ICON} />,
  merokok: <InfoIcon className={PICTOGRAM_ICON} />,
  hewan: <InfoIcon className={PICTOGRAM_ICON} />,
  survei: <EyeIcon className={PICTOGRAM_ICON} />,
  akses: <MapPinIcon className={PICTOGRAM_ICON} />,
  pembayaran: <BanknoteIcon className={PICTOGRAM_ICON} />,
  jaminan: <BanknoteIcon className={PICTOGRAM_ICON} />,
  fasilitas: <StarIcon className={PICTOGRAM_ICON} />,
  keamanan: <LockIcon className={PICTOGRAM_ICON} />,
  layanan: <MessageIcon className={PICTOGRAM_ICON} />,
  listrik: <BoltIcon className={PICTOGRAM_ICON} />,
  lainnya: <InfoIcon className={PICTOGRAM_ICON} />,
};

const OUTLINED_BUTTON =
  "inline-flex min-h-12 items-center justify-center rounded-md border-2 border-control-line bg-surface px-4 text-[15px] font-bold text-ink transition-colors hover:border-ink";

// A 36 px navy pictogram box before a panel heading (PD1).
function Pictogram({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      data-testid="faq-pictogram"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sign text-surface"
    >
      {children}
    </span>
  );
}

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
          className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
        >
          <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
          Kembali ke katalog kamar
        </Link>

        <header
          data-testid="faq-sign-board"
          className="on-sign -mx-5 space-y-2 bg-sign px-5 pt-6 pb-7 md:mx-0 md:rounded-xl md:px-8 md:pt-8 md:pb-9"
        >
          <p data-testid="faq-board-label" className="text-[14px] font-bold text-sign-ink-2">
            Informasi umum, {site.name}
          </p>
          <h1 className="text-[28px] leading-tight font-bold text-balance text-surface md:text-[34px]">
            {FAQ_PUBLIC_TITLE}
          </h1>
          <p className="max-w-[60ch] text-[16px] leading-relaxed text-sign-ink-2">{FAQ_PUBLIC_SUBTITLE}</p>
        </header>
      </div>

      {groups.length === 0 ? (
        <section data-testid="public-faq-empty" className="space-y-4 rounded-xl border border-card-line bg-surface p-5">
          <p className="max-w-[70ch] text-[16px] text-ink">{FAQ_PUBLIC_EMPTY_MESSAGE}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className={OUTLINED_BUTTON}>
              Lihat katalog kamar
            </Link>
          </div>
        </section>
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Topic jump navigation: wrapping outlined links; a sticky left column on Desktop */}
          <nav aria-label="Daftar topik" data-testid="faq-topic-nav" className="lg:sticky lg:top-6">
            <p className="text-[13px] font-bold tracking-wide text-ink-3 uppercase">Topik ({groups.length})</p>
            <ul className="mt-2.5 flex flex-wrap gap-2 lg:flex-col">
              {groups.map((group) => (
                <li key={group.topic}>
                  <a
                    href={`#topik-${group.topic}`}
                    data-testid="faq-topic-link"
                    className="inline-flex min-h-11 items-center rounded-md border border-control-line bg-surface px-3 text-[15px] font-bold text-ink transition-colors hover:border-ink lg:w-full"
                  >
                    {group.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Grouped FAQ panels */}
          <div className="space-y-5">
            {groups.map((group) => (
              <section
                key={group.topic}
                id={`topik-${group.topic}`}
                aria-labelledby={`heading-${group.topic}`}
                data-testid="faq-topic-group"
                data-topic={group.topic}
                className="md:scroll-mt-20 space-y-3 rounded-xl border border-card-line bg-surface p-4 md:p-5"
              >
                <h2 id={`heading-${group.topic}`} className="flex items-center gap-3 text-lg font-bold text-ink">
                  <Pictogram>{TOPIC_ICONS[group.topic]}</Pictogram>
                  {group.label}
                </h2>
                <dl className="divide-y divide-card-line">
                  {group.entries.map((entry) => (
                    <div
                      key={entry.id}
                      data-testid="public-faq-entry"
                      className="space-y-1.5 py-3 first:pt-0 last:pb-0"
                    >
                      <dt className="max-w-[70ch] text-[16px] font-bold text-ink">{entry.question}</dt>
                      <dd className="max-w-[70ch] text-[16px] leading-relaxed text-ink-2">{entry.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            <p className="max-w-[70ch] text-[14px] text-ink-3">{FAQ_PUBLIC_VERIFIED_NOTE}</p>
          </div>
        </div>
      )}

      <section
        id={ASK_MANAGER_ANCHOR}
        aria-labelledby="faq-ask-title"
        className="flex flex-col gap-4 rounded-xl border border-card-line bg-surface p-5 md:flex-row md:items-center md:justify-between"
      >
        <div className="space-y-1">
          <h2 id="faq-ask-title" className="flex items-center gap-3 text-lg font-bold text-ink">
            <Pictogram>
              <MessageIcon className={PICTOGRAM_ICON} />
            </Pictogram>
            Masih ada pertanyaan lain?
          </h2>
          <p className="max-w-[70ch] text-[16px] text-ink-2">
            Tanyakan langsung ke pengelola lewat WhatsApp atau cek daftar kamar yang tersedia di katalog.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} />
          <Link href="/" className={OUTLINED_BUTTON}>
            Lihat semua kamar
          </Link>
        </div>
      </section>
    </div>
  );
}
