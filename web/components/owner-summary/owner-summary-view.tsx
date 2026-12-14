import Link from "next/link";
import { PrintButton } from "@/components/promotion/print-button";
import { buttonClass } from "@/components/ui/button-class";
import { pageTitleClass, sectionTitleClass } from "@/components/ui/form-styles";
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon, ClockIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { formatWibCalendarDate } from "@/lib/business-indicators";
import { maintenanceCategoryRowText } from "@/lib/maintenance-summary";
import { ownerActionText, type OwnerAction, type OwnerActionBrief } from "@/lib/owner-action-brief";
import {
  OWNER_SUMMARY_INVALID_MONTH_MESSAGE,
  OWNER_SUMMARY_TITLE,
  summaryMonthHref,
  trialNote,
  type OwnerSummary,
} from "@/lib/owner-summary";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";

// Monthly summary for the kost owner (spec owner-insights R1, R2.4, R2.5):
// big numbers and short sentences, no tables wider than two columns, no
// money. Fits one A4 portrait page in print: the panel header, the month
// navigation, and the print button are hidden there.

export const OWNER_SUMMARY_PRINT_LABEL = "Cetak / simpan PDF";
export const OWNER_SUMMARY_NO_ROOMS_TEXT = "Belum ada kamar asli terverifikasi yang tercatat pada bulan ini.";
export const OWNER_SUMMARY_NO_VACANT_TEXT = "Tidak ada kamar kosong.";
export const OWNER_SUMMARY_NO_TRAFFIC_TEXT = "Belum ada kunjungan atau klik WhatsApp yang tercatat pada bulan ini.";
export const OWNER_SUMMARY_NO_CHAT_TEXT = "Belum ada pertanyaan chatbot pada bulan ini.";
export const OWNER_SUMMARY_MOVES_NOTE =
  "Dihitung dari perubahan status kamar di panel pengelola, bukan dari data penghuni atau jumlah penyewa.";
// maintenance-log R7.
export const OWNER_SUMMARY_MAINTENANCE_TITLE = "Perawatan kamar";
export const OWNER_SUMMARY_NO_MAINTENANCE_TEXT = "Belum ada laporan kerusakan atau perbaikan selesai pada bulan ini.";
export const OWNER_SUMMARY_TRAFFIC_NOTE =
  "Kunjungan dan klik bukan jumlah penyewa. Hanya tercatat saat JavaScript aktif di HP atau komputer pengunjung.";

const SECTION_CLASS =
  "space-y-3 rounded-2xl border border-card-line bg-surface p-4 print:break-inside-avoid print:space-y-1 print:rounded-lg print:px-3 print:py-2";
// The print classes keep the summary on one A4 page (panel-figma-v4 PF26).
const HEADING_CLASS = `${sectionTitleClass} print:text-base print:leading-5`;
const NUMBER_CLASS = "text-4xl leading-none font-bold text-ink print:text-2xl";
const NAV_LINK_CLASS = buttonClass({ variant: "outline", size: "md" });
// On paper use the head of each full-width section for its totals, leaving
// room for every reply type and maintenance category on a dense sheet.
const WIDE_SECTION_CLASS =
  `${SECTION_CLASS} print:col-span-2 print:grid print:grid-cols-[1fr_auto] print:items-center print:gap-1 print:space-y-0`;

function BigNumber({ value, label, testId, inlinePrint }: {
  value: number; label: string; testId: string; inlinePrint?: boolean;
}) {
  return (
    <div data-testid={testId} className={inlinePrint ? "space-y-1 print:flex print:items-baseline print:gap-2 print:space-y-0" : "space-y-1"}>
      <p className={NUMBER_CLASS}>{value}</p>
      <p className="text-sm text-ink-2 print:text-xs">{label}</p>
    </div>
  );
}

export function ActionList({ actions, isCurrent }: { actions: OwnerAction[]; isCurrent: boolean }) {
  return (
    <ol className="space-y-3 print:list-decimal print:space-y-1 print:pl-5 print:marker:font-semibold">
      {actions.map((action, index) => (
        <li
          key={action.kind}
          className="flex items-start gap-3 border-t border-card-line pt-3 print:list-item print:border-0 print:pt-0"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-primary-soft font-semibold text-primary-strong print:hidden"
          >
            {index + 1}
          </span>
          <span className="pt-1 print:pt-0">{ownerActionText(action, isCurrent)}</span>
        </li>
      ))}
    </ol>
  );
}

