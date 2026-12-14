import Link from "next/link";
import { roomEditPath } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { RoomCode } from "@/components/ui/room-code";
import { completenessReasonText } from "@/lib/room-completeness";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import type { PromotionPriority, PromotionPriorityRow } from "@/lib/room-promotion-priority";
import { maintenanceFilterHref, OPEN_STATUS_FILTER } from "@/lib/schemas/maintenance-log";

const groups = [
  ["inspect", "Periksa kondisi"],
  ["complete", "Lengkapi informasi"],
  ["ready", "Siap dibagikan"],
] as const;

const actionClass = buttonClass({ variant: "soft", size: "md" });
const cardClass = "rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink";

export function PromotionPriorityLoading() {
  return <p role="status" className={cardClass}>Memeriksa prioritas promosi…</p>;
}

function PriorityItem({ row }: { row: PromotionPriorityRow }) {
  const { code, openCount, missing, vacantDays } = row;
  const needsWork = openCount > 0 || missing.length > 0;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 last:pb-0">
      <div className={needsWork ? "min-w-0 flex-1 basis-60" : undefined}>
        <strong className="font-semibold"><RoomCode code={code} longClass="text-xs" /></strong>
        {openCount > 0 && <p className="text-ink-2">{openCount} laporan perawatan belum selesai.</p>}
        {missing.length > 0 && <p className="text-ink-2">{completenessReasonText(missing)}.</p>}
      </div>
      {needsWork ? (
        <div className="flex flex-wrap gap-2">
          {openCount > 0 && (
            <Link
              href={maintenanceFilterHref({ status: OPEN_STATUS_FILTER, location: code })}
              prefetch={false}
              aria-label={`Perawatan kamar ${code}`}
              className={actionClass}
            >
              Perawatan
            </Link>
          )}
          {missing.length > 0 && (
            <Link href={roomEditPath(code)} prefetch={false} aria-label={`Ubah kamar ${code}`} className={actionClass}>
              Ubah kamar
            </Link>
          )}
        </div>
      ) : (
        <span className="text-ink-2 tabular-nums">
          {vacantDays === null ? "Lama kosong belum diketahui" : `Tercatat kosong ${vacantDays} hari`}
        </span>
      )}
    </li>
  );
}

// Only the rendered section crosses the client boundary, never the source
// records. A null priority means all available rooms are simulated.
export function PromotionPriorityView({ priority }: { priority: PromotionPriority | null }) {
  const grouped = priority?.groups;
  const failed = priority && (!grouped || priority.historyFailed);
  return (
    <section aria-labelledby="promotion-priority-title" className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="promotion-priority-title" className="text-lg font-semibold">Prioritas promosi</h2>
        <a href="#teks-bagikan" className="inline-flex min-h-11 items-center font-semibold text-primary underline">
          Ke teks bagikan
        </a>
      </div>
      {priority === null && <p>Belum ada kamar asli yang tersedia untuk dinilai.</p>}
      {failed && (
        <div role="alert" className="space-y-2 text-error-ink">
          {!priority.groups && <p>Kondisi perawatan belum dapat diperiksa.</p>}
          {priority.historyFailed && (
            <p>Riwayat status belum dapat dimuat. Lama kosong belum diketahui.</p>
          )}
          <a href={PROMOTION_ROUTES.share} className={buttonClass({ variant: "outline", size: "md" })}>
            Muat ulang
          </a>
        </div>
      )}
      {grouped && groups.map(([key, title]) => {
        const rows = grouped[key];
        return (
          <div key={key} className="mt-4 border-t border-card-line pt-4">
            <h3 className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              {title}
              <span className="rounded-full bg-primary-soft px-3 py-1 text-xs text-primary-strong">
                {rows.length} kamar
              </span>
            </h3>
            {rows.length > 0 && (
              <>
                {key === "ready" && (
                  <p className="mt-2 text-ink-2">
                    Informasi lengkap dan tidak ada laporan terbuka untuk kamar ini.
                    {!priority?.historyFailed && " Kamar yang tercatat paling lama kosong didahulukan."}
                  </p>
                )}
                <ol className="divide-y divide-card-line">
                  {rows.map((row) => <PriorityItem key={row.code} row={row} />)}
                </ol>
              </>
            )}
          </div>
        );
      })}
      <p className="mt-4 rounded-xl bg-page p-3 text-ink-2">
        Teks di bawah tetap memuat semua kamar tersedia. Periksa kembali sebelum mengirim.
      </p>
    </section>
  );
}
