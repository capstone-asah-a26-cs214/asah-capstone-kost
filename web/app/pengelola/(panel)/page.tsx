import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { DashboardHeader, DashboardView } from "@/components/dashboard/dashboard-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { recentCatalogRooms } from "@/lib/dashboard-recent-rooms";
import { readDashboardExtras } from "@/lib/server/dashboard-reads";
import { AppError } from "@/lib/server/errors";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import { listAdminRooms, type AdminRoom } from "@/lib/server/rooms";
import { KOST_NAME } from "@/lib/server/site";

// /pengelola, the dashboard (spec room-dashboard; panel-figma-v4 R7, R8). The
// session is checked by AdminGate inside Suspense, with a loading view (R4.1,
// R4.2, R5.1). Every room number comes from one read of listAdminRooms per
// request, through the functions of /pengelola/kamar, with no cache (R3.1 to
// R3.3; panel-figma-v4 R7.2, K8). Firestore out of reach for the rooms gives
// a failure message with a retry link, never a 0 or the "no active rooms"
// text (R5.3). The extra reads of the dashboard (maintenance, FAQ, kost
// profile, WhatsApp clicks, "Paling banyak ditanyakan") start together with
// the room read and settle on their own (lib/server/dashboard-reads.ts;
// panel-figma-v4 R7.4, R7.5, R8.7, R9.2). The "Kamar" card takes its rooms
// from the same room read (R9.5).
// Nothing here calls kost-ml (R6.5).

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

async function DashboardSection() {
  // AdminGate has already waited for the request (connection()), so the
  // current time may be read here (design "Risks"). One `now` for every read.
  const now = new Date();
  // Started before the room read is awaited, so both run in parallel.
  const extrasPromise = readDashboardExtras(now);
  // panel-figma-v4 [turunan PF15]: the blue phone header with "Keluar" shows
  // on the failure view too.
  const header = <DashboardHeader kostName={KOST_NAME} today={now.toISOString()} />;
  let rooms: AdminRoom[];
  try {
    rooms = await listAdminRooms();
  } catch (error) {
    // The extra reads are not needed any more; their outcome is ignored.
    void extrasPromise.catch(() => undefined);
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
      <DashboardView
        summary={summarizeDashboard(rooms, now)}
        extras={await extrasPromise}
        recentRooms={recentCatalogRooms(rooms)}
      />
    </div>
  );
}
