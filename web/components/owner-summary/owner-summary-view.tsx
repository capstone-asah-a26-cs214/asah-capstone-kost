import Link from "next/link";
import { PrintButton } from "@/components/promotion/print-button";
import { buttonClass } from "@/components/ui/button-class";
import { pageTitleClass, sectionTitleClass } from "@/components/ui/form-styles";
import { RoomCode } from "@/components/ui/room-code";
import { formatWibCalendarDate } from "@/lib/business-indicators";
import { maintenanceCategoryRowText } from "@/lib/maintenance-summary";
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
  "space-y-3 rounded-2xl border border-card-line bg-surface p-4 print:break-inside-avoid print:space-y-1.5 print:rounded-lg print:p-3";
// The print classes keep the summary on one A4 page (panel-figma-v4 PF26).
const HEADING_CLASS = `${sectionTitleClass} print:text-base print:leading-6`;
const NUMBER_CLASS = "text-4xl leading-none font-bold text-ink print:text-2xl";
const NAV_LINK_CLASS = buttonClass({ variant: "outline", size: "md" });

function BigNumber({ value, label, testId }: { value: number; label: string; testId: string }) {
  return (
    <div data-testid={testId} className="space-y-1">
      <p className={NUMBER_CLASS}>{value}</p>
      <p className="text-sm text-ink-2 print:text-xs">{label}</p>
    </div>
  );
}

export function OwnerSummaryView({ summary }: { summary: OwnerSummary }) {
  const { month, rooms, movements, longestVacant, traffic, chat, maintenance } = summary;
  const referenceText = month.isCurrent
    ? `saat ini (${formatWibCalendarDate(month.referenceDay)})`
    : `akhir bulan (${formatWibCalendarDate(month.referenceDay)})`;
  const trial = trialNote(summary);

  return (
    <article data-testid="owner-summary" className="space-y-4 print:space-y-2.5">
      <header className="space-y-1">
        <p className="text-sm font-semibold text-ink-3 print:text-xs">Kost Umik Susi · {OWNER_SUMMARY_TITLE}</p>
        <h1 data-testid="owner-summary-month" className={`${pageTitleClass} print:text-xl print:leading-tight`}>
          {month.label}
        </h1>
      </header>

      {month.invalidRequested && (
        <p role="note" data-testid="owner-summary-invalid-month" className="text-sm font-semibold text-error-ink">
          {OWNER_SUMMARY_INVALID_MONTH_MESSAGE}
        </p>
      )}

      {trial && (
        <p
          role="note"
          data-testid="owner-summary-trial"
          data-trial={summary.trial}
          className="rounded-xl border border-control-line bg-page p-3 text-sm font-semibold text-ink print:p-2 print:text-xs"
        >
          {trial}
          {summary.trial === "unset" && (
            <>
              {" "}
              <Link
                href={KOST_PROFILE_ROUTE}
                prefetch={false}
                className="inline-flex min-h-11 items-center underline underline-offset-4 print:min-h-0 print:no-underline"
              >
                Buka profil kost
              </Link>
            </>
          )}
        </p>
      )}

      <nav aria-label="Pilih bulan" data-testid="owner-summary-nav" className="flex flex-wrap gap-3 print:hidden">
        <Link href={summaryMonthHref(month.previous)} prefetch={false} className={NAV_LINK_CLASS}>
          ← Bulan sebelumnya
        </Link>
        {month.next && (
          <Link href={summaryMonthHref(month.next)} prefetch={false} className={NAV_LINK_CLASS}>
            Bulan berikutnya →
          </Link>
        )}
        <PrintButton label={OWNER_SUMMARY_PRINT_LABEL} />
      </nav>

      <div className="space-y-4 print:grid print:grid-cols-2 print:gap-2.5 print:space-y-0">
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
                    Kamar <RoomCode code={row.code} />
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

        <section aria-labelledby="summary-chat-title" className={`${SECTION_CLASS} print:col-span-2`}>
          <h2 id="summary-chat-title" className={HEADING_CLASS}>
            Pertanyaan ke chatbot
          </h2>
          {chat.total === 0 ? (
            <p data-testid="owner-summary-chat-empty" className="text-sm text-ink-2">
              {OWNER_SUMMARY_NO_CHAT_TEXT}
            </p>
          ) : (
            <>
              <BigNumber value={chat.total} label="pertanyaan masuk" testId="owner-summary-chat-total" />
              <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 print:grid-cols-3" data-testid="owner-summary-chat">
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
          className={`${SECTION_CLASS} print:col-span-2`}
        >
          <h2 id="summary-maintenance-title" className={HEADING_CLASS}>
            {OWNER_SUMMARY_MAINTENANCE_TITLE}
          </h2>
          {maintenance.received === 0 && maintenance.done === 0 ? (
            <p data-testid="owner-summary-maintenance-empty" className="text-sm text-ink-2">
              {OWNER_SUMMARY_NO_MAINTENANCE_TEXT}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <BigNumber
                  value={maintenance.received}
                  label="laporan kerusakan masuk"
                  testId="owner-summary-maintenance-received"
                />
                <BigNumber
                  value={maintenance.done}
                  label="perbaikan selesai"
                  testId="owner-summary-maintenance-done"
                />
              </div>
              <ul
                className="grid grid-cols-1 gap-1 sm:grid-cols-2 print:grid-cols-2"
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
