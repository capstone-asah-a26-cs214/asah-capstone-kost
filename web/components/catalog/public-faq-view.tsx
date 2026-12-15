import Link from "next/link";
import type { ReactNode } from "react";
import {
  BanknoteIcon,
  BoltIcon,
  ClockIcon,
  EyeIcon,
  GridIcon,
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
import { BackLink } from "./back-link";
import { publicButtonClass } from "./public-button";

// The FAQ page owns the "Tanya pengelola" anchor (public-figma-v4 Task 10
// removed the ask block of /).
export const ASK_MANAGER_ANCHOR = "tanya-pengelola";

// Server-rendered public view for /biaya-dan-aturan (spec kost-faq R3;
// public-figma-v4 Task 15, Figma 66:167 and 66:301, design.md 9.2):
// - "Kembali ke katalog kamar" as the shared v4 BackLink, then a heading
//   block without a board: "Informasi umum, {kost}" (a comma, not a middle
//   dot), the H1, and the subtitle.
// - The topic navigation: plain anchor links, Lembut chips that wrap below
//   1024 px and a non-sticky 260 px white card from 1024 px (owner decision,
//   15 December 2026: stopped sticking so the header never covers it while
//   scrolling). No active state and no script (owner, 11 December 2026).
// - Each topic is a white panel headed by a light blue pictogram and the
//   topic name, with the same questions and answers (at most 70ch wide).
// - "Masih ada pertanyaan lain?": one blue "Tanya pengelola" (the only filled
//   button on the page) and one outlined "Lihat semua kamar"; in the right
//   column under the panels from 1024 px.
// The content, the topic order, and every text stay as they were. The
// designer's note "Topik berikutnya memakai panel yang sama." is not shown.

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

const OUTLINED_BUTTON = publicButtonClass({ variant: "outline", size: "lg" });
const CARD_CLASS = "rounded-[20px] bg-surface p-5 shadow-card";

// A 36 px light blue pictogram box before a panel heading (Figma 66:213).
function Pictogram({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      data-testid="faq-pictogram"
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft text-primary-strong"
    >
      {children}
    </span>
  );
}

// "Masih ada pertanyaan lain?" (Figma 66:283, 66:417): stacked buttons the
// width of the card on a phone, side by side from 768 px.
function AskSection({ site, className = "" }: { site: SiteInfo; className?: string }) {
  return (
    <section
      id={ASK_MANAGER_ANCHOR}
      aria-labelledby="faq-ask-title"
      data-testid="faq-ask"
      className={`md:scroll-mt-20 space-y-4 ${CARD_CLASS} lg:px-7 lg:py-6 ${className}`}
    >
      <div className="space-y-2">
        <h2 id="faq-ask-title" className="flex items-center gap-3 text-[18px] leading-[26px] font-semibold text-ink">
          <Pictogram>
            <MessageIcon className={PICTOGRAM_ICON} />
          </Pictogram>
          Masih ada pertanyaan lain?
        </h2>
        <p className="max-w-[70ch] text-[15px] leading-6 text-ink-2">
          Tanyakan langsung ke pengelola lewat WhatsApp atau cek daftar kamar yang tersedia di katalog.
        </p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} />
        <Link href="/" className={OUTLINED_BUTTON}>
          <GridIcon className="h-5 w-5 shrink-0" />
          Lihat semua kamar
        </Link>
      </div>
    </section>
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
        <BackLink href="/" testId="faq-back-link">
          Kembali ke katalog kamar
        </BackLink>

        <header data-testid="faq-heading" className="space-y-2">
          <p data-testid="faq-board-label" className="text-[12px] leading-4 font-medium text-ink-3">
            Informasi umum, <span translate="no">{site.name}</span>
          </p>
          <h1 className="text-[30px] leading-[38px] font-bold text-balance text-ink lg:text-[36px] lg:leading-[44px]">
            {FAQ_PUBLIC_TITLE}
          </h1>
          <p className="max-w-[60ch] text-[13px] leading-5 text-ink-2 lg:text-[15px] lg:leading-6">{FAQ_PUBLIC_SUBTITLE}</p>
        </header>
      </div>

      {groups.length === 0 ? (
        <>
          <section data-testid="public-faq-empty" className={`space-y-4 ${CARD_CLASS}`}>
            <p className="max-w-[70ch] text-[15px] leading-6 text-ink">{FAQ_PUBLIC_EMPTY_MESSAGE}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/" className={OUTLINED_BUTTON}>
                Lihat katalog kamar
              </Link>
            </div>
          </section>
          <AskSection site={site} />
        </>
      ) : (
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Topic jump navigation: plain anchor links; Lembut chips that wrap
              on a phone, a non-sticky white 260 px card on Desktop (owner
              decision, 15 December 2026: stopped sticking so the header never
              covers it while scrolling). */}
          <nav
            aria-label="Daftar topik"
            data-testid="faq-topic-nav"
            className="lg:rounded-[20px] lg:bg-surface lg:p-4 lg:shadow-card"
          >
            <p className="text-[12px] leading-4 font-medium text-ink-3 lg:px-3">Topik ({groups.length})</p>
            <ul className="mt-2.5 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {groups.map((group) => (
                <li key={group.topic}>
                  <a
                    href={`#topik-${group.topic}`}
                    data-testid="faq-topic-link"
                    className="inline-flex min-h-11 items-center rounded-[10px] bg-primary-soft px-3.5 text-[13px] leading-[18px] font-semibold text-primary-strong transition-colors lg:flex lg:w-full lg:bg-transparent lg:px-3 lg:text-[14px] lg:font-medium lg:text-ink-2 lg:hover:bg-primary-soft lg:hover:text-primary-strong"
                  >
                    {group.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Grouped FAQ panels, the note, and the ask card */}
          <div className="space-y-5">
            {groups.map((group) => (
              <section
                key={group.topic}
                data-motion-section=""
                id={`topik-${group.topic}`}
                aria-labelledby={`heading-${group.topic}`}
                data-testid="faq-topic-group"
                data-topic={group.topic}
                className="md:scroll-mt-20 space-y-3.5 rounded-2xl bg-surface p-5 shadow-card lg:rounded-[20px] lg:px-7 lg:py-6"
              >
                <h2
                  id={`heading-${group.topic}`}
                  className="flex items-center gap-3 text-[18px] leading-[26px] font-semibold text-ink"
                >
                  <Pictogram>{TOPIC_ICONS[group.topic]}</Pictogram>
                  {group.label}
                </h2>
                <dl className="space-y-3.5">
                  {group.entries.map((entry) => (
                    <div key={entry.id} data-testid="public-faq-entry" className="space-y-1">
                      <dt className="max-w-[70ch] text-[16px] leading-[22px] font-semibold text-ink">{entry.question}</dt>
                      <dd className="max-w-[70ch] text-[15px] leading-6 text-ink-2">{entry.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}

            <p className="max-w-[70ch] text-[13px] leading-5 text-ink-3">{FAQ_PUBLIC_VERIFIED_NOTE}</p>

            <AskSection site={site} />
          </div>
        </div>
      )}
    </div>
  );
}