function ActionBrief({ brief, isCurrent }: { brief: OwnerActionBrief; isCurrent: boolean }) {
  return (
    <section
      aria-labelledby="owner-actions-title"
      data-testid="owner-action-brief"
      className={`${SECTION_CLASS} text-sm text-ink shadow-card print:text-xs print:shadow-none`}
    >
      <div className="flex flex-col-reverse items-start gap-1.5 print:flex-row print:items-baseline print:justify-between">
        <h2 id="owner-actions-title" className={HEADING_CLASS}>Bahan pertimbangan pemilik</h2>
        {brief.actions.length > 0 && (
          <p className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary-strong print:p-0 print:font-semibold">
            Untuk rencana bulan depan
          </p>
        )}
      </div>
      {brief.state === "official" ? (
        <>
          <p className="text-[13px] leading-5 text-ink-2 print:text-xs">
            Data resmi {formatWibCalendarDate(brief.start)} sampai {formatWibCalendarDate(brief.end)} (WIB).
            {brief.partial && " Angka di sini bisa lebih kecil karena rekap bulanan juga memuat masa uji coba."}
          </p>
          {brief.actions.length === 0 ? (
            <p>Belum ada tindakan yang dapat disarankan dari catatan periode ini.</p>
          ) : (
            <ActionList actions={brief.actions} isCurrent={isCurrent} />
          )}
        </>
      ) : (
        <p>{brief.state === "trial"
          ? "Catatan sampai tanggal acuan masih dalam masa uji coba. Saran menunggu data resmi."
          : "Saran menunggu tanggal mulai data resmi yang sah."}</p>
      )}
    </section>
  );
}

