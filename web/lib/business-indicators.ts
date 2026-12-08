// Pure business-indicator calculations and GET filter parsing for
// /pengelola/indikator (spec business-indicators R1.3 to R1.8, R2.7; BI2, BI3).
// Plain TypeScript without server or browser dependencies, using fixed +07:00
// (WIB) calendar arithmetic independent of the process time zone.

import {
  AC_FILTER_VALUES,
  HOUSE_FILTER_VALUES,
  type RawSearchParams,
} from "@/lib/room-filter";
import { nearestTopicLabel, type NearestTopic } from "@/lib/chat-topics";
import { shownStatus } from "@/lib/room-format";
import type { HouseLocation, RoomSource, RoomStatus, VerificationStatus } from "@/lib/schemas/room";
import {
  FILTER_USAGE_KEYS,
  FILTER_USAGE_LABELS,
  TRAFFIC_SOURCE_LABELS,
  TRAFFIC_SOURCES,
  type FilterUsageKey,
  type TrafficSource,
} from "@/lib/traffic-source";

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const INDICATOR_ROUTES = {
  page: "/pengelola/indikator",
  download: "/pengelola/indikator/unduh",
} as const;

export const INDICATOR_PAGE_TITLE = "Indikator usaha";
export const INDICATOR_OCCUPANCY_TITLE = "Keterisian & kamar kosong";
export const INDICATOR_TRAFFIC_TITLE = "Sumber promosi & minat saringan (30 hari terakhir)";
export const INDICATOR_CHATBOT_TITLE = "Aktivitas chatbot (30 hari terakhir)";
export const INDICATOR_DOWNLOAD_TITLE = "Unduh data untuk analisis (CSV)";

export const INDICATOR_NO_REAL_ROOMS_MESSAGE =
  "Belum ada kamar asli terverifikasi untuk dihitung indikator keterisiannya.";
export const INDICATOR_NO_MATCHING_ROOMS_MESSAGE =
  "Tidak ada kamar asli terverifikasi yang cocok dengan saringan ini.";
export const INDICATOR_RECORDED_DISCLAIMER =
  "Angka hanya dihitung sejak tanggal catatan pertama tiap kamar dan tidak mencerminkan masa sebelum pencatatan.";
export const INDICATOR_TRAFFIC_DISCLAIMER =
  "Angka kunjungan dan klik WhatsApp bukan jumlah penyewa atau pemesanan. Pencatatan hanya berjalan saat JavaScript aktif di browser dan bisa tidak lengkap.";
export const INDICATOR_CHATBOT_EMPTY_MESSAGE =
  "Belum ada pertanyaan chatbot pada periode ini.";
export const INDICATOR_CHATBOT_PRIVACY_NOTE =
  "Tabel ini hanya memakai metadata jawaban chatbot, tanpa teks pertanyaan atau identitas pengunjung. Teks jawaban (bukan pertanyaan) yang sudah disamarkan bisa diperiksa di halaman Riwayat jawaban chatbot.";
export const INDICATOR_UNANSWERED_TITLE = "Topik chatbot yang belum terjawab (30 hari terakhir)";
export const INDICATOR_UNANSWERED_EMPTY_MESSAGE =
  "Belum ada pertanyaan yang tidak terjawab, terjawab sebagian, atau dialihkan ke pengelola pada periode ini.";
export const INDICATOR_UNANSWERED_NOTE =
  "Topik adalah perkiraan terdekat dari chatbot, bukan isi pertanyaan. Teks pertanyaan pengunjung tidak disimpan. Topik yang sering muncul di sini bisa ditambahkan sebagai FAQ.";
export const INDICATOR_CSV_PRIVACY_NOTE =
  "Berkas CSV berformat UTF-8 dan tidak memuat data pribadi penghuni maupun pengelola.";
