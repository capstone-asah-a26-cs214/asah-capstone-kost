import Link from "next/link";
import { AttentionCard } from "@/components/dashboard/attention-card";
import { PanelMostAsked } from "@/components/dashboard/panel-most-asked";
import { PromoteCard, QuickActions } from "@/components/dashboard/quick-actions";
import { RecentRoomsCard } from "@/components/dashboard/recent-rooms-card";
import { SignOutButton } from "@/components/panel/sign-out-button";
import { COUNTS_CAPTION, draftCountText, NEW_ROOM_PATH, NO_CATALOG_ROOMS_TEXT } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { CheckIcon, ChevronRightIcon, InfoIcon, LockIcon, MessageIcon, PlusIcon } from "@/components/ui/icons";
import { buildAttentionItems } from "@/lib/panel-attention";
import { formatWibDate, formatWibDateTime, ROOM_STATUS_LABELS } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";
import type { DashboardExtras } from "@/lib/server/dashboard-reads";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import type { AdminRoom } from "@/lib/server/rooms";
import type { Settled } from "@/lib/settled";
import type { WhatsappClickTotal } from "@/lib/whatsapp-click-total";

// The dashboard /pengelola (spec room-dashboard; panel-figma-v4 R7, R8, Figma
// 28:48 and 29:278). It only shows what it is given: every room number comes
// from summarizeDashboard over the one room read of the page (R7.2, K8), and
// the extra reads (maintenance, FAQ, kost profile, WhatsApp clicks) arrive
// settled, each with its own failure view (R7.5, R8.7). Nothing here is
// shared publicly or exported (room-dashboard R4.5).
//
// Order on a phone: the H1, the three status boxes, the "Klik WhatsApp"
// card, the total with the times, "Perlu perhatian", "Aksi cepat",
// "Paling banyak ditanyakan", and "Promosikan kamar tersedia" (only with an
// available catalogue room). From 1024 px
// the heading row holds "Tambah kamar" (Biru Sedang), the WhatsApp card is
// the fourth box of the row, "Aksi cepat" is hidden, and the "Kamar" card
// lists the six latest catalogue rooms (Task 7). panel-figma-v4 R8.1 (K7): the passed-date reminder,
// the completeness card, the maintenance card, the simulated line, and the
// <details> of hidden rooms left the dashboard; their content is in
// "Perlu perhatian" (the hidden rooms stay on /pengelola/kamar, R9.6).

// [turunan D3] Text of the dashboard.
export const DASHBOARD_TITLE = "Ringkasan kamar";
// room-management R12.5 (owner, 8 December 2026): the total is the catalogue.
export const TOTAL_LABEL = "kamar di katalog";
export const TOTAL_NOTE = "Kamar aktif yang sudah terverifikasi. Draf dan kamar tidak aktif tidak dihitung.";
export const STATUS_TIME_LABEL = "Status terakhir diperbarui";
export const NO_STATUS_TIME_TEXT = "Belum ada pembaruan status.";
export const COMPUTED_TIME_LABEL = "Angka dihitung";
// panel-figma-v4 R5.1 (K10): the row of ten links that was here ("Kelola
// kamar", "Indikator usaha", "Bagikan kamar kosong", "Poster cetak", and the
// others) is gone; the bottom tabs, the side menu, and /pengelola/lainnya
// (lib/panel-nav.ts) lead to those pages now.
// [turunan D4] Text of the empty state.
export const NO_ACTIVE_ROOMS_TEXT = NO_CATALOG_ROOMS_TEXT;
export const ADD_ROOM_TEXT = "Tambah kamar";

