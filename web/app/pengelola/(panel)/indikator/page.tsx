import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { IndicatorsView } from "@/components/indicators/indicators-view";
import { OccupancyCycles } from "@/components/indicators/occupancy-cycles";
import { ChannelComparisonView } from "@/components/indicators/promotion-channel-insights";
import { AdminGate } from "@/components/panel/admin-gate";
import { DemoSheet } from "@/components/panel/demo-sheet";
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
import { compareDemoDays } from "@/lib/promotion-channel-insights";
import type { RawSearchParams } from "@/lib/room-filter";
import { channelDemoSchema, readDemo } from "@/lib/schemas/panel-demo";
import { listChatEventsWindow } from "@/lib/server/chat-events";
import { AppError } from "@/lib/server/errors";
import { readIndicatorTraffic } from "@/lib/server/indicator-traffic";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";

// /pengelola/indikator (spec business-indicators R1, R2.7, R3, R4, R5).
// Admin-only page checked via AdminGate inside Suspense. Reads rooms,
// roomStatusEvents, traffic, the official start and chat metadata on every
// request without caching and without calling kost-ml.

const LOADING_TEXT = "Memuat indikator usaha…";
const FAILED_TITLE = "Indikator usaha belum bisa dimuat";
declare const CHANNEL_DEMO_JSON: string;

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
  const params = await searchParams;
  const filter = parseIndicatorFilter(params);
  const query = indicatorFilterQuery(filter);
  const retryHref = query ? `${INDICATOR_ROUTES.page}${query}` : INDICATOR_ROUTES.page;
  if (params?.demo !== undefined) {
    const snapshot = params.demo === "1" ? readDemo(CHANNEL_DEMO_JSON, channelDemoSchema) : null;
    const data = snapshot && compareDemoDays(snapshot.records);
    return (
      <DemoSheet title="Contoh perbandingan saluran promosi" returnHref={retryHref}>
        {data && (
          <section className="space-y-3 text-ink print:space-y-2">
            <ChannelComparisonView data={data} demo />
          </section>
        )}
      </DemoSheet>
    );
  }
  if (params?.siklus === "1") return <OccupancyCycles />;
  const now = new Date();

  let rooms: Awaited<ReturnType<typeof listAdminRooms>>;
  let events: Awaited<ReturnType<typeof listRoomStatusEvents>>;
  let trafficData: Awaited<ReturnType<typeof readIndicatorTraffic>>;
  let chatWindow: Awaited<ReturnType<typeof listChatEventsWindow>>;
  try {
    [rooms, events, trafficData, chatWindow] = await Promise.all([
      listAdminRooms(),
      listRoomStatusEvents(),
      readIndicatorTraffic(now),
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
  const { visitWindow, clickDays, channels } = trafficData;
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
      channels={channels}
      hasChannelDemo={Boolean(CHANNEL_DEMO_JSON)}
      chat={chat}
      unanswered={summarizeUnansweredTopics(chatWindow.records)}
    />
  );
}
