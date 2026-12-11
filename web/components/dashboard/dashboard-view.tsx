import Link from "next/link";
import {
  HiddenRoomsDetails,
  NEW_ROOM_PATH,
  NO_CATALOG_ROOMS_TEXT,
  RoomCounts,
  roomEditPath,
  ROOMS_PAGE_PATH,
} from "@/components/rooms/room-list";
import { formatAvailableFrom } from "@/lib/available-from";
import { INDICATOR_ROUTES } from "@/lib/business-indicators";
import { CHAT_ANSWERS_LINK_TEXT, CHAT_ANSWERS_ROUTE } from "@/lib/chat-topics";
import { OWNER_SUMMARY_LINK_TEXT, OWNER_SUMMARY_ROUTE } from "@/lib/owner-summary";
import {
  COMPLETENESS_ALL_DONE_TEXT,
  COMPLETENESS_NOTE,
  COMPLETENESS_TITLE,
  completenessReasonText,
  EXPIRED_AVAILABLE_FROM_TITLE,
} from "@/lib/room-completeness";
import type { OpenMaintenanceSummary } from "@/lib/maintenance-summary";
import { formatWibDateTime } from "@/lib/room-format";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import { FAQ_PANEL_LINK_TEXT, FAQ_PANEL_ROUTE } from "@/lib/schemas/faq";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";
import {
  MAINTENANCE_LINK_TEXT,
  MAINTENANCE_ROUTE,
  maintenanceCategoryLabel,
  maintenanceFilterHref,
  maintenanceLocationLabel,
  OPEN_STATUS_FILTER,
} from "@/lib/schemas/maintenance-log";
import type { DashboardSummary } from "@/lib/server/room-dashboard";

// The dashboard /pengelola (spec room-dashboard, design "DashboardView", D3
// and D4), after docs/tampilan.md, "Dashboard /pengelola". It only shows the
// summary it is given: every number comes from summarizeDashboard over the
// one read of the page. The count boxes are those of /pengelola/kamar, as
// they are (R1.3; room-management K16). Nothing here is shared publicly or
// exported (R4.5).

// [turunan D3] Text of the dashboard.
export const DASHBOARD_TITLE = "Ringkasan kamar";
// room-management R12.5 (owner, 8 December 2026): the total is the catalogue.
export const TOTAL_LABEL = "kamar di katalog";
export const TOTAL_NOTE = "Kamar aktif yang sudah terverifikasi. Draf dan kamar tidak aktif tidak dihitung.";
export const STATUS_TIME_LABEL = "Status terakhir diperbarui";
export const NO_STATUS_TIME_TEXT = "Belum ada pembaruan status.";
export const COMPUTED_TIME_LABEL = "Angka dihitung";
export const MANAGE_ROOMS_TEXT = "Kelola kamar";
export const KOST_PROFILE_LINK_TEXT = "Profil kost";
export const VIEW_CATALOG_TEXT = "Lihat katalog";
// [turunan PR1, BI8] Internal navigation links to indicators & promotion tools.
export const INDICATORS_LINK_TEXT = "Indikator usaha";
export const SHARE_AVAILABLE_TEXT = "Bagikan kamar kosong";
export const POSTER_PRINT_TEXT = "Poster cetak";
// [turunan D4] Text of the empty state.
export const NO_ACTIVE_ROOMS_TEXT = NO_CATALOG_ROOMS_TEXT;
export const ADD_ROOM_TEXT = "Tambah kamar";

// room-management R12.6 and R12.7: the small label of a hidden room or of a
// draft row in the completeness card.
export const DRAFT_ROW_LABEL = "draf";
export const INACTIVE_ROW_LABEL = "tidak aktif";

export function hiddenRoomRowText(code: string, kind: "draft" | "inactive"): string {
  return `Kamar ${code} · ${kind === "draft" ? DRAFT_ROW_LABEL : INACTIVE_ROW_LABEL}`;
}

// The owner's wording (room-dashboard Jawaban 3).
export function simulatedCountText(simulated: number): string {
  return `Termasuk ${simulated} kamar simulasi.`;
}

// [turunan CR13] One row of the reminder: the code and the passed date.
export function expiredAvailableFromRowText(code: string, availableFrom: string): string {
  return `Kamar ${code}: tanggal ${formatAvailableFrom(availableFrom)} sudah lewat`;
}

// maintenance-log R6: the card of open maintenance notes.
export const OPEN_MAINTENANCE_TITLE = "Perawatan belum selesai";
export const OPEN_MAINTENANCE_NONE_TEXT = "Tidak ada perawatan yang belum selesai.";
export const OPEN_MAINTENANCE_FAILED_TEXT =
  "Catatan perawatan belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
