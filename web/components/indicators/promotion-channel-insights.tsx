import Link from "next/link";
import { buttonClass } from "@/components/ui/button-class";
import { sectionTitleClass } from "@/components/ui/form-styles";
import { ClockIcon, InfoIcon } from "@/components/ui/icons";
import { formatPercentId, formatWibCalendarDate } from "@/lib/business-indicators";
import type { ChannelChange, ChannelComparison, ChannelInsights } from "@/lib/promotion-channel-insights";
import { formatClickPeriod } from "@/lib/room-format";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";

export const CHANNEL_INSIGHTS_ID = "perbandingan-promosi";

const cardClass = "space-y-3 rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink print:break-inside-avoid print:space-y-1 print:p-2 print:text-xs";
const linkClass = buttonClass({ variant: "outline", size: "md" });

function changeText(label: string, delta: number) {
  if (delta === 0) return `${label} tetap (selisih 0).`;
  const direction = delta > 0 ? "bertambah" : "berkurang";
  return `${label} ${direction} ${Math.abs(delta).toLocaleString("id-ID")}.`;
}

function ChannelCard({ row }: { row: ChannelChange }) {
  const { source, label, previous, recent } = row;
  const empty = !previous.recordedDays && !recent.recordedDays;
  const fields = [
    ["Kunjungan", previous.visits.toLocaleString("id-ID"), recent.visits.toLocaleString("id-ID")],
    ["Klik WhatsApp", previous.whatsappClicks.toLocaleString("id-ID"), recent.whatsappClicks.toLocaleString("id-ID")],
    ["Klik per kunjungan", formatPercentId(previous.clicksPerVisit), formatPercentId(recent.clicksPerVisit)],
    ["Hari dengan catatan", previous.recordedDays, recent.recordedDays],
  ] as const;

  return (
    <section
      aria-labelledby={`channel-${source}`}
      data-source={source}
      className={`${cardClass} min-w-0`}
    >
      <h3 id={`channel-${source}`} className="text-[15px] leading-[22px] font-semibold print:text-xs">{label}</h3>
      <table aria-labelledby={`channel-${source}`} className="w-full table-fixed text-right text-[13px] tabular-nums">
        <thead className="text-xs text-ink-2">
          <tr>
            <th scope="col" className="w-[40%] pb-2 text-left font-medium">Ukuran</th>
            <th scope="col" className="w-[34%] pb-2 font-medium">Sebelumnya</th>
            <th scope="col" className="pb-2 font-medium text-primary-strong print:text-ink">Terbaru</th>
          </tr>
        </thead>
        <tbody>
          {fields.map(([title, before, after]) => (
            <tr key={title} className="border-t border-card-line">
              <th scope="row" className="py-1.5 pr-1 text-left font-normal text-ink-2 print:py-0.5">{title}</th>
              <td className="pl-1 wrap-anywhere">{before}</td>
              <td className="pl-1 font-semibold wrap-anywhere text-primary-strong print:text-ink">{after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rounded-xl bg-primary-soft p-3 text-[13px] leading-[18px] font-medium text-primary-strong print:p-0 print:text-xs">
        {changeText("Kunjungan", row.visitDelta)} {changeText("Klik WhatsApp", row.clickDelta)}
      </p>
      {empty ? (
        <p className="text-ink-2">Belum ada catatan untuk sumber ini.</p>
      ) : (!previous.visits || !recent.visits) && (
        <p className="text-ink-2">Untuk menafsirkan selisih, perlu catatan kunjungan di setiap periode.</p>
      )}
      {row.suggestion === "checkPoster" && (
        <p>Jika poster sudah dipasang, periksa letak poster dan coba pindai QR.</p>
      )}
      {row.suggestion === "shareLink" && (
        <p>Kedua periode mencatat kunjungan dan klik dari tautan ini. Pertimbangkan membagikan tautan lewat saluran serupa.</p>
      )}
    </section>
  );
}

export function ChannelComparisonView({ data, demo }: { data: ChannelComparison; demo?: boolean }) {
  const empty = data.rows.every((row) => !row.previous.recordedDays && !row.recent.recordedDays);
  const review = data.rows.filter((row) => row.suggestion === "reviewListing").map((row) => row.label);
  return (
    <>
      <p className="text-sm text-ink-2">
        {demo
          ? "Dua periode contoh untuk berlatih membaca perubahan jumlah kunjungan dan klik."
          : "Dua periode resmi yang sudah selesai. Hari ini hanya masuk rekap 30 hari di atas. Saringan keterisian tidak mengubah angka promosi."}
      </p>
      <dl className="grid gap-2 text-sm tabular-nums sm:grid-cols-2 sm:gap-3 print:grid-cols-2 print:text-xs">
        <div className="space-y-1 rounded-xl border border-card-line bg-surface px-3.5 py-3 print:border-0 print:p-0">
          <dt className="font-semibold text-ink-2">Sebelumnya</dt>
          <dd className="font-medium">{formatClickPeriod(data.previous)}</dd>
        </div>
        <div className="space-y-1 rounded-xl bg-primary-soft px-3.5 py-3 print:bg-surface print:p-0">
          <dt className="font-semibold text-primary-strong print:text-ink">Terbaru</dt>
          <dd className="font-medium">{formatClickPeriod(data.recent)}</dd>
        </div>
      </dl>
      {empty && <p className="text-sm font-semibold">Belum ada aktivitas tercatat pada kedua periode.</p>}
      <p className="text-[13px] text-ink-2">
        Selisih dihitung dari jumlah terbaru dikurangi jumlah sebelumnya. Tanda — berarti rasio tidak dapat dihitung
        karena kunjungan nol. Hari dengan catatan dihitung sekali jika ada kunjungan atau klik.
      </p>
      <div className="grid items-start gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
        {data.rows.map((row) => <ChannelCard key={row.source} row={row} />)}
      </div>
      {review.length > 0 && (
        <p className={cardClass}>
          Pada periode terbaru, {new Intl.ListFormat("id-ID").format(review)} mencatat kunjungan tanpa klik WhatsApp.
          Periksa foto, kelengkapan informasi kamar, dan petunjuk untuk menghubungi pengelola.
        </p>
      )}
      <p role="note" className="text-[13px] text-ink-2">
        Pencatatan kunjungan memerlukan JavaScript. Hari tanpa catatan bisa berarti sepi atau data tidak terekam.
        Klik dapat berulang sehingga rasio bisa melebihi 100%. Teks bagikan tidak membedakan aplikasi atau grup
        WhatsApp dan Telegram. Angka ini tidak mengukur jumlah orang, paparan promosi, atau penyewaan.
      </p>
    </>
  );
}

export function PromotionChannelInsights({ insights, retryHref, hasDemo }: {
  insights: ChannelInsights; retryHref: string; hasDemo?: boolean;
}) {
  return (
    <section
      id={CHANNEL_INSIGHTS_ID}
      tabIndex={-1}
      aria-labelledby="channel-insights-title"
      className="scroll-mt-6 space-y-4 rounded-2xl text-ink"
    >
      <h2 id="channel-insights-title" className={sectionTitleClass}>Perbandingan saluran promosi</h2>
      {insights.state === "unset" && (
        <div className={cardClass}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary-strong print:hidden">
            <InfoIcon className="h-[18px] w-[18px]" />
          </span>
          <p>Perbandingan belum tersedia. Setelah aplikasi digunakan sehari-hari, sepakati tanggal mulai data resmi bersama pemilik. Gunakan tanggal yang sah dan tidak melewati hari ini.</p>
          <Link href={KOST_PROFILE_ROUTE} prefetch={false} className={linkClass}>Buka profil kost</Link>
        </div>
      )}
      {insights.state === "waiting" && (
        <div className={cardClass}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary-strong print:hidden">
            <ClockIcon className="h-[18px] w-[18px]" />
          </span>
          <p>
            Perbandingan memerlukan 56 hari resmi yang sudah selesai. Dua periode 28 hari dapat dibandingkan
            paling awal pada {formatWibCalendarDate(insights.availableFrom)} (WIB).
          </p>
        </div>
      )}
      {insights.state === "failed" && (
        <div role="alert" className={cardClass}>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-unconfirmed-bg text-unconfirmed-ink print:hidden">
            <InfoIcon className="h-[18px] w-[18px]" />
          </span>
          <p className="font-semibold text-error-ink">Data perbandingan saluran promosi belum dapat dimuat.</p>
          <a href={retryHref} className={linkClass}>Muat ulang</a>
        </div>
      )}
      {hasDemo && (insights.state === "unset" || insights.state === "waiting") && (
        <Link
          href={retryHref + (retryHref.includes("?") ? "&" : "?") + "demo=1"}
          prefetch={false}
          className={`${linkClass} print:hidden`}
        >
          Lihat demo saluran
        </Link>
      )}
      {insights.state === "ready" && <ChannelComparisonView data={insights} />}
    </section>
  );
}
