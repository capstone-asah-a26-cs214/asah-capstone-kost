import Link from "next/link";
import { buttonClass } from "@/components/ui/button-class";
import { sectionTitleClass } from "@/components/ui/form-styles";
import { formatPercentId, formatWibCalendarDate } from "@/lib/business-indicators";
import type { ChannelChange, ChannelComparison, ChannelInsights } from "@/lib/promotion-channel-insights";
import { formatClickPeriod } from "@/lib/room-format";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";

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
      <h3 id={`channel-${source}`} className="font-bold">{label}</h3>
      <table aria-labelledby={`channel-${source}`} className="w-full table-fixed text-right text-[13px] tabular-nums">
        <thead className="text-xs text-ink-2">
          <tr>
            <th scope="col" className="w-[40%] pb-2 text-left font-medium">Ukuran</th>
            <th scope="col" className="w-[34%] pb-2 font-medium">Sebelumnya</th>
            <th scope="col" className="pb-2 font-medium">Terbaru</th>
          </tr>
        </thead>
        <tbody>
          {fields.map(([title, before, after]) => (
            <tr key={title} className="border-t border-card-line">
              <th scope="row" className="py-1.5 pr-1 text-left font-normal text-ink-2 print:py-0.5">{title}</th>
              <td className="pl-1 wrap-anywhere">{before}</td>
              <td className="pl-1 font-semibold wrap-anywhere">{after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rounded-xl bg-primary-soft p-3 font-medium text-primary-strong print:p-0">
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
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Sebelumnya</dt>
          <dd>{formatClickPeriod(data.previous)}</dd>
        </div>
        <div>
          <dt className="font-semibold">Terbaru</dt>
          <dd>{formatClickPeriod(data.recent)}</dd>
        </div>
      </dl>
      {empty && <p className="text-sm font-semibold">Belum ada aktivitas tercatat pada kedua periode.</p>}
      <p className="text-[13px] text-ink-2">
        Selisih dihitung dari jumlah terbaru dikurangi jumlah sebelumnya. Tanda — berarti rasio tidak dapat dihitung
        karena kunjungan nol. Hari dengan catatan dihitung sekali jika ada kunjungan atau klik.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-2">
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
    <section aria-labelledby="channel-insights-title" className="space-y-3 text-ink">
      <h2 id="channel-insights-title" className={sectionTitleClass}>Perbandingan saluran promosi</h2>
      {insights.state === "unset" && (
        <div className={cardClass}>
          <p>Perbandingan belum tersedia. Setelah aplikasi digunakan sehari-hari, sepakati tanggal mulai data resmi bersama pemilik. Gunakan tanggal yang sah dan tidak melewati hari ini.</p>
          <Link href={KOST_PROFILE_ROUTE} prefetch={false} className={linkClass}>Buka profil kost</Link>
        </div>
      )}
      {insights.state === "waiting" && (
        <p className={cardClass}>
          Perbandingan memerlukan 56 hari resmi yang sudah selesai. Dua periode 28 hari dapat dibandingkan
          paling awal pada {formatWibCalendarDate(insights.availableFrom)} (WIB).
        </p>
      )}
      {insights.state === "failed" && (
        <div role="alert" className={cardClass}>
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