export const OPEN_MAINTENANCE_LINK_TEXT = "Lihat catatan perawatan";

export function openMaintenanceCountText(count: number): string {
  return `${count} catatan perawatan belum selesai.`;
}

export function openMaintenanceRowText(location: string, categoryLabel: string, days: number): string {
  return `${maintenanceLocationLabel(location)} · ${categoryLabel} · dilaporkan ${days} hari lalu`;
}

// "failed" when the maintenance read failed (R6.3); undefined hides the card.
export type DashboardMaintenance = OpenMaintenanceSummary | "failed";

const OUTLINE_LINK_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink";

function OpenMaintenanceCard({ maintenance }: { maintenance: DashboardMaintenance }) {
  return (
    <section
      aria-labelledby="open-maintenance-title"
      data-testid="open-maintenance-card"
      className="space-y-2 rounded-2xl border border-card-line bg-surface p-4"
    >
      <h2 id="open-maintenance-title" className="text-base font-bold text-ink">
        {OPEN_MAINTENANCE_TITLE}
      </h2>
      {maintenance === "failed" ? (
        <p role="alert" data-testid="open-maintenance-failed" className="text-sm text-error-ink">
          {OPEN_MAINTENANCE_FAILED_TEXT}
        </p>
      ) : maintenance.count === 0 ? (
        <p data-testid="open-maintenance-none" className="text-sm text-ink">
          {OPEN_MAINTENANCE_NONE_TEXT}
        </p>
      ) : (
        <>
          <p data-testid="open-maintenance-count" className="text-base font-semibold text-ink">
            {openMaintenanceCountText(maintenance.count)}
          </p>
          <ul className="space-y-1">
            {maintenance.oldest.map((row) => (
              <li key={row.id} data-testid="open-maintenance-row" className="text-sm text-ink-2">
                {openMaintenanceRowText(row.location, maintenanceCategoryLabel(row.category), row.days)}
              </li>
            ))}
          </ul>
        </>
      )}
      {maintenance !== "failed" && (
        <Link
          href={maintenance.count > 0 ? maintenanceFilterHref({ status: OPEN_STATUS_FILTER }) : MAINTENANCE_ROUTE}
          prefetch={false}
          className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
        >
          {OPEN_MAINTENANCE_LINK_TEXT}
        </Link>
      )}
    </section>
  );
}

