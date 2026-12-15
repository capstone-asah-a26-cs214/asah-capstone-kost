import Link from "next/link";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { MaintenanceManager } from "@/components/panel/maintenance-manager";
import { LoadFailed } from "@/components/rooms/load-failed";
import { pageTitleClass } from "@/components/ui/form-styles";
import type { RawSearchParams } from "@/lib/room-filter";
import {
  filterMaintenanceLogs,
  MAINTENANCE_TITLE,
  maintenanceFilterHref,
  parseMaintenanceFilter,
  todayWibDay,
  type MaintenanceLog,
} from "@/lib/schemas/maintenance-log";
import { AppError } from "@/lib/server/errors";
import { listMaintenanceLogs } from "@/lib/server/maintenance-logs";
import { listAdminRooms } from "@/lib/server/rooms";

// /pengelola/perawatan (spec maintenance-log R1 to R5). Manager-only page
// checked by AdminGate inside Suspense; read on every request, never cached,
// never public, and never sent to kost-ml.

const LOADING_TEXT = "Memuat catatan perawatan…";
const FAILED_TITLE = "Catatan perawatan belum bisa dimuat";

export default function MaintenancePage({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<MaintenanceLoading />}>
      <AdminGate>{() => <MaintenanceSection searchParams={searchParams} />}</AdminGate>
    </Suspense>
  );
}

function MaintenanceLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function MaintenanceSection({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  const filter = parseMaintenanceFilter(searchParams ? await searchParams : undefined);
  let logs: MaintenanceLog[];
  let roomCodes: string[];
  try {
    const [allLogs, rooms] = await Promise.all([listMaintenanceLogs(), listAdminRooms()]);
    logs = allLogs;
    roomCodes = rooms.map((room) => room.code);
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title={FAILED_TITLE} message={error.message} retryHref={maintenanceFilterHref(filter)} />;
    }
    throw error;
  }

  return (
    <div className="space-y-5">
      <Link
        href="/pengelola"
        className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
      >
        Kembali ke ringkasan
      </Link>

      <header className="space-y-1.5">
        <h1 className={pageTitleClass}>{MAINTENANCE_TITLE}</h1>
        <p className="text-sm text-ink-2">
          Catat kerusakan atau perawatan kamar dan area bersama, lalu perbarui statusnya sampai selesai. Catatan ini
          hanya terlihat di panel pengelola, tidak tampil di katalog, dan tidak dipakai chatbot.
        </p>
      </header>

      {/* AdminGate has already waited for the request (connection()), so the
          current time may be read here. */}
      <MaintenanceManager
        logs={filterMaintenanceLogs(logs, filter)}
        totalCount={logs.length}
        roomCodes={roomCodes}
        filter={filter}
        today={todayWibDay()}
      />
    </div>
  );
}
