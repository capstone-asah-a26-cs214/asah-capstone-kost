import Link from "next/link";
import { CHANNEL_INSIGHTS_ID, PromotionChannelInsights } from "@/components/indicators/promotion-channel-insights";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { fieldLabelClass, pageTitleClass, sectionTitleClass, textFieldClass } from "@/components/ui/form-styles";
import { ChevronDownIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import {
  dataRecordedSinceText,
  formatPercentId,
  hasNonDefaultIndicatorFilter,
  INDICATOR_APPLY_FILTER_LABEL,
  INDICATOR_CHATBOT_EMPTY_MESSAGE,
  INDICATOR_CHATBOT_PRIVACY_NOTE,
  INDICATOR_CHATBOT_TITLE,
  INDICATOR_CSV_PRIVACY_NOTE,
  INDICATOR_DOWNLOAD_DAILY_LABEL,
  INDICATOR_DOWNLOAD_STATUS_LABEL,
  INDICATOR_DOWNLOAD_TITLE,
  INDICATOR_FILTER_PARAMS,
  INDICATOR_NO_AVAILABLE_ROOMS_MESSAGE,
  INDICATOR_NO_MATCHING_ROOMS_MESSAGE,
  INDICATOR_NO_REAL_ROOMS_MESSAGE,
  INDICATOR_OCCUPANCY_TITLE,
  INDICATOR_PAGE_TITLE,
  INDICATOR_PERIOD_OPTIONS,
  INDICATOR_RECORDED_DISCLAIMER,
  INDICATOR_RESET_FILTER_LABEL,
  INDICATOR_ROUTES,
  INDICATOR_TRAFFIC_DISCLAIMER,
  INDICATOR_TRAFFIC_TITLE,
  INDICATOR_UNANSWERED_EMPTY_MESSAGE,
  INDICATOR_UNANSWERED_NOTE,
  INDICATOR_UNANSWERED_TITLE,
  indicatorFilterQuery,
  periodParamValue,
  summarizeChatEventsWindow,
  vacantDaysText,
  type ChatActivitySummary,
  type IndicatorFilter,
  type OccupancyIndicators,
  type TrafficSummary,
  type UnansweredTopicRow,
} from "@/lib/business-indicators";
import { CYCLES_URL } from "@/lib/occupancy-cycles";
import type { ChannelInsights } from "@/lib/promotion-channel-insights";
import { AC_FILTER_VALUES, HOUSE_FILTER_VALUES } from "@/lib/room-filter";
import { acLabel, formatClickPeriod, HOUSE_LABELS } from "@/lib/room-format";

// Mobile-first 360 px view for /pengelola/indikator (spec business-indicators
// R1.3 to R1.8, R2.7, R3.1, R3.2, R5.1; BI2, BI3, BI7, BI8). Zero new color
// tokens/pairs; filter form uses plain GET so it works without JavaScript.

const OUTLINE_LINK_CLASS = buttonClass({ variant: "outline", size: "md" });

type Props = {
  filter: IndicatorFilter;
  occupancy: OccupancyIndicators;
  traffic: TrafficSummary;
  channels?: ChannelInsights;
  hasChannelDemo?: boolean;
  chat?: ChatActivitySummary;
  unanswered?: UnansweredTopicRow[];
};

export function IndicatorsView({ filter, occupancy, traffic, channels, hasChannelDemo, chat, unanswered }: Props) {
  const unansweredRows = unanswered ?? [];
  const filterKey = indicatorFilterQuery(filter);
  const nonDefault = hasNonDefaultIndicatorFilter(filter);
  const periodLabel = formatClickPeriod(traffic.period);
  const chatSummary = chat ?? summarizeChatEventsWindow([], traffic.period);
  const chatPeriodLabel = formatClickPeriod(chatSummary.period);

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className={pageTitleClass}>
          {INDICATOR_PAGE_TITLE}
        </h1>
        <p className="text-sm text-ink-2">
          Keterisian kamar asli terverifikasi, rekap 30 hari, perbandingan saluran promosi, dan ekspor CSV.
        </p>
        {channels && (
          <a
            href={`#${CHANNEL_INSIGHTS_ID}`}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary-strong hover:underline print:hidden"
          >
            Lihat perbandingan promosi
            <ChevronDownIcon />
          </a>
        )}
      </header>

      <form
        key={filterKey}
        method="get"
        action={INDICATOR_ROUTES.page}
        data-testid="indicator-filter-form"
        className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="ind-rumah" className={fieldLabelClass}>
              Rumah
            </label>
            <select
              id="ind-rumah"
              name={INDICATOR_FILTER_PARAMS.house}
              defaultValue={
                filter.house === "front"
                  ? HOUSE_FILTER_VALUES.front
                  : filter.house === "back"
                    ? HOUSE_FILTER_VALUES.back
                    : ""
              }
              className={textFieldClass}
            >
              <option value="">Semua rumah</option>
              <option value={HOUSE_FILTER_VALUES.front}>Rumah depan</option>
              <option value={HOUSE_FILTER_VALUES.back}>Rumah belakang</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="ind-ac" className={fieldLabelClass}>
              AC
            </label>
            <select
              id="ind-ac"
              name={INDICATOR_FILTER_PARAMS.ac}
              defaultValue={
                filter.ac === true
                  ? AC_FILTER_VALUES.yes
                  : filter.ac === false
                    ? AC_FILTER_VALUES.no
                    : ""
              }
              className={textFieldClass}
            >
              <option value="">Semua</option>
              <option value={AC_FILTER_VALUES.yes}>AC</option>
              <option value={AC_FILTER_VALUES.no}>Non-AC</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="ind-periode" className={fieldLabelClass}>
              Periode
            </label>
            <select
              id="ind-periode"
              name={INDICATOR_FILTER_PARAMS.period}
              defaultValue={periodParamValue(filter.periodMonths)}
              className={textFieldClass}
            >
              {INDICATOR_PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className={buttonClass({ variant: "primary", size: "md" })}
          >
            {INDICATOR_APPLY_FILTER_LABEL}
          </button>
          {nonDefault && (
            <a href={INDICATOR_ROUTES.page} className={OUTLINE_LINK_CLASS}>
              {INDICATOR_RESET_FILTER_LABEL}
            </a>
          )}
        </div>
      </form>

      {/* Fitur 1 — Keterisian & kamar kosong */}
      <section aria-labelledby="occupancy-title" className="space-y-4">
        <h2 id="occupancy-title" className={sectionTitleClass}>
          {INDICATOR_OCCUPANCY_TITLE}
        </h2>
        <Link href={CYCLES_URL} prefetch={false} className={OUTLINE_LINK_CLASS}>
          Siklus dan perawatan per kamar
        </Link>

        {!occupancy.hasRealVerifiedRooms ? (
          <div
            data-testid="occupancy-empty"
            className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
          >
            <p className="text-sm font-semibold text-ink">{INDICATOR_NO_REAL_ROOMS_MESSAGE}</p>
            <Link href={ROOMS_PAGE_PATH} className={OUTLINE_LINK_CLASS}>
              Kelola kamar
            </Link>
          </div>
        ) : !occupancy.hasMatchingRooms ? (
          <div
            data-testid="occupancy-no-match"
            className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
          >
            <p className="text-sm font-semibold text-ink">{INDICATOR_NO_MATCHING_ROOMS_MESSAGE}</p>
            <a href={INDICATOR_ROUTES.page} className={OUTLINE_LINK_CLASS}>
              {INDICATOR_RESET_FILTER_LABEL}
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1 rounded-2xl border border-card-line bg-surface p-4 text-sm">
              {occupancy.dataRecordedSince && (
                <p data-testid="data-recorded-since" className="font-bold text-ink">
                  {dataRecordedSinceText(occupancy.dataRecordedSince)}
                </p>
              )}
              <p className="text-[13px] text-ink-2">{INDICATOR_RECORDED_DISCLAIMER}</p>
            </div>

            {occupancy.longestVacantRoom && occupancy.longestVacantRoom.vacantDays !== null && (
              <div
                data-testid="longest-vacant"
                className="space-y-1 rounded-2xl border border-card-line bg-surface p-4"
              >
                <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
                  Kamar kosong terlama
                </p>
                <p className="text-base font-bold text-ink">
                  <RoomCode code={occupancy.longestVacantRoom.code} /> ({occupancy.longestVacantRoom.roomType})
                </p>
                <p className="text-sm font-semibold text-primary">
                  {vacantDaysText(occupancy.longestVacantRoom.vacantDays)}
                </p>
                <p className="text-xs text-ink-2">
                  {HOUSE_LABELS[occupancy.longestVacantRoom.houseLocation]} ·{" "}
                  {acLabel(occupancy.longestVacantRoom.hasAc)}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-card-line bg-surface p-4">
              <div className="overflow-x-auto">
                <table data-testid="occupancy-table" className="w-full text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-card-line text-xs text-ink-3">
                      <th className="py-2 pr-3 font-semibold">Bulan</th>
                      <th className="py-2 pr-3 text-right font-semibold">Terisi</th>
                      <th className="py-2 pr-3 text-right font-semibold">Tersedia</th>
                      <th className="py-2 pr-3 text-right font-semibold">Keterisian</th>
                      <th className="py-2 text-right font-semibold">Belum terkonfirmasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {occupancy.months.map((row) => (
                      <tr
                        key={row.monthKey}
                        data-testid="occupancy-month-row"
                        data-month={row.monthKey}
                        className="border-b border-card-line last:border-b-0"
                      >
                        <td className="py-2.5 pr-3 font-semibold text-ink">{row.monthLabel}</td>
                        <td className="py-2.5 pr-3 text-right text-ink">{row.occupiedDays} hari</td>
                        <td className="py-2.5 pr-3 text-right text-ink">{row.availableDays} hari</td>
                        <td
                          data-testid="occupancy-rate"
                          className="py-2.5 pr-3 text-right font-bold text-ink"
                        >
                          {formatPercentId(row.occupancyRate)}
                        </td>
                        <td
                          data-testid="occupancy-unconfirmed"
                          className="py-2.5 text-right text-ink-2"
                        >
                          {row.unconfirmedDays} hari
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-ink-3">
                Rumus keterisian: hari terisi dibagi (hari terisi + hari tersedia). Hari belum
                terkonfirmasi ditampilkan terpisah.
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-card-line bg-surface p-4">
              <h3 className="text-sm font-bold text-ink">Kamar tersedia saat ini</h3>
              {occupancy.vacantRooms.length === 0 ? (
                <p className="text-sm text-ink-2">{INDICATOR_NO_AVAILABLE_ROOMS_MESSAGE}</p>
              ) : (
                <ul data-testid="vacant-rooms-list" className="divide-y divide-card-line">
                  {occupancy.vacantRooms.map((item) => (
                    <li
                      key={item.code}
                      data-testid="vacant-room-row"
                      data-code={item.code}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-ink">
                          <RoomCode code={item.code} />{" "}
                          <span className="font-normal text-ink-2">({item.roomType})</span>
                        </p>
                        <p className="text-xs text-ink-3">
                          {HOUSE_LABELS[item.houseLocation]} · {acLabel(item.hasAc)}
                        </p>
                      </div>
                      <p className="text-sm font-semibold text-ink">
                        {item.vacantDays !== null ? vacantDaysText(item.vacantDays) : "—"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Fitur 2 — Sumber promosi & minat saringan (30 hari terakhir) */}
      <section aria-labelledby="traffic-title" className="space-y-4">
        <div>
          <h2 id="traffic-title" className={sectionTitleClass}>
            {INDICATOR_TRAFFIC_TITLE}
          </h2>
          <p className="text-[13px] text-ink-3">{periodLabel}</p>
        </div>

        <div className="rounded-2xl border border-card-line bg-surface p-4">
          <div className="overflow-x-auto">
            <table data-testid="traffic-source-table" className="w-full text-left text-sm tabular-nums">
              <thead>
                <tr className="border-b border-card-line text-xs text-ink-3">
                  <th className="py-2 pr-3 font-semibold">Sumber</th>
                  <th className="py-2 pr-3 text-right font-semibold">Kunjungan</th>
                  <th className="py-2 pr-3 text-right font-semibold">Klik WA</th>
                  <th className="py-2 text-right font-semibold">Klik / kunjungan</th>
                </tr>
              </thead>
              <tbody>
                {traffic.bySource.map((row) => (
                  <tr
                    key={row.source}
                    data-testid="traffic-source-row"
                    data-source={row.source}
                    className="border-b border-card-line last:border-b-0"
                  >
                    <td className="py-2.5 pr-3 font-semibold text-ink">{row.label}</td>
                    <td data-testid="source-visits" className="py-2.5 pr-3 text-right text-ink">
                      {row.visits}
                    </td>
                    <td data-testid="source-clicks" className="py-2.5 pr-3 text-right text-ink">
                      {row.whatsappClicks}
                    </td>
                    <td data-testid="source-ratio" className="py-2.5 text-right font-semibold text-ink">
                      {formatPercentId(row.clicksPerVisit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-card-line bg-surface p-4">
          <h3 className="text-sm font-bold text-ink">Pemakaian saringan katalog (30 hari terakhir)</h3>
          <dl data-testid="filter-usage-list" className="divide-y divide-card-line text-sm">
            {traffic.filterUsage.map((item) => (
              <div
                key={item.key}
                data-testid="filter-usage-row"
                data-filter={item.key}
                className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
              >
                <dt className="text-ink-2">{item.label}</dt>
                <dd data-testid="filter-usage-count" className="text-right font-bold text-ink tabular-nums">
                  {item.count}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <p
          role="note"
          data-testid="traffic-disclaimer"
          className="rounded-2xl border border-card-line bg-surface p-4 text-[13px] text-ink-2"
        >
          {INDICATOR_TRAFFIC_DISCLAIMER}
        </p>
      </section>

      {channels && (
        <PromotionChannelInsights
          insights={channels}
          retryHref={INDICATOR_ROUTES.page + filterKey}
          hasDemo={hasChannelDemo}
        />
      )}

      {/* Aktivitas chatbot (30 hari terakhir, spec 11 R7.5) */}
      <section aria-labelledby="chatbot-indicators-title" className="space-y-4">
        <div>
          <h2 id="chatbot-indicators-title" className={sectionTitleClass}>
            {INDICATOR_CHATBOT_TITLE}
          </h2>
          <p className="text-[13px] text-ink-3">{chatPeriodLabel}</p>
        </div>

        {chatSummary.totalQuestions === 0 ? (
          <div
            data-testid="chatbot-indicators-empty"
            className="space-y-2 rounded-2xl border border-card-line bg-surface p-4"
          >
            <p className="text-sm font-semibold text-ink">{INDICATOR_CHATBOT_EMPTY_MESSAGE}</p>
            <p data-testid="chatbot-indicators-note" className="text-[13px] text-ink-2">
              {INDICATOR_CHATBOT_PRIVACY_NOTE}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div
                data-testid="chatbot-gemini-share"
                className="space-y-1 rounded-2xl border border-card-line bg-surface p-4"
              >
                <p className="text-xs font-semibold text-ink-3">Dijawab Gemini</p>
                <p className="text-xl font-bold text-primary">
                  {formatPercentId(chatSummary.generativeRate)}
                </p>
                <p className="text-xs text-ink-2">
                  {chatSummary.generativeCount} dari {chatSummary.totalQuestions} pertanyaan
                </p>
              </div>
              <div
                data-testid="chatbot-fallback-share"
                className="space-y-1 rounded-2xl border border-card-line bg-surface p-4"
              >
                <p className="text-xs font-semibold text-ink-3">FAQ / fallback</p>
                <p className="text-xl font-bold text-ink">
                  {formatPercentId(chatSummary.fallbackOrFaqRate)}
                </p>
                <p className="text-xs text-ink-2">
                  {chatSummary.fallbackOrFaqCount} dari {chatSummary.totalQuestions} pertanyaan
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-card-line bg-surface p-4">
              <div className="overflow-x-auto">
                <table data-testid="chatbot-intent-table" className="w-full text-left text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-card-line text-xs text-ink-3">
                      <th className="py-2 pr-3 font-semibold">Kategori pertanyaan (intent)</th>
                      <th className="py-2 text-right font-semibold">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chatSummary.byIntent.map((row) => (
                      <tr
                        key={row.intent}
                        data-testid="chatbot-intent-row"
                        data-intent={row.intent}
                        className="border-b border-card-line last:border-b-0"
                      >
                        <td className="py-2 pr-3 font-medium text-ink">{row.label}</td>
                        <td data-testid="chatbot-intent-count" className="py-2 text-right font-bold text-ink">
                          {row.count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p data-testid="chatbot-indicators-note" className="mt-3 text-xs text-ink-3">
                {INDICATOR_CHATBOT_PRIVACY_NOTE}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Topik chatbot yang belum terjawab (30 hari terakhir, spec owner-insights R3.5 to R3.7) */}
      <section aria-labelledby="unanswered-topics-title" className="space-y-4">
        <div>
          <h2 id="unanswered-topics-title" className={sectionTitleClass}>
            {INDICATOR_UNANSWERED_TITLE}
          </h2>
          <p className="text-[13px] text-ink-3">{chatPeriodLabel}</p>
        </div>
        <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
          {unansweredRows.length === 0 ? (
            <p data-testid="unanswered-topics-empty" className="text-sm font-semibold text-ink">
              {INDICATOR_UNANSWERED_EMPTY_MESSAGE}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table data-testid="unanswered-topics-table" className="w-full text-left text-sm tabular-nums">
                <thead>
                  <tr className="border-b border-card-line text-xs text-ink-3">
                    <th className="py-2 pr-3 font-semibold">Topik terdekat</th>
                    <th className="py-2 pr-2 text-right font-semibold">Belum ada info</th>
                    <th className="py-2 pr-2 text-right font-semibold">Terjawab sebagian</th>
                    <th className="py-2 text-right font-semibold">Dialihkan ke pengelola</th>
                  </tr>
                </thead>
                <tbody>
                  {unansweredRows.map((row) => (
                    <tr
                      key={row.topic ?? "none"}
                      data-testid="unanswered-topic-row"
                      data-topic={row.topic ?? ""}
                      className="border-b border-card-line last:border-b-0"
                    >
                      <td className="py-2 pr-3 font-medium text-ink">{row.label}</td>
                      <td className="py-2 pr-2 text-right font-bold text-ink">{row.noData}</td>
                      <td className="py-2 pr-2 text-right font-bold text-ink">{row.partial}</td>
                      <td className="py-2 text-right font-bold text-ink">{row.handoff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p data-testid="unanswered-topics-note" className="text-xs text-ink-3">
            {INDICATOR_UNANSWERED_NOTE}
          </p>
        </div>
      </section>

      {/* Fitur 3 — Unduh data CSV */}
      <section aria-labelledby="download-title" className="space-y-3">
        <h2 id="download-title" className={sectionTitleClass}>
          {INDICATOR_DOWNLOAD_TITLE}
        </h2>
        <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
          <p className="text-[13px] text-ink-2">{INDICATOR_CSV_PRIVACY_NOTE}</p>
          <div className="flex flex-wrap gap-3">
            <a
              href={`${INDICATOR_ROUTES.download}?jenis=status`}
              download
              data-testid="download-status-csv"
              className={OUTLINE_LINK_CLASS}
            >
              {INDICATOR_DOWNLOAD_STATUS_LABEL}
            </a>
            <a
              href={`${INDICATOR_ROUTES.download}?jenis=harian`}
              download
              data-testid="download-daily-csv"
              className={OUTLINE_LINK_CLASS}
            >
              {INDICATOR_DOWNLOAD_DAILY_LABEL}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
