import "server-only";

import { countDraftFaq } from "@/lib/panel-attention";
import { summarizeOpenMaintenance, type OpenMaintenanceSummary } from "@/lib/maintenance-summary";
import { todayWibDay } from "@/lib/schemas/maintenance-log";
import { SETTLED_FAILED, settledOk, type Settled } from "@/lib/settled";
import { sumWhatsappClicks, type WhatsappClickTotal } from "@/lib/whatsapp-click-total";
import { dayWindow, WINDOW_DAYS } from "./day";
import { AppError } from "./errors";
import { listAdminFaqEntries } from "./faq";
import { getKostProfile } from "./kost-profile";
import { listOpenMaintenanceLogs } from "./maintenance-logs";
import { getMostAskedRooms, listWhatsappClickDaysWindow, type MostAskedRooms } from "./whatsapp-clicks";

// panel-figma-v4 R7.4, R7.5, R8.7 (K8; [turunan PF18]): the extra reads of
// the dashboard, besides the one read of the rooms. They start together and
// run in parallel with listAdminRooms() (the page starts both before it waits
// for either). Each read settles on its own: Firestore out of reach
// (SERVICE_UNAVAILABLE) gives `ok: false` for that read only, and the card or
// item of that read shows its own failure; any other error still goes to the
// error page, as readOpenMaintenance did before.

export async function settle<T>(read: () => Promise<T>): Promise<Settled<T>> {
  try {
    return settledOk(await read());
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return SETTLED_FAILED;
    throw error;
  }
}

export type DashboardExtras = {
  maintenance: Settled<OpenMaintenanceSummary>;
  faqDrafts: Settled<number>;
  profile: Settled<{ officialDataFrom: string | null } | null>;
  whatsappClicks: Settled<WhatsappClickTotal>;
  // panel-figma-v4 R9.1, R9.2 (Task 7): the same result as the catalogue's
  // "Paling banyak ditanyakan" (getMostAskedRooms reads listPublicRooms).
  mostAsked: Settled<MostAskedRooms>;
};

// The data sources, replaceable in unit tests (a fake reader that fails).
export type DashboardReaders = {
  openMaintenance: typeof listOpenMaintenanceLogs;
  faqEntries: typeof listAdminFaqEntries;
  kostProfile: typeof getKostProfile;
  whatsappClickDays: typeof listWhatsappClickDaysWindow;
  mostAsked: typeof getMostAskedRooms;
};

export const DASHBOARD_READERS: DashboardReaders = {
  openMaintenance: listOpenMaintenanceLogs,
  faqEntries: listAdminFaqEntries,
  kostProfile: getKostProfile,
  whatsappClickDays: listWhatsappClickDaysWindow,
  mostAsked: getMostAskedRooms,
};

export async function readDashboardExtras(now: Date, readers: DashboardReaders = DASHBOARD_READERS): Promise<DashboardExtras> {
  const window = dayWindow(now);
  const [maintenance, faqDrafts, profile, whatsappClicks, mostAsked] = await Promise.all([
    settle(async () => summarizeOpenMaintenance(await readers.openMaintenance(), todayWibDay(now))),
    settle(async () => countDraftFaq(await readers.faqEntries())),
    settle(async () => {
      const stored = await readers.kostProfile();
      return stored === null ? null : { officialDataFrom: stored.officialDataFrom };
    }),
    settle(async () => ({
      total: sumWhatsappClicks(await readers.whatsappClickDays(now)),
      period: { start: window.start, end: window.end, days: WINDOW_DAYS },
    })),
    settle(() => readers.mostAsked(now)),
  ]);
  return { maintenance, faqDrafts, profile, whatsappClicks, mostAsked };
}