// panel-figma-v4 R7.3 ([turunan PF19]; revised 15 December 2026): the "Klik
// WhatsApp" card. From 1024 px it aligns with the three status boxes in one
// equal-height row, keeping the short period visible and placing the long date
// range and disclaimer inside a native <details> "Keterangan" (open below
// 1024 px via CSS ::details-content without JS).
export const WHATSAPP_CLICKS_TITLE = "Klik WhatsApp";
export const WHATSAPP_CLICKS_NOTE = "Klik dari sesi pengelola tidak dihitung. Ini bukan jumlah penyewa.";
export const WHATSAPP_CLICKS_FAILED_TEXT = "Jumlah klik WhatsApp belum bisa dimuat.";
export const WHATSAPP_CLICKS_DETAILS_LABEL = "Keterangan";

export function whatsappClicksShortPeriodText(period: WhatsappClickTotal["period"]): string {
  return `${period.days} hari terakhir`;
}

export function whatsappClicksPeriodText(period: WhatsappClickTotal["period"]): string {
  return `klik tombol WhatsApp di katalog, ${period.days} hari terakhir (${formatWibDate(period.start)}–${formatWibDate(period.end)})`;
}

// The order of room-management R1.11, as on /pengelola/kamar and the catalogue.
const STATUS_ORDER: readonly RoomStatus[] = ["available", "unconfirmed", "occupied"];

// The icon of each status box in a round tile of its status colours, as the
// status pills: a check, an info sign, a lock. Never the colours of
// "Tersedia" for "Belum terkonfirmasi" (CLAUDE.md section 7).
const STATUS_TILE: Record<RoomStatus, { className: string; Icon: typeof CheckIcon }> = {
  available: { className: "bg-available-bg text-available-ink", Icon: CheckIcon },
  unconfirmed: { className: "bg-unconfirmed-bg text-unconfirmed-ink", Icon: InfoIcon },
  occupied: { className: "bg-occupied-soft-bg text-occupied-soft-ink", Icon: LockIcon },
};

const CARD_CLASS = "rounded-2xl border border-card-line bg-surface";

function StatusBoxes({ summary }: { summary: DashboardSummary }) {
  return (
    <section aria-labelledby="room-counts-title" className="max-lg:space-y-2 lg:contents">
      <h2 id="room-counts-title" className="text-[13px] text-ink-3 lg:col-span-4 lg:row-start-1">
        {COUNTS_CAPTION}
      </h2>
      <dl className="motion-trail grid grid-cols-3 gap-2 lg:col-span-3 lg:row-start-2 lg:gap-4">
        {STATUS_ORDER.map((status) => {
          const { className, Icon } = STATUS_TILE[status];
          return (
            <div
              key={status}
              data-testid="room-count"
              data-status={status}
              className={`${CARD_CLASS} flex flex-col-reverse justify-end gap-1 px-2 py-3 sm:p-3 lg:p-5`}
            >
              {/* Smaller below 640 px, so "Belum terkonfirmasi" ends inside
                  its box at 360 px (R16.7, K20, T13-10). */}
              <dt className="text-[12px] leading-4 font-medium text-ink-2 sm:text-[13px] sm:leading-[18px]">{ROOM_STATUS_LABELS[status]}</dt>
              <dd className="text-[28px] leading-9 font-bold text-ink">
                <span aria-hidden="true" className={`mb-2 flex h-9 w-9 items-center justify-center rounded-full ${className}`}>
                  <Icon className="h-4 w-4" />
                </span>
                {summary.catalog.byStatus[status]}
              </dd>
            </div>
          );
        })}
      </dl>
      <p data-testid="draft-count" className="text-[13px] text-ink-2 lg:col-span-4 lg:row-start-3">
        {draftCountText(summary.catalog.drafts)}
      </p>
    </section>
  );
}