export function OwnerSummaryView({ summary, hasDemo }: { summary: OwnerSummary; hasDemo?: boolean }) {
  const { month, rooms, movements, longestVacant, traffic, chat, maintenance } = summary;
  const referenceText = month.isCurrent
    ? `saat ini (${formatWibCalendarDate(month.referenceDay)})`
    : `akhir bulan (${formatWibCalendarDate(month.referenceDay)})`;
  const trial = trialNote(summary);

  return (
    <article data-testid="owner-summary" className="owner-summary space-y-4 print:space-y-2">
      <header className="flex flex-wrap items-center justify-between gap-3 print:block">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink-3 print:text-xs">Kost Umik Susi · {OWNER_SUMMARY_TITLE}</p>
          <h1 data-testid="owner-summary-month" className={`${pageTitleClass} print:text-xl print:leading-tight`}>
            {month.label}
          </h1>
        </div>
        <nav aria-label="Pilih bulan" data-testid="owner-summary-nav" className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:gap-3 print:hidden">
          <Link href={summaryMonthHref(month.previous)} prefetch={false} className={NAV_LINK_CLASS}>
            <ArrowLeftIcon />
            Bulan sebelumnya
          </Link>
          {month.next && (
            <Link href={summaryMonthHref(month.next)} prefetch={false} className={NAV_LINK_CLASS}>
              Bulan berikutnya
              <ArrowRightIcon />
            </Link>
          )}
          {hasDemo && (
            <Link href={summaryMonthHref(month.month) + "&demo=1"} prefetch={false} className={NAV_LINK_CLASS}>
              Lihat demo tindakan
            </Link>
          )}
          <PrintButton variant="outline" label={OWNER_SUMMARY_PRINT_LABEL} />
        </nav>
      </header>

      {month.invalidRequested && (
        <p role="note" data-testid="owner-summary-invalid-month" className="text-sm font-semibold text-error-ink">
          {OWNER_SUMMARY_INVALID_MONTH_MESSAGE}
        </p>
      )}

      {trial && (
        <div role="note" data-testid="owner-summary-trial" data-trial={summary.trial} className="space-y-2 print:space-y-0">
          <p className="flex items-start gap-2.5 rounded-xl bg-unconfirmed-bg p-3 text-[13px] leading-5 text-unconfirmed-ink print:block print:p-0 print:text-xs">
            <ClockIcon className="h-[18px] w-[18px] shrink-0 print:hidden" />
            {trial}
          </p>
          {summary.trial === "unset" && (
            <Link
              href={KOST_PROFILE_ROUTE}
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-strong hover:underline print:hidden"
            >
              Buka profil kost
              <ChevronRightIcon />
            </Link>
          )}
        </div>
      )}

      <ActionBrief brief={summary.actionBrief} isCurrent={month.isCurrent} />

      <div className="space-y-4 print:grid print:grid-cols-2 print:gap-2 print:space-y-0">
        <section aria-labelledby="summary-rooms-title" className={SECTION_CLASS}>
          <h2 id="summary-rooms-title" className={HEADING_CLASS}>
            Keadaan kamar {referenceText}
          </h2>
          {rooms.counted === 0 ? (
            <p data-testid="owner-summary-rooms-empty" className="text-sm text-ink-2">
              {OWNER_SUMMARY_NO_ROOMS_TEXT}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              <BigNumber value={rooms.occupied} label="kamar terisi" testId="owner-summary-occupied" />
              <BigNumber value={rooms.available} label="kamar kosong (tersedia)" testId="owner-summary-available" />
              <BigNumber value={rooms.unconfirmed} label="kamar belum dipastikan" testId="owner-summary-unconfirmed" />
            </div>
          )}
        </section>

        <section aria-labelledby="summary-moves-title" className={SECTION_CLASS}>
          <h2 id="summary-moves-title" className={HEADING_CLASS}>
            Kamar masuk dan keluar bulan ini
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <BigNumber value={movements.moveIns} label="kali kamar mulai terisi" testId="owner-summary-move-ins" />
            <BigNumber value={movements.moveOuts} label="kali kamar kembali kosong" testId="owner-summary-move-outs" />
          </div>
          <p className="text-xs text-ink-3">{OWNER_SUMMARY_MOVES_NOTE}</p>
        </section>

        <section aria-labelledby="summary-vacant-title" className={SECTION_CLASS}>
          <h2 id="summary-vacant-title" className={HEADING_CLASS}>
            Kamar paling lama kosong
          </h2>
          {longestVacant.length === 0 ? (
            <p data-testid="owner-summary-vacant-empty" className="text-sm text-ink-2">
              {OWNER_SUMMARY_NO_VACANT_TEXT}
            </p>
          ) : (
            <ul className="space-y-1.5" data-testid="owner-summary-vacant">
              {longestVacant.map((row) => (
                <li key={row.code} className="text-base text-ink print:text-sm">
                  <span className="font-bold">
                    Kamar <RoomCode code={row.code} longClass="text-xs" />
                  </span>
                  : kosong{" "}
                  <span className="font-bold">{row.days} hari</span>{" "}
                  <span className="text-ink-2">(sejak {formatWibCalendarDate(row.since)})</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="summary-traffic-title" className={SECTION_CLASS}>
          <h2 id="summary-traffic-title" className={HEADING_CLASS}>
            Pengunjung katalog dan klik WhatsApp
          </h2>
          {traffic.totalVisits === 0 && traffic.totalClicks === 0 ? (
            <p data-testid="owner-summary-traffic-empty" className="text-sm text-ink-2">
              {OWNER_SUMMARY_NO_TRAFFIC_TEXT}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <BigNumber value={traffic.totalVisits} label="kunjungan halaman" testId="owner-summary-visits" />
                <BigNumber value={traffic.totalClicks} label="klik tombol WhatsApp" testId="owner-summary-clicks" />
              </div>
              <ul className="space-y-1" data-testid="owner-summary-sources">
                {traffic.rows.map((row) => (
                  <li key={row.source} className="text-sm text-ink print:text-xs">
                    <span className="font-semibold">{row.label}</span>: {row.visits} kunjungan, {row.clicks} klik
                    WhatsApp
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-xs text-ink-3">{OWNER_SUMMARY_TRAFFIC_NOTE}</p>
        </section>

        <section aria-labelledby="summary-chat-title" className={WIDE_SECTION_CLASS}>
          <h2 id="summary-chat-title" className={HEADING_CLASS}>
            Pertanyaan ke chatbot
          </h2>
          {chat.total === 0 ? (
            <p data-testid="owner-summary-chat-empty" className="text-sm text-ink-2 print:col-span-2">
              {OWNER_SUMMARY_NO_CHAT_TEXT}
            </p>
          ) : (
            <>
              <BigNumber value={chat.total} label="pertanyaan masuk" testId="owner-summary-chat-total" inlinePrint />
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 print:col-span-2 print:grid-cols-3" data-testid="owner-summary-chat">
                {chat.rows.map((row) => (
                  <li key={row.replyType ?? "none"} className="text-sm text-ink print:text-xs">
                    <span className="font-semibold">{row.label}</span>: {row.count}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section
          aria-labelledby="summary-maintenance-title"
          data-testid="owner-summary-maintenance"
          className={WIDE_SECTION_CLASS}
        >
          <h2 id="summary-maintenance-title" className={HEADING_CLASS}>
            {OWNER_SUMMARY_MAINTENANCE_TITLE}
          </h2>
          {maintenance.received === 0 && maintenance.done === 0 ? (
            <p data-testid="owner-summary-maintenance-empty" className="text-sm text-ink-2 print:col-span-2">
              {OWNER_SUMMARY_NO_MAINTENANCE_TEXT}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 print:flex print:gap-5">
                <BigNumber
                  value={maintenance.received}
                  inlinePrint
                  label="laporan kerusakan masuk"
                  testId="owner-summary-maintenance-received"
                />
                <BigNumber
                  value={maintenance.done}
                  inlinePrint
                  label="perbaikan selesai"
                  testId="owner-summary-maintenance-done"
                />
              </div>
              <ul
                className="grid grid-cols-1 gap-1 sm:grid-cols-2 print:col-span-2 print:grid-cols-2 print:gap-x-3 print:text-balance"
                data-testid="owner-summary-maintenance-rows"
              >
                {maintenance.rows.map((row) => (
                  <li key={row.category} className="text-sm text-ink print:text-xs">
                    <span className="font-semibold">{row.label}</span>: {maintenanceCategoryRowText(row)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </article>
  );
}
