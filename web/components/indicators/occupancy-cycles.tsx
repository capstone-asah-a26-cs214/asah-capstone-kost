import Link from "next/link";
import { LoadFailed } from "@/components/rooms/load-failed";
import { pageTitleClass, secondaryButtonClass } from "@/components/ui/form-styles";
import { RoomCode } from "@/components/ui/room-code";
import { formatWibCalendarDate, INDICATOR_ROUTES } from "@/lib/business-indicators";
import { CYCLES_TITLE, CYCLES_URL, cycleWindow, roomCycles, type CycleSummary } from "@/lib/occupancy-cycles";
import { maintenanceCategoryLabel } from "@/lib/schemas/maintenance-log";
import { AppError } from "@/lib/server/errors";
import { getKostProfile } from "@/lib/server/kost-profile";
import { listMaintenanceLogsForMonth } from "@/lib/server/maintenance-logs";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";

function CycleCard({ row }: { row: CycleSummary }) {
  const stats = [
    ["Siklus selesai", row.cycles],
    ["Hari tersedia", row.available],
    ["Median hari kosong", row.median?.toLocaleString("id-ID") ?? "Belum ada siklus"],
    ["Masih kosong", row.ongoing ? `${row.ongoingTruncated ? "Minimal " : ""}${row.ongoing} hari` : "—"],
    ["Hari belum terkonfirmasi", row.unconfirmed],
    ["Laporan perawatan", row.reports],
  ] as const;
  return (
    <article data-testid="cycle-room" className="min-w-0 space-y-3 rounded-2xl border border-card-line bg-surface p-4">
      <h2 className="font-semibold text-ink">
        <RoomCode code={row.code} longClass="text-sm" />
      </h2>
      {row.first ? (
        <>
          <p className="text-sm text-ink-2">
            {row.annual ? "Setahun penuh" : "Cakupan terbatas"} · {row.observed} hari tercatat
            sejak {formatWibCalendarDate(row.first)}
          </p>
          <dl className="divide-y divide-card-line text-sm tabular-nums">
            {stats.map(([name, value]) => (
              <div key={name} className="flex flex-wrap justify-between gap-x-3 py-1.5">
                <dt className="text-ink-2">{name}</dt>
                <dd className="font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          {row.repeated.length > 0 && (
            <div className="rounded-xl bg-primary-soft p-3 text-sm text-primary-strong">
              <p className="font-semibold">Kategori berulang</p>
              <p>{row.repeated.map(({ category, count }) => `${maintenanceCategoryLabel(category)} (${count})`).join(" · ")}</p>
            </div>
          )}
          {row.reviewDays.length > 0 && (
            <p data-testid="cycle-review" className="text-sm text-ink-2">
              Tinjau perubahan berulang pada {row.reviewDays.map(formatWibCalendarDate).join(", ")}.
            </p>
          )}
        </>
      ) : <p className="text-sm text-ink-2">Belum ada hari yang dapat diamati.</p>}
    </article>
  );
}

async function loadCycles() {
  const now = new Date();
  const profile = await getKostProfile();
  const period = cycleWindow(now, profile?.officialDataFrom ?? null);
  if (!period) return null;
  const [rooms, events, logs] = await Promise.all([
    listAdminRooms(), listRoomStatusEvents(), listMaintenanceLogsForMonth(period.start, period.end),
  ]);
  return { period, rows: roomCycles(rooms, events, logs, period) };
}

// This detail runs only after the same admin gate as the regular indicators.
export async function OccupancyCycles() {
  let data: Awaited<ReturnType<typeof loadCycles>>;
  try {
    data = await loadCycles();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title="Siklus kamar belum bisa dimuat" message={error.message} retryHref={CYCLES_URL} />;
    }
    throw error;
  }
  return (
    <div className="space-y-5">
      <Link prefetch={false} className={secondaryButtonClass} href={INDICATOR_ROUTES.page}>Kembali ke indikator</Link>
      <h1 className={pageTitleClass}>{CYCLES_TITLE}</h1>
      {data ? (
        <>
          <div className="space-y-2 text-sm text-ink-2">
            <p className="font-semibold text-ink">
              {data.period.trial ? "Masa uji coba" : "Periode resmi"} · {formatWibCalendarDate(data.period.start)}
              {" – "}{formatWibCalendarDate(data.period.end)} WIB
            </p>
            <p>
              Satu siklus terjadi saat kamar terisi, kosong, lalu terisi lagi. Hitungan memakai status akhir
              hari sampai kemarin. Median hanya memakai siklus selesai. Hari tanpa data atau belum pasti memutus rangkaian.
            </p>
            <p>
              Tinjau kamar dengan laporan berulang terlebih dahulu. Satu kategori dihitung berulang mulai dua laporan
              pada hari tercatat. Riwayat ini tidak mengidentifikasi penghuni atau menjelaskan alasan pindah.
            </p>
          </div>
          {data.rows.length ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {data.rows.map((row) => <CycleCard key={row.code} row={row} />)}
            </div>
          ) : <p>Belum ada kamar aktif terverifikasi dengan sumber data usaha.</p>}
        </>
      ) : <p>Belum ada hari resmi yang selesai. Periksa lagi setelah pergantian hari WIB.</p>}
    </div>
  );
}
