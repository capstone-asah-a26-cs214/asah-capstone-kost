import { Suspense } from "react";
import { IndicatorsView } from "@/components/indicators/indicators-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import {
  computeOccupancyIndicators,
  INDICATOR_ROUTES,
  indicatorFilterQuery,
  parseIndicatorFilter,
  summarizeChatEventsWindow,
  summarizeTrafficWindow,
  summarizeUnansweredTopics,
} from "@/lib/business-indicators";
import type { RawSearchParams } from "@/lib/room-filter";
import { listChatEventsWindow } from "@/lib/server/chat-events";
import { AppError } from "@/lib/server/errors";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";
import { listVisitDaysWindow } from "@/lib/server/visits";
import { listWhatsappClickDaysWindow } from "@/lib/server/whatsapp-clicks";

// /pengelola/indikator (spec business-indicators R1, R2.7, R3, R4, R5).
// Admin-only page checked via AdminGate inside Suspense. Reads rooms,
// roomStatusEvents, and 30-day visit/click windows directly on every request
// without caching and without calling kost-ml.

const LOADING_TEXT = "Memuat indikator usaha…";
const FAILED_TITLE = "Indikator usaha belum bisa dimuat";

export default function IndicatorsPage({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
}) {
  return (
    <Suspense fallback={<IndicatorsLoading />}>
      <AdminGate>{() => <IndicatorsSection searchParams={searchParams} />}</AdminGate>
    </Suspense>
  );
}

function IndicatorsLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function IndicatorsSection({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
}) {
  const filter = parseIndicatorFilter(searchParams ? await searchParams : undefined);
  const query = indicatorFilterQuery(filter);
  const retryHref = query ? `${INDICATOR_ROUTES.page}${query}` : INDICATOR_ROUTES.page;
  const now = new Date();

  let rooms: Awaited<ReturnType<typeof listAdminRooms>>;
  let events: Awaited<ReturnType<typeof listRoomStatusEvents>>;
  let visitWindow: Awaited<ReturnType<typeof listVisitDaysWindow>>;
  let clickDays: Awaited<ReturnType<typeof listWhatsappClickDaysWindow>>;
  let chatWindow: Awaited<ReturnType<typeof listChatEventsWindow>>;
  try {
    [rooms, events, visitWindow, clickDays, chatWindow] = await Promise.all([
      listAdminRooms(),
      listRoomStatusEvents(),
      listVisitDaysWindow(now),
      listWhatsappClickDaysWindow(now),
      listChatEventsWindow(now),
    ]);
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title={FAILED_TITLE}
          message={error.message}
          retryHref={retryHref}
        />
      );
    }
    throw error;
  }

  const occupancy = computeOccupancyIndicators(rooms, events, filter, now);
  const traffic = summarizeTrafficWindow(visitWindow.records, clickDays, {
    start: visitWindow.window.start,
    end: visitWindow.window.end,
    days: visitWindow.window.days.length,
  });
  const chat = summarizeChatEventsWindow(chatWindow.records, {
    start: chatWindow.window.start,
    end: chatWindow.window.end,
    days: chatWindow.window.days.length,
  });

  return (
    <IndicatorsView
      filter={filter}
      occupancy={occupancy}
      traffic={traffic}
      chat={chat}
      unanswered={summarizeUnansweredTopics(chatWindow.records)}
    />
  );
}