export function DashboardView({ summary, maintenance }: { summary: DashboardSummary; maintenance?: DashboardMaintenance }) {
  const statusTime = formatWibDateTime(summary.lastStatusUpdatedAt);
  const computedTime = formatWibDateTime(summary.computedAt);
  return (
    <section aria-labelledby="dashboard-title" className="space-y-5">
      <h1 id="dashboard-title" className="text-[26px] leading-tight font-extrabold">
        {DASHBOARD_TITLE}
      </h1>

      <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4">
        <p data-testid="room-total" className="flex items-baseline gap-2 text-ink">
          <span className="text-[28px] leading-none font-extrabold">{summary.total}</span>
          <span className="text-base font-semibold">{TOTAL_LABEL}</span>
        </p>
        <p className="text-[13px] text-ink-2">{TOTAL_NOTE}</p>
        {summary.total === 0 && (
          <div className="space-y-3">
            <p data-testid="no-active-rooms" className="text-ink">
              {NO_ACTIVE_ROOMS_TEXT}
            </p>
            <Link
              href={NEW_ROOM_PATH}
              className="inline-flex h-12 items-center rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong"
            >
              {ADD_ROOM_TEXT}
            </Link>
          </div>
        )}
      </div>

      <RoomCounts counts={summary.catalog} />

      {summary.simulated > 0 && (
        <div className="space-y-1 text-[13px] text-ink-2">
          <p data-testid="simulated-count">{simulatedCountText(summary.simulated)}</p>
        </div>
      )}

      {/* room-management R12.6: drafts and inactive rooms behind one button,
          none when there are none. Links not prefetched, as below. */}
      {summary.hiddenRooms.length > 0 && (
        <HiddenRoomsDetails hidden={summary.hiddenRooms.length} testId="dashboard-hidden-rooms">
          <ul className="space-y-1 rounded-2xl border border-card-line bg-surface p-4">
            {summary.hiddenRooms.map((room) => (
              <li key={room.code}>
                <Link
                  href={roomEditPath(encodeURIComponent(room.code))}
                  prefetch={false}
                  data-testid="dashboard-hidden-room"
                  data-code={room.code}
                  data-kind={room.kind}
                  className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
                >
                  {hiddenRoomRowText(room.code, room.kind)}
                </Link>
              </li>
            ))}
          </ul>
        </HiddenRoomsDetails>
      )}

      {/* The links to a room's edit page are not prefetched: a prefetch made
          the standalone server write that page's shell, with the room code,
          to .next/server/route-cache on disk (catalog-reach R10, found by
          e2e/standalone-restart.spec.ts; CLAUDE.md section 11 allows only
          shells without room data there). */}
      {summary.expiredAvailability.length > 0 && (
        <section
          aria-labelledby="expired-available-from-title"
          data-testid="expired-available-from"
          className="space-y-2 rounded-2xl border border-unconfirmed-line bg-unconfirmed-bg p-4"
        >
          <h2 id="expired-available-from-title" className="text-base font-bold text-ink">
            {EXPIRED_AVAILABLE_FROM_TITLE}
          </h2>
          <ul className="space-y-1">
            {summary.expiredAvailability.map((item) => (
              <li key={item.code}>
                <Link
                  href={roomEditPath(encodeURIComponent(item.code))}
                  prefetch={false}
                  data-testid="expired-available-from-row"
                  className="inline-flex min-h-11 items-center gap-2 text-base font-semibold text-unconfirmed-ink underline underline-offset-4"
                >
                  {expiredAvailableFromRowText(item.code, item.availableFrom)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section
        aria-labelledby="completeness-title"
        data-testid="completeness-card"
        className="space-y-2 rounded-2xl border border-card-line bg-surface p-4"
      >
        <h2 id="completeness-title" className="text-base font-bold text-ink">
          {COMPLETENESS_TITLE}
        </h2>
        <p className="text-[13px] text-ink-2">{COMPLETENESS_NOTE}</p>
        {summary.incompleteRooms.length === 0 ? (
          <p data-testid="completeness-all-done" className="text-sm text-ink">
            {COMPLETENESS_ALL_DONE_TEXT}
          </p>
        ) : (
          <ul className="divide-y divide-card-line">
            {summary.incompleteRooms.map((issue) => (
              <li key={issue.code}>
                <Link
                  href={roomEditPath(encodeURIComponent(issue.code))}
                  prefetch={false}
                  data-testid="completeness-row"
                  data-code={issue.code}
                  className="flex min-h-11 flex-col justify-center py-2 hover:text-primary-strong"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-primary underline underline-offset-4">Kamar {issue.code}</span>
                    {issue.isDraft && (
                      <span
                        data-testid="completeness-draft"
                        className="inline-flex items-center rounded-full border border-dashed border-control-line px-2 py-0.5 text-[12px] leading-none font-semibold text-ink-2"
                      >
                        {DRAFT_ROW_LABEL}
                      </span>
                    )}
                  </span>
                  <span className="text-[13px] text-ink-2">{completenessReasonText(issue.reasons)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {maintenance !== undefined && <OpenMaintenanceCard maintenance={maintenance} />}

      <dl className="space-y-2 rounded-2xl border border-card-line bg-surface p-4 text-sm">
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

      <div className="flex flex-wrap gap-3">
        <Link href={ROOMS_PAGE_PATH} className={OUTLINE_LINK_CLASS}>
          {MANAGE_ROOMS_TEXT}
        </Link>
        <Link href={KOST_PROFILE_ROUTE} className={OUTLINE_LINK_CLASS}>
          {KOST_PROFILE_LINK_TEXT}
        </Link>
        <Link href={FAQ_PANEL_ROUTE} className={OUTLINE_LINK_CLASS}>
          {FAQ_PANEL_LINK_TEXT}
        </Link>
        <Link href={INDICATOR_ROUTES.page} className={OUTLINE_LINK_CLASS}>
          {INDICATORS_LINK_TEXT}
        </Link>
        {/* owner-insights R1.12, R4.7; no prefetch of business data (catalog-reach R10.5). */}
        <Link href={OWNER_SUMMARY_ROUTE} prefetch={false} className={OUTLINE_LINK_CLASS}>
          {OWNER_SUMMARY_LINK_TEXT}
        </Link>
        <Link href={CHAT_ANSWERS_ROUTE} prefetch={false} className={OUTLINE_LINK_CLASS}>
          {CHAT_ANSWERS_LINK_TEXT}
        </Link>
        <Link href={MAINTENANCE_ROUTE} prefetch={false} className={OUTLINE_LINK_CLASS}>
          {MAINTENANCE_LINK_TEXT}
        </Link>
        <Link href={PROMOTION_ROUTES.share} className={OUTLINE_LINK_CLASS}>
          {SHARE_AVAILABLE_TEXT}
        </Link>
        <Link href={PROMOTION_ROUTES.poster} className={OUTLINE_LINK_CLASS}>
          {POSTER_PRINT_TEXT}
        </Link>
        <Link href="/" className={OUTLINE_LINK_CLASS}>
          {VIEW_CATALOG_TEXT}
        </Link>
      </div>
    </section>
  );
}
