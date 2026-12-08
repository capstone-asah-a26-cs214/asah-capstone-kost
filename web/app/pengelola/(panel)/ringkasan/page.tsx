import { Suspense } from "react";
import { OwnerSummaryView } from "@/components/owner-summary/owner-summary-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { computeOwnerSummary, parseSummaryMonth, summaryMonthHref } from "@/lib/owner-summary";
import type { RawSearchParams } from "@/lib/room-filter";
import { listChatEventsForDays } from "@/lib/server/chat-events";
import { AppError } from "@/lib/server/errors";
import { getKostProfile } from "@/lib/server/kost-profile";
import { listMaintenanceLogsForMonth } from "@/lib/server/maintenance-logs";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";
import { listAllVisitDays } from "@/lib/server/visits";
import { listAllWhatsappClickDays } from "@/lib/server/whatsapp-clicks";

// /pengelola/ringkasan?bulan=YYYY-MM (spec owner-insights R1, R2.4, R2.5).
// Admin-only page checked via AdminGate inside Suspense. Reads rooms,
// roomStatusEvents, visits, WhatsApp clicks, chatbot events, and the kost
// profile on every request, without caching and without calling kost-ml.

const LOADING_TEXT = "Memuat ringkasan bulanan…";
const FAILED_TITLE = "Ringkasan bulanan belum bisa dimuat";

export default function OwnerSummaryPage({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<OwnerSummaryLoading />}>
      <AdminGate>{() => <OwnerSummarySection searchParams={searchParams} />}</AdminGate>
    </Suspense>
  );
}

function OwnerSummaryLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function OwnerSummarySection({ searchParams }: { searchParams?: Promise<RawSearchParams> }) {
  const now = new Date();
  const month = parseSummaryMonth(searchParams ? await searchParams : undefined, now);

  let data;
  try {
    const [rooms, events, visitDays, clickDays, chatEvents, profile, maintenanceLogs] = await Promise.all([
      listAdminRooms(),
      listRoomStatusEvents(),
      listAllVisitDays(),
      listAllWhatsappClickDays(),
      listChatEventsForDays(month.start, month.end),
      getKostProfile(),
      listMaintenanceLogsForMonth(month.start, month.end),
    ]);
    data = {
      rooms,
      events,
      visitDays,
      clickDays,
      chatEvents,
      officialDataFrom: profile?.officialDataFrom ?? null,
      maintenanceLogs,
    };
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title={FAILED_TITLE} message={error.message} retryHref={summaryMonthHref(month.month)} />;
    }
    throw error;
  }

  return <OwnerSummaryView summary={computeOwnerSummary(data, month)} />;
}