export const INDICATOR_DOWNLOAD_STATUS_LABEL = "Unduh riwayat status (CSV)";
export const INDICATOR_DOWNLOAD_DAILY_LABEL = "Unduh rekap harian (CSV)";
export const INDICATOR_APPLY_FILTER_LABEL = "Terapkan";
export const INDICATOR_RESET_FILTER_LABEL = "Reset filter";
export const INDICATOR_NO_AVAILABLE_ROOMS_MESSAGE =
  "Tidak ada kamar asli terverifikasi berstatus tersedia saat ini.";

export const INDICATOR_FILTER_PARAMS = {
  house: "rumah",
  ac: "ac",
  period: "periode",
} as const;

export const INDICATOR_PERIOD_VALUES = {
  oneMonth: "1-bulan",
  threeMonths: "3-bulan",
  sixMonths: "6-bulan",
} as const;

export type IndicatorPeriodMonths = 1 | 3 | 6;

export const INDICATOR_PERIOD_OPTIONS: ReadonlyArray<{
  value: string;
  months: IndicatorPeriodMonths;
  label: string;
}> = [
  { value: INDICATOR_PERIOD_VALUES.oneMonth, months: 1, label: "Bulan ini" },
  { value: INDICATOR_PERIOD_VALUES.threeMonths, months: 3, label: "3 bulan terakhir" },
  { value: INDICATOR_PERIOD_VALUES.sixMonths, months: 6, label: "6 bulan terakhir" },
];

export const DEFAULT_INDICATOR_PERIOD_MONTHS: IndicatorPeriodMonths = 3;

export type IndicatorFilter = {
  house: HouseLocation | null;
  ac: boolean | null;
  periodMonths: IndicatorPeriodMonths;
};

export const DEFAULT_INDICATOR_FILTER: IndicatorFilter = {
  house: null,
  ac: null,
  periodMonths: DEFAULT_INDICATOR_PERIOD_MONTHS,
};