// R7.3, R7.5: the WhatsApp button clicks of the catalogue in the 30-day
// window, with the period and the note; a failed read says so, never 0.
function WhatsappClicksCard({ clicks }: { clicks: Settled<WhatsappClickTotal> }) {
  return (
    <section
      aria-labelledby="whatsapp-clicks-title"
      data-testid="whatsapp-clicks-card"
      className={`${CARD_CLASS} flex items-start gap-3 p-4 lg:col-start-4 lg:row-start-2 lg:flex-col lg:gap-0 lg:p-5`}
    >
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong lg:mb-2 lg:h-9 lg:w-9"
      >
        <MessageIcon className="h-5 w-5 lg:h-4 lg:w-4" />
      </span>
      <div className="min-w-0 lg:w-full">
        {clicks.ok ? (
          <p data-testid="whatsapp-clicks-total" className="text-[28px] leading-9 font-bold text-ink">
            {clicks.value.total}
          </p>
        ) : null}
        <h2 id="whatsapp-clicks-title" className="text-[15px] leading-[22px] font-semibold text-ink lg:mt-1">
          {WHATSAPP_CLICKS_TITLE}
        </h2>
        {clicks.ok ? (
          <>
            <p data-testid="whatsapp-clicks-short-period" className="hidden text-[13px] leading-[18px] text-ink-2 lg:block">
              {whatsappClicksShortPeriodText(clicks.value.period)}
            </p>
            <details data-testid="whatsapp-clicks-details" className="whatsapp-clicks-details group lg:-mb-2.5 lg:open:mb-0">
              <summary
                data-testid="whatsapp-clicks-summary"
                className="hidden min-h-11 cursor-pointer list-none items-center gap-1 rounded-md text-[13px] leading-[18px] font-semibold text-primary hover:text-primary-strong lg:inline-flex [&::-webkit-details-marker]:hidden"
              >
                {WHATSAPP_CLICKS_DETAILS_LABEL}
                <ChevronRightIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
              </summary>
              <p data-testid="whatsapp-clicks-period" className="text-[13px] leading-[18px] text-ink-2">
                {whatsappClicksPeriodText(clicks.value.period)}
              </p>
              <p data-testid="whatsapp-clicks-note" className="mt-1 text-[13px] leading-[18px] text-ink-2">
                {WHATSAPP_CLICKS_NOTE}
              </p>
            </details>
          </>
        ) : (
          <p role="alert" data-testid="whatsapp-clicks-failed" className="text-[13px] leading-[18px] text-error-ink">
            {WHATSAPP_CLICKS_FAILED_TEXT}
          </p>
        )}
      </div>
    </section>
  );
}

