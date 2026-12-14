import Image from "next/image";
import Link from "next/link";
import { roomEditPath } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { sectionTitleClass } from "@/components/ui/form-styles";
import { ArrowRightIcon, ChevronDownIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { completenessReasonText } from "@/lib/room-completeness";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import type { PromotionPriority, PromotionPriorityRow } from "@/lib/room-promotion-priority";
import { maintenanceFilterHref, OPEN_STATUS_FILTER } from "@/lib/schemas/maintenance-log";
import editIcon from "./edit.svg";
import readyIcon from "./ready.svg";
import wrenchIcon from "./wrench.svg";

const groups = [
  ["inspect", "Periksa kondisi", wrenchIcon, "bg-unconfirmed-bg text-unconfirmed-ink"],
  ["complete", "Lengkapi informasi", editIcon, "bg-primary-soft text-primary-strong"],
  ["ready", "Siap dibagikan", readyIcon, "bg-available-bg text-available-ink"],
] as const;

const actionClass = buttonClass({ variant: "soft", size: "md" });
const cardClass = "min-w-0 space-y-4 rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink";

export function PromotionPriorityLoading() {
  return <p role="status" className={cardClass}>Memeriksa prioritas promosi…</p>;
}

function PriorityItem({ row }: { row: PromotionPriorityRow }) {
  const { code, openCount, missing, vacantDays } = row;
  const needsWork = openCount > 0 || missing.length > 0;
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5 last:pb-0">
      <div className="min-w-0 flex-1 basis-56 space-y-0.5">
        <strong className="font-semibold"><RoomCode code={code} longClass="text-xs" /></strong>
        {openCount > 0 && <p className="text-ink-2">{openCount} laporan perawatan belum selesai.</p>}
        {missing.length > 0 && <p className="text-ink-2">{completenessReasonText(missing)}.</p>}
        {!needsWork && (
          <p className="text-ink-2 tabular-nums">
            {vacantDays === null ? "Lama kosong belum diketahui" : `Tercatat kosong ${vacantDays} hari`}
          </p>
        )}
      </div>
      {needsWork && (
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
      <div>
        <h2 id="promotion-priority-title" className={sectionTitleClass}>Prioritas promosi</h2>
        <a href="#teks-bagikan" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary-strong hover:underline">
          Ke teks bagikan
          <ChevronDownIcon className="h-4 w-4 lg:hidden" />
          <ArrowRightIcon className="hidden h-4 w-4 lg:block" />
        </a>
      </div>
      {priority === null && <p>Belum ada kamar asli yang tersedia untuk dinilai.</p>}
      {failed && (
        <div role="alert" className="space-y-2 rounded-xl bg-error-bg p-3 text-error-ink">
          {!priority.groups && <p>Kondisi perawatan belum dapat diperiksa.</p>}
          {priority.historyFailed && (
            <p>Riwayat status belum dapat dimuat. Lama kosong belum diketahui.</p>
          )}
          <a href={PROMOTION_ROUTES.share} className={buttonClass({ variant: "outline", size: "md" })}>
            Muat ulang
          </a>
        </div>
      )}
      {grouped && groups.map(([key, title, icon, tone]) => {
        const rows = grouped[key];
        return (
          <div key={key}>
            <h3 className={`flex min-h-[52px] flex-wrap items-center gap-2 rounded-xl px-3 py-2 font-semibold ${tone}`}>
              <Image src={icon} unoptimized width={18} height={18} alt="" />
              <span className="flex-1">{title}</span>
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium tabular-nums">
                {rows.length} kamar
              </span>
            </h3>
            {rows.length > 0 && (
              <>
                {key === "ready" && (
                  <p className="mt-2.5 text-[13px] leading-5 text-ink-2">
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
    </section>
  );
}
