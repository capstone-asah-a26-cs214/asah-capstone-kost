import { Suspense } from "react";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { AppError } from "@/lib/server/errors";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import { listAdminRooms, type AdminRoom } from "@/lib/server/rooms";

// /pengelola, the dashboard (spec room-dashboard). The session is checked by
// AdminGate inside Suspense, with a loading view (R4.1, R4.2, R5.1). Every
// number comes from one read of listAdminRooms per request, through the
// functions of /pengelola/kamar, with no cache (R3.1 to R3.3). Firestore out
// of reach gives a failure message with a retry link, never a 0 or the "no
// active rooms" text (R5.3). Nothing here calls kost-ml (R6.5).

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
  let rooms: AdminRoom[];
  try {
    rooms = await listAdminRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title={DASHBOARD_FAILED_TITLE} message={error.message} retryHref={DASHBOARD_PATH} />;
    }
    throw error;
  }
  // AdminGate has already waited for the request (connection()), so the
  // current time may be read here (design "Risks").
  return <DashboardView summary={summarizeDashboard(rooms, new Date())} />;
}