export function DashboardView({
  summary,
  extras,
  recentRooms,
}: {
  summary: DashboardSummary;
  extras: DashboardExtras;
  // recentCatalogRooms over the same room read ([turunan PF20]).
  recentRooms: readonly AdminRoom[];
}) {
  const statusTime = formatWibDateTime(summary.lastStatusUpdatedAt);
  const computedTime = formatWibDateTime(summary.computedAt);
  const items = buildAttentionItems({
    summary,
    maintenance: extras.maintenance,
    faqDrafts: extras.faqDrafts,
    profile: extras.profile,
  });
  return (
    <section aria-labelledby="dashboard-title" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="dashboard-title" className="text-[26px] leading-[34px] font-bold lg:text-[30px] lg:leading-[38px]">
          {DASHBOARD_TITLE}
        </h1>
        {/* [turunan PF19] From 1024 px the one filled button of the screen. */}
        <Link
          href={NEW_ROOM_PATH}
          data-testid="dashboard-add-room"
          className={`${buttonClass({ variant: "primary", size: "md" })} max-lg:hidden`}
        >
          <PlusIcon className="h-4 w-4" />
          {ADD_ROOM_TEXT}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-4 lg:items-stretch lg:gap-x-4 lg:gap-y-2">
        <StatusBoxes summary={summary} />
        <WhatsappClicksCard clicks={extras.whatsappClicks} />
      </div>

      <div className={`${CARD_CLASS} space-y-2 p-4`}>
        <p data-testid="room-total" className="flex items-baseline gap-2 text-ink">
          <span className="text-[28px] leading-none font-bold">{summary.total}</span>
          <span className="text-[15px] font-semibold">{TOTAL_LABEL}</span>
        </p>
        <p className="text-[13px] text-ink-2">{TOTAL_NOTE}</p>
        {summary.total === 0 && (
          <div className="space-y-3">
            <p data-testid="no-active-rooms" className="text-ink">
              {NO_ACTIVE_ROOMS_TEXT}
            </p>
            {/* [turunan PF19] Below 1024 px only: from there the heading row
                holds the same button, and a screen has one filled button. */}
            <Link
              href={NEW_ROOM_PATH}
              data-testid="dashboard-empty-add-room"
              className={`${buttonClass({ variant: "primary", size: "lg" })} lg:hidden`}
            >
              {ADD_ROOM_TEXT}
            </Link>
          </div>
        )}
        <dl className="grid gap-2 border-t border-card-line pt-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-ink-3">{STATUS_TIME_LABEL}</dt>
            <dd data-testid="status-updated-at" className="font-semibold text-ink">
              {statusTime !== null && summary.lastStatusUpdatedAt !== null ? (
                <time dateTime={summary.lastStatusUpdatedAt}>{statusTime}</time>
              ) : (
                NO_STATUS_TIME_TEXT
              )}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-3">{COMPUTED_TIME_LABEL}</dt>
            <dd data-testid="computed-at" className="font-semibold text-ink">
              <time dateTime={summary.computedAt}>{computedTime}</time>
            </dd>
          </div>
        </dl>
      </div>

      {/* panel-figma-v4 R9 ([turunan PF20, PF21]): from 1280 px two columns,
          the "Kamar" card on the left (shown from 1024 px) and the other
          cards on the right; below 1024 px one column, in the order of
          Figma 28:48. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:items-start">
        <RecentRoomsCard rooms={recentRooms} summary={summary} />
        <div className="space-y-5">
          <AttentionCard items={items} />
          <QuickActions />
          <PanelMostAsked result={extras.mostAsked} />
          {/* K20, T13-1 ([turunan PF28]): nothing to promote without an
              available catalogue room, the number of the "Tersedia" box. */}
          {summary.catalog.byStatus.available > 0 ? <PromoteCard /> : null}
        </div>
      </div>
    </section>
  );
}

// panel-figma-v4 R5.11, R7.1 (Q6; frame 28:48; [turunan PF15]): the blue
// header of the dashboard on a phone, with the kost name, the greeting, the
// WIB date of today, and the "Keluar" icon button. The greeting is not a
// heading: the page's H1 stays "Ringkasan kamar" (room-dashboard D5). The
// page renders it also when the rooms cannot be read, so "Keluar" stays on
// a failed dashboard. From 1024 px the side menu holds the name and
// "Keluar", so this header is hidden there. The decorative circle sits in
// the corner behind the icon button only, never behind the white text
// (R4.3: white on the lighter blue is 3.68:1); it is white at 10% over
// `primary`, close to the Figma #3B82F6, without a new token.
export const DASHBOARD_GREETING = "Halo, Pengelola";

export function DashboardHeader({ kostName, today }: { kostName: string; today: string }) {
  return (
    <header
      data-testid="dashboard-header"
      className="on-primary relative flex items-start justify-between gap-3 overflow-hidden rounded-[20px] bg-primary p-5 text-surface lg:hidden print:hidden"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 -right-6 h-24 w-24 rounded-full bg-surface/10"
        data-testid="dashboard-header-circle"
      />
      <div className="relative min-w-0 space-y-1 pr-2">
        <p className="text-[13px] leading-[18px] font-medium">{kostName}</p>
        <p className="text-[22px] leading-[30px] font-bold">{DASHBOARD_GREETING}</p>
        <p className="text-[13px] leading-[18px]">{formatWibDate(today)}</p>
      </div>
      <div className="relative">
        <SignOutButton variant="icon" />
      </div>
    </header>
  );
}