function firstParam(raw: RawSearchParams | undefined, key: string): string | undefined {
  if (!raw || !Object.prototype.hasOwnProperty.call(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return undefined;
}

// [turunan BI3] Safely parses GET query parameters for /pengelola/indikator.
// Unknown keys or invalid values fall back to defaults without ever throwing.
export function parseIndicatorFilter(raw?: RawSearchParams): IndicatorFilter {
  const houseRaw = firstParam(raw, INDICATOR_FILTER_PARAMS.house);
  const acRaw = firstParam(raw, INDICATOR_FILTER_PARAMS.ac);
  const periodRaw = firstParam(raw, INDICATOR_FILTER_PARAMS.period);

  const house: HouseLocation | null =
    houseRaw === HOUSE_FILTER_VALUES.front
      ? "front"
      : houseRaw === HOUSE_FILTER_VALUES.back
        ? "back"
        : null;
  const ac =
    acRaw === AC_FILTER_VALUES.yes ? true : acRaw === AC_FILTER_VALUES.no ? false : null;
  const periodMonths: IndicatorPeriodMonths =
    periodRaw === INDICATOR_PERIOD_VALUES.oneMonth
      ? 1
      : periodRaw === INDICATOR_PERIOD_VALUES.sixMonths
        ? 6
        : DEFAULT_INDICATOR_PERIOD_MONTHS;

  return { house, ac, periodMonths };
}

export function periodParamValue(months: IndicatorPeriodMonths): string {
  if (months === 1) return INDICATOR_PERIOD_VALUES.oneMonth;
  if (months === 6) return INDICATOR_PERIOD_VALUES.sixMonths;
  return INDICATOR_PERIOD_VALUES.threeMonths;
}

export function hasNonDefaultIndicatorFilter(filter: IndicatorFilter): boolean {
  return (
    filter.house !== null ||
    filter.ac !== null ||
    filter.periodMonths !== DEFAULT_INDICATOR_PERIOD_MONTHS
  );
}

export function indicatorFilterQuery(filter: IndicatorFilter): string {
  const params = new URLSearchParams();
  if (filter.house === "front") params.set(INDICATOR_FILTER_PARAMS.house, HOUSE_FILTER_VALUES.front);
  else if (filter.house === "back") params.set(INDICATOR_FILTER_PARAMS.house, HOUSE_FILTER_VALUES.back);
  if (filter.ac === true) params.set(INDICATOR_FILTER_PARAMS.ac, AC_FILTER_VALUES.yes);
  else if (filter.ac === false) params.set(INDICATOR_FILTER_PARAMS.ac, AC_FILTER_VALUES.no);
  if (filter.periodMonths !== DEFAULT_INDICATOR_PERIOD_MONTHS) {
    params.set(INDICATOR_FILTER_PARAMS.period, periodParamValue(filter.periodMonths));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

// Fixed +07:00 (WIB) date string YYYY-MM-DD from Date or ISO string.
export function toWibDateString(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

// Fixed +07:00 ISO timestamp YYYY-MM-DDTHH:mm:ss+07:00 for CSV export.
export function toWibIsoTimestamp(value: Date | string | null | undefined): string {
  if (!value) return "";
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  if (!Number.isFinite(ms)) return "";
  return `${new Date(ms + WIB_OFFSET_MS).toISOString().slice(0, 19)}+07:00`;
}

function parseYmdUtcMs(ymd: string): number {
  return Date.parse(`${ymd}T12:00:00.000Z`);
}

export function diffWibDays(startYmd: string, endYmd: string): number {
  return Math.round((parseYmdUtcMs(endYmd) - parseYmdUtcMs(startYmd)) / DAY_MS);
}

function addWibDays(ymd: string, days: number): string {
  return new Date(parseYmdUtcMs(ymd) + days * DAY_MS).toISOString().slice(0, 10);
}

export function formatWibCalendarDate(ymd: string): string {
  const ms = Date.parse(`${ymd}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return ymd;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function formatWibMonthLabel(ym: string): string {
  const ms = Date.parse(`${ym}-01T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return ym;
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function formatPercentId(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return "—";
  const pct = Math.round(rate * 1000) / 10;
  return `${pct.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
}

export function vacantDaysText(days: number): string {
  return days === 0 ? "Kosong sejak hari ini (0 hari)" : `Kosong sejak ${days} hari`;
}

export function dataRecordedSinceText(ymd: string): string {
  return `Data tercatat sejak ${formatWibCalendarDate(ymd)}`;
}

// Lists the last `months` WIB calendar months ending with the month of `todayWib`,
// oldest first (e.g. ["2026-10", "2026-11", "2026-12"]).
export function recentWibMonths(todayWib: string, months: IndicatorPeriodMonths): string[] {
  const year = Number(todayWib.slice(0, 4));
  const monthIndex = Number(todayWib.slice(5, 7)) - 1;
  const result: string[] = [];
  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(year, monthIndex - offset, 1));
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    result.push(`${y}-${m}`);
  }
  return result;
}

export type IndicatorRoom = {
  code: string;
  roomType: string;
  houseLocation: HouseLocation;
  hasAc: boolean;
  status: RoomStatus;
  statusUpdatedAt: string | null;
  verificationStatus: VerificationStatus;
  isActive: boolean;
  dataSource: RoomSource;
  statusSource: RoomSource;
};

export type IndicatorStatusEvent = {
  id: string;
  roomCode: string;
  kind: "created" | "status" | "verified" | "active";
  from: string | null;
  to: string;
  at: string | null;
  isSimulated: boolean;
};

export type MonthlyOccupancyRow = {
  monthKey: string;
  monthLabel: string;
  occupiedDays: number;
  availableDays: number;
  unconfirmedDays: number;
  occupancyRate: number | null;
};

export type VacantRoomRow = {
  code: string;
  roomType: string;
  houseLocation: HouseLocation;
  hasAc: boolean;
  vacantSinceWib: string | null;
  vacantDays: number | null;
};

export type OccupancyIndicators = {
  hasRealVerifiedRooms: boolean;
  hasMatchingRooms: boolean;
  dataRecordedSince: string | null;
  months: MonthlyOccupancyRow[];
  vacantRooms: VacantRoomRow[];
  longestVacantRoom: VacantRoomRow | null;
};

type DayState = {
  active: boolean;
  verified: boolean;
  status: RoomStatus;
};

function isRealRoom(room: Pick<IndicatorRoom, "dataSource" | "statusSource">): boolean {
  return room.dataSource !== "simulated" && room.statusSource !== "simulated";
}

function matchesRoomFilter(room: Pick<IndicatorRoom, "houseLocation" | "hasAc">, filter: IndicatorFilter): boolean {
  if (filter.house !== null && room.houseLocation !== filter.house) return false;
  if (filter.ac !== null && room.hasAc !== filter.ac) return false;
  return true;
}

function compareEventsAsc(a: IndicatorStatusEvent, b: IndicatorStatusEvent): number {
  const timeA = a.at ?? "";
  const timeB = b.at ?? "";
  if (timeA !== timeB) return timeA < timeB ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function applyEvent(state: DayState, event: IndicatorStatusEvent): void {
  if (event.kind === "created") {
    state.active = true;
    state.verified = false;
    state.status = "unconfirmed";
  } else if (event.kind === "status") {
    state.status = shownStatus(event.to);
  } else if (event.kind === "verified") {
    state.verified = event.to === "verified";
  } else if (event.kind === "active") {
    state.active = event.to === "active";
    // Mirror reactivateRoom() in web/lib/server/rooms.ts (BI1).
    if (state.active) state.status = "unconfirmed";
  }
}

// Reconstructs the room's state right before the earliest recorded event by
// stepping backward from its current stored state.
function inferInitialStateBeforeEvents(
  room: IndicatorRoom,
  sortedEvents: readonly IndicatorStatusEvent[],
): DayState {
  const state: DayState = {
    active: room.isActive === true,
    verified: room.verificationStatus === "verified",
    status: shownStatus(room.status),
  };
  for (let index = sortedEvents.length - 1; index >= 0; index -= 1) {
    const event = sortedEvents[index];
    if (event.kind === "created") {
      state.active = true;
      state.verified = false;
      state.status = "unconfirmed";
      break;
    }
    if (event.kind === "status" && event.from !== null) {
      state.status = shownStatus(event.from);
    } else if (event.kind === "verified" && event.from !== null) {
      state.verified = event.from === "verified";
    } else if (event.kind === "active" && event.from !== null) {
      state.active = event.from === "active";
    }
  }
  return state;
}

function computeVacantSinceWib(
  room: IndicatorRoom,
  sortedEvents: readonly IndicatorStatusEvent[],
): string | null {
  let streakAt: string | null = room.statusUpdatedAt;
  for (let index = sortedEvents.length - 1; index >= 0; index -= 1) {
    const event = sortedEvents[index];
    if (event.kind === "status") {
      if (shownStatus(event.to) === "available") {
        streakAt = event.at ?? streakAt;
        if (event.from === null || shownStatus(event.from) !== "available") {
          break;
        }
      } else {
        break;
      }
    } else if (event.kind === "active" && event.to === "active") {
      break;
    } else if (event.kind === "created") {
      break;
    }
  }
  return toWibDateString(streakAt);
}

// [turunan BI2] Computes monthly WIB occupancy, unconfirmed days, earliest
// recording date, and vacant-since durations from rooms + roomStatusEvents.
export function computeOccupancyIndicators(
  rooms: readonly IndicatorRoom[],
  events: readonly IndicatorStatusEvent[],
  filter: IndicatorFilter,
  now: Date = new Date(),
): OccupancyIndicators {
  const todayWib = toWibDateString(now) as string;
  const monthKeys = recentWibMonths(todayWib, filter.periodMonths);
  const monthBuckets = new Map<
    string,
    { occupiedDays: number; availableDays: number; unconfirmedDays: number }
  >(monthKeys.map((key) => [key, { occupiedDays: 0, availableDays: 0, unconfirmedDays: 0 }]));

  const eventsByRoom = new Map<string, IndicatorStatusEvent[]>();
  for (const event of events) {
    if (!event.at || event.isSimulated) continue;
    const list = eventsByRoom.get(event.roomCode);
    if (list) list.push(event);
    else eventsByRoom.set(event.roomCode, [event]);
  }
  for (const list of eventsByRoom.values()) list.sort(compareEventsAsc);

  const realRooms = rooms.filter(isRealRoom);
  const hasAnyRealVerifiedCurrently = realRooms.some(
    (room) => room.isActive && room.verificationStatus === "verified",
  );
  const filteredRealRooms = realRooms.filter((room) => matchesRoomFilter(room, filter));

  let dataRecordedSince: string | null = null;
  let totalVerifiedRoomDaysAll = 0;
  let totalVerifiedRoomDaysFiltered = 0;
  const vacantRooms: VacantRoomRow[] = [];

  for (const room of realRooms) {
    const matches = matchesRoomFilter(room, filter);
    const roomEvents = eventsByRoom.get(room.code) ?? [];

    let firstRecordedDate: string | null = null;
    if (roomEvents.length > 0) {
      const earliestEventDate = toWibDateString(roomEvents[0].at);
      if (roomEvents[0].kind === "created") {
        firstRecordedDate = earliestEventDate;
      } else {
        const statusDate = toWibDateString(room.statusUpdatedAt);
        if (statusDate && earliestEventDate) {
          firstRecordedDate = statusDate < earliestEventDate ? statusDate : earliestEventDate;
        } else {
          firstRecordedDate = earliestEventDate ?? statusDate;
        }
      }
    } else {
      firstRecordedDate = toWibDateString(room.statusUpdatedAt);
    }

    if (firstRecordedDate && firstRecordedDate <= todayWib) {
      const state = inferInitialStateBeforeEvents(room, roomEvents);
      let eventIdx = 0;
      const totalDays = diffWibDays(firstRecordedDate, todayWib);

      for (let offset = 0; offset <= totalDays; offset += 1) {
        const day = addWibDays(firstRecordedDate, offset);
        while (eventIdx < roomEvents.length) {
          const eventDay = toWibDateString(roomEvents[eventIdx].at);
          if (eventDay && eventDay <= day) {
            applyEvent(state, roomEvents[eventIdx]);
            eventIdx += 1;
          } else {
            break;
          }
        }

        if (!state.active || !state.verified) continue;
        totalVerifiedRoomDaysAll += 1;

        if (!matches) continue;
        totalVerifiedRoomDaysFiltered += 1;
        if (dataRecordedSince === null || day < dataRecordedSince) {
          dataRecordedSince = day;
        }

        const bucket = monthBuckets.get(day.slice(0, 7));
        if (!bucket) continue;
        if (state.status === "occupied") bucket.occupiedDays += 1;
        else if (state.status === "available") bucket.availableDays += 1;
        else bucket.unconfirmedDays += 1;
      }
    }

    if (
      matches &&
      room.isActive &&
      room.verificationStatus === "verified" &&
      shownStatus(room.status) === "available"
    ) {
      const vacantSinceWib = computeVacantSinceWib(room, roomEvents);
      const vacantDays =
        vacantSinceWib !== null ? Math.max(0, diffWibDays(vacantSinceWib, todayWib)) : null;
      vacantRooms.push({
        code: room.code,
        roomType: room.roomType,
        houseLocation: room.houseLocation,
        hasAc: room.hasAc,
        vacantSinceWib,
        vacantDays,
      });
    }
  }

  vacantRooms.sort((a, b) => {
    const daysA = a.vacantDays ?? -1;
    const daysB = b.vacantDays ?? -1;
    if (daysB !== daysA) return daysB - daysA;
    return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
  });

  const hasRealVerifiedRooms = hasAnyRealVerifiedCurrently || totalVerifiedRoomDaysAll > 0;
  const hasMatchingRooms =
    filteredRealRooms.some((room) => room.isActive && room.verificationStatus === "verified") ||
    totalVerifiedRoomDaysFiltered > 0;

  const months: MonthlyOccupancyRow[] = monthKeys.map((monthKey) => {
    const bucket = monthBuckets.get(monthKey)!;
    const denom = bucket.occupiedDays + bucket.availableDays;
    return {
      monthKey,
      monthLabel: formatWibMonthLabel(monthKey),
      occupiedDays: bucket.occupiedDays,
      availableDays: bucket.availableDays,
      unconfirmedDays: bucket.unconfirmedDays,
      occupancyRate: denom > 0 ? bucket.occupiedDays / denom : null,
    };
  });

  return {
    hasRealVerifiedRooms,
    hasMatchingRooms,
    dataRecordedSince,
    months,
    vacantRooms,
    longestVacantRoom: vacantRooms.length > 0 ? vacantRooms[0] : null,
  };
}

export type VisitDayRecord = {
  day: string;
  sources: Partial<Record<TrafficSource, number>>;
  pages: Partial<Record<"katalog" | "kamar" | "biaya_dan_aturan", number>>;
  rooms: Record<string, number>;
  filters: Partial<Record<FilterUsageKey, number>>;
};

export type ClickDaySourceRecord = {
  day: string;
  bySource: Partial<Record<TrafficSource, number>>;
};

export type TrafficSourceRow = {
  source: TrafficSource;
  label: string;
  visits: number;
  whatsappClicks: number;
  clicksPerVisit: number | null;
};

export type FilterUsageRow = {
  key: FilterUsageKey;
  label: string;
  count: number;
};

export type TrafficSummary = {
  period: { start: string; end: string; days: number };
  bySource: TrafficSourceRow[];
  totalVisits: number;
  totalWhatsappClicks: number;
  catalogVisits: number;
  roomVisits: number;
  filterUsage: FilterUsageRow[];
};

function safeCount(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function summarizeTrafficWindow(
  visitDays: readonly VisitDayRecord[],
  clickDays: readonly ClickDaySourceRecord[],
  period: { start: string; end: string; days: number },
): TrafficSummary {
  const visitsBySource: Record<TrafficSource, number> = {
    poster: 0,
    bagikan: 0,
    tautan: 0,
    langsung: 0,
  };
  const clicksBySource: Record<TrafficSource, number> = {
    poster: 0,
    bagikan: 0,
    tautan: 0,
    langsung: 0,
  };
  const filterCounts: Record<FilterUsageKey, number> = {
    ac: 0,
    kmd: 0,
    rumah: 0,
    tersedia: 0,
  };
  let catalogVisits = 0;
  let roomVisits = 0;

  for (const record of visitDays) {
    for (const source of TRAFFIC_SOURCES) {
      visitsBySource[source] += safeCount(record.sources[source]);
    }
    catalogVisits += safeCount(record.pages.katalog);
    roomVisits += safeCount(record.pages.kamar);
    for (const key of FILTER_USAGE_KEYS) {
      filterCounts[key] += safeCount(record.filters[key]);
    }
  }

  for (const record of clickDays) {
    for (const source of TRAFFIC_SOURCES) {
      clicksBySource[source] += safeCount(record.bySource[source]);
    }
  }

  const bySource: TrafficSourceRow[] = TRAFFIC_SOURCES.map((source) => {
    const visits = visitsBySource[source];
    const whatsappClicks = clicksBySource[source];
    return {
      source,
      label: TRAFFIC_SOURCE_LABELS[source],
      visits,
      whatsappClicks,
      clicksPerVisit: visits > 0 ? whatsappClicks / visits : null,
    };
  });

  const totalVisits = bySource.reduce((sum, row) => sum + row.visits, 0);
  const totalWhatsappClicks = bySource.reduce((sum, row) => sum + row.whatsappClicks, 0);

  const filterUsage: FilterUsageRow[] = FILTER_USAGE_KEYS.map((key) => ({
    key,
    label: FILTER_USAGE_LABELS[key],
    count: filterCounts[key],
  }));

  return {
    period,
    bySource,
    totalVisits,
    totalWhatsappClicks,
    catalogVisits,
    roomVisits,
    filterUsage,
  };
}

// ---------------------------------------------------------------------------
// 30-day chatbot metadata summary (spec 11 R7.5)

export type ChatEventGeneratedBy = "generative" | "static_faq" | "web_fallback";
// chatbot-rag R4.2 (contract 0.10; "computed" since 0.16). Not shown on the dashboard yet.
export type ChatEventAnswerPath = "retrieval" | "keyword" | "computed" | "fallback";

export type ChatEventRecord = {
  day: string;
  intent: string | null;
  isConfident: boolean | null;
  generatedBy: ChatEventGeneratedBy;
  fallbackReason: string | null;
  roomCodesCount: number;
  // null for events written before contract 0.10.
  answerPath?: ChatEventAnswerPath | null;
  // Contract 0.11 reply type (spec chatbot-conversation R7.2); null for
  // events written before it. Metadata only, never the conversation.
  replyType?: string | null;
  // Contract 0.16 partial-answer flag; null for events written before it.
  partial?: boolean | null;
  // Contract 0.22 nearest topic (owner-insights R3.3); null before it.
  nearestTopic?: NearestTopic | null;
};

export const CHAT_INTENT_KEYS = [
  "price",
  "facilities",
  "availability",
  "location_and_contact",
  "ambiguous_or_general",
  "house_rules",
  "out_of_scope",
  "unknown",
  "unavailable",
] as const;

export type ChatIntentRowKey = (typeof CHAT_INTENT_KEYS)[number];

export const CHAT_INTENT_LABELS: Readonly<Record<ChatIntentRowKey, string>> = {
  price: "Harga sewa (price)",
  facilities: "Fasilitas kamar (facilities)",
  availability: "Ketersediaan kamar (availability)",
  location_and_contact: "Lokasi & kontak (location_and_contact)",
  ambiguous_or_general: "Perlu klarifikasi (ambiguous_or_general)",
  house_rules: "Aturan kost (house_rules)",
  out_of_scope: "Di luar cakupan (out_of_scope)",
  unknown: "Keyakinan rendah (unknown)",
  unavailable: "Layanan tidak tersedia",
};

export type ChatIntentRow = {
  intent: ChatIntentRowKey;
  label: string;
  count: number;
};

export type ChatActivitySummary = {
  period: { start: string; end: string; days: number };
  totalQuestions: number;
  generativeCount: number;
  fallbackOrFaqCount: number;
  generativeRate: number | null;
  fallbackOrFaqRate: number | null;
  byIntent: ChatIntentRow[];
};

const KNOWN_INTENT_SET: ReadonlySet<string> = new Set(CHAT_INTENT_KEYS);

export function summarizeChatEventsWindow(
  events: readonly ChatEventRecord[],
  period: { start: string; end: string; days: number },
): ChatActivitySummary {
  const counts: Record<ChatIntentRowKey, number> = {
    price: 0,
    facilities: 0,
    availability: 0,
    location_and_contact: 0,
    ambiguous_or_general: 0,
    house_rules: 0,
    out_of_scope: 0,
    unknown: 0,
    unavailable: 0,
  };

  let generativeCount = 0;
  let fallbackOrFaqCount = 0;

  for (const event of events) {
    if (event.generatedBy === "generative") {
      generativeCount += 1;
    } else {
      fallbackOrFaqCount += 1;
    }

    if (event.intent === null || event.intent === "") {
      counts.unavailable += 1;
    } else if (KNOWN_INTENT_SET.has(event.intent)) {
      counts[event.intent as ChatIntentRowKey] += 1;
    } else {
      counts.unknown += 1;
    }
  }

  const totalQuestions = generativeCount + fallbackOrFaqCount;
  const byIntent: ChatIntentRow[] = CHAT_INTENT_KEYS.map((intent) => ({
    intent,
    label: CHAT_INTENT_LABELS[intent],
    count: counts[intent],
  }));

  return {
    period,
    totalQuestions,
    generativeCount,
    fallbackOrFaqCount,
    generativeRate: totalQuestions > 0 ? generativeCount / totalQuestions : null,
    fallbackOrFaqRate: totalQuestions > 0 ? fallbackOrFaqCount / totalQuestions : null,
    byIntent,
  };
}

// ---------------------------------------------------------------------------
// Unanswered chatbot topics (spec owner-insights R3.5)

export type UnansweredTopicRow = {
  topic: NearestTopic | null;
  label: string;
  noData: number;
  partial: number;
  handoff: number;
  total: number;
};

// Only no_data, a partial answer, and handoff count; one row per nearest
// topic, events without one under "Tidak tercatat". Most first, then label.
export function summarizeUnansweredTopics(events: readonly ChatEventRecord[]): UnansweredTopicRow[] {
  const rows = new Map<string, UnansweredTopicRow>();
  for (const event of events) {
    const kind =
      event.replyType === "no_data"
        ? "noData"
        : event.replyType === "handoff"
          ? "handoff"
          : event.replyType === "answer" && event.partial === true
            ? "partial"
            : null;
    if (kind === null) continue;
    const topic = event.nearestTopic ?? null;
    const key = topic ?? "";
    let row = rows.get(key);
    if (!row) {
      row = { topic, label: nearestTopicLabel(topic), noData: 0, partial: 0, handoff: 0, total: 0 };
      rows.set(key, row);
    }
    row[kind] += 1;
    row.total += 1;
  }
  return [...rows.values()].sort((a, b) =>
    b.total !== a.total ? b.total - a.total : a.label.localeCompare(b.label, "id"),
  );
}

// ---------------------------------------------------------------------------
// Room state on a given WIB day (spec owner-insights R1.3 to R1.5), replaying
// the same events and the same rules as computeOccupancyIndicators.

export function isRealIndicatorRoom(room: Pick<IndicatorRoom, "dataSource" | "statusSource">): boolean {
  return isRealRoom(room);
}

// The non-simulated events of each room, oldest first.
export function eventsByRoomSorted(events: readonly IndicatorStatusEvent[]): Map<string, IndicatorStatusEvent[]> {
  const byRoom = new Map<string, IndicatorStatusEvent[]>();
  for (const event of events) {
    if (!event.at || event.isSimulated) continue;
    const list = byRoom.get(event.roomCode);
    if (list) list.push(event);
    else byRoom.set(event.roomCode, [event]);
  }
  for (const list of byRoom.values()) list.sort(compareEventsAsc);
  return byRoom;
}

function firstRecordedDateOf(room: IndicatorRoom, sortedEvents: readonly IndicatorStatusEvent[]): string | null {
  if (sortedEvents.length === 0) return toWibDateString(room.statusUpdatedAt);
  const earliestEventDate = toWibDateString(sortedEvents[0].at);
  if (sortedEvents[0].kind === "created") return earliestEventDate;
  const statusDate = toWibDateString(room.statusUpdatedAt);
  if (statusDate && earliestEventDate) return statusDate < earliestEventDate ? statusDate : earliestEventDate;
  return earliestEventDate ?? statusDate;
}

export type RoomDayState = {
  // Recorded by then, active, and verified: counted in the summary.
  counted: boolean;
  status: RoomStatus;
  // Start of the current run of "available" days, or null when not available.
  vacantSince: string | null;
};

export function roomStateOn(
  room: IndicatorRoom,
  sortedEvents: readonly IndicatorStatusEvent[],
  dayWib: string,
): RoomDayState {
  const firstRecorded = firstRecordedDateOf(room, sortedEvents);
  if (firstRecorded === null || firstRecorded > dayWib) {
    return { counted: false, status: "unconfirmed", vacantSince: null };
  }
  const state = inferInitialStateBeforeEvents(room, sortedEvents);
  let vacantSince: string | null = state.status === "available" ? firstRecorded : null;
  for (const event of sortedEvents) {
    const eventDay = toWibDateString(event.at);
    if (!eventDay || eventDay > dayWib) break;
    const before = state.status;
    applyEvent(state, event);
    if (state.status !== "available") vacantSince = null;
    else if (before !== "available" || vacantSince === null) vacantSince = eventDay;
  }
  return {
    counted: state.active && state.verified,
    status: state.status,
    vacantSince: state.status === "available" ? vacantSince : null,
  };
}

export function addWibDaysTo(ymd: string, days: number): string {
  return addWibDays(ymd, days);
}
