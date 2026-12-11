import { Suspense } from "react";
import { DashboardHeader, DashboardView, type DashboardMaintenance } from "@/components/dashboard/dashboard-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { summarizeOpenMaintenance } from "@/lib/maintenance-summary";
import { todayWibDay } from "@/lib/schemas/maintenance-log";
import { AppError } from "@/lib/server/errors";
import { listOpenMaintenanceLogs } from "@/lib/server/maintenance-logs";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import { listAdminRooms, type AdminRoom } from "@/lib/server/rooms";
import { KOST_NAME } from "@/lib/server/site";

// /pengelola, the dashboard (spec room-dashboard). The session is checked by
// AdminGate inside Suspense, with a loading view (R4.1, R4.2, R5.1). Every
// number comes from one read of listAdminRooms per request, through the
// functions of /pengelola/kamar, with no cache (R3.1 to R3.3). Firestore out
// of reach gives a failure message with a retry link, never a 0 or the "no
// active rooms" text (R5.3). Nothing here calls kost-ml (R6.5). The card of
// open maintenance notes (spec maintenance-log R6) is a second, separate read.

const DASHBOARD_PATH = "/pengelola";
// [turunan D1]
const DASHBOARD_LOADING_TEXT = "Memuat ringkasan kamar…";
const DASHBOARD_FAILED_TITLE = "Ringkasan kamar belum bisa dimuat";

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AdminGate>{() => <DashboardSection />}</AdminGate>
    </Suspense>
  );
}

function DashboardLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {DASHBOARD_LOADING_TEXT}
    </p>
  );
}

// maintenance-log R6.3: the maintenance card reads on its own; when only that
// read fails, the card says so and the rest of the dashboard stays.
async function readOpenMaintenance(now: Date): Promise<DashboardMaintenance> {
  try {
    return summarizeOpenMaintenance(await listOpenMaintenanceLogs(), todayWibDay(now));
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return "failed";
    throw error;
  }
}

async function DashboardSection() {
  // AdminGate has already waited for the request (connection()), so the
  // current time may be read here (design "Risks").
  const now = new Date();
  const maintenancePromise = readOpenMaintenance(now);
  // panel-figma-v4 [turunan PF15]: the blue phone header with "Keluar" shows
  // on the failure view too.
  const header = <DashboardHeader kostName={KOST_NAME} today={now.toISOString()} />;
  let rooms: AdminRoom[];
  try {
    rooms = await listAdminRooms();
  } catch (error) {
    // The maintenance read is not needed any more; its outcome is ignored.
    void maintenancePromise.catch(() => undefined);
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <div className="space-y-5">
          {header}
          <LoadFailed title={DASHBOARD_FAILED_TITLE} message={error.message} retryHref={DASHBOARD_PATH} />
        </div>
      );
    }
    throw error;
  }
  return (
    <div className="space-y-5">
      {header}
      <DashboardView summary={summarizeDashboard(rooms, now)} maintenance={await maintenancePromise} />
    </div>
  );
}
