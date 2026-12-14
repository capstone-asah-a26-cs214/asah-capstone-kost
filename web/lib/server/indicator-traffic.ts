import "server-only";

import { additionalChannelDays, channelPeriods, compareChannels, type ChannelInsights } from "@/lib/promotion-channel-insights";
import { getKostProfile } from "./kost-profile";
import { settle } from "./settle";
import { listVisitDaysForDates, listVisitDaysWindow } from "./visits";
import { listWhatsappClickDaysForDates, listWhatsappClickDaysWindow } from "./whatsapp-clicks";

type TrafficReaders = {
  visitWindow: typeof listVisitDaysWindow;
  clickWindow: typeof listWhatsappClickDaysWindow;
  profile: () => Promise<{ officialDataFrom: string | null } | null>;
  earlierVisits: typeof listVisitDaysForDates;
  earlierClicks: typeof listWhatsappClickDaysForDates;
};

const readers: TrafficReaders = {
  visitWindow: listVisitDaysWindow,
  clickWindow: listWhatsappClickDaysWindow,
  profile: getKostProfile,
  earlierVisits: listVisitDaysForDates,
  earlierClicks: listWhatsappClickDaysForDates,
};

type IndicatorTraffic = {
  visitWindow: Awaited<ReturnType<typeof listVisitDaysWindow>>;
  clickDays: Awaited<ReturnType<typeof listWhatsappClickDaysWindow>>;
  channels: ChannelInsights;
};

export async function readIndicatorTraffic(now: Date, sources = readers): Promise<IndicatorTraffic> {
  // The original window is required by the page. A missing profile or a
  // failed optional read only affects the comparison.
  const [visitWindow, clickDays, profile] = await Promise.all([
    sources.visitWindow(now),
    sources.clickWindow(now),
    settle(sources.profile),
  ]);
  const recap = { visitWindow, clickDays };
  if (!profile.ok) return { ...recap, channels: { state: "failed" } };
  const periods = channelPeriods(now, profile.value?.officialDataFrom ?? null);
  if (periods.state !== "ready") return { ...recap, channels: periods };

  const days = additionalChannelDays(periods, visitWindow.window.start);
  const [visits, clicks] = await Promise.all([
    settle(() => sources.earlierVisits(days)),
    settle(() => sources.earlierClicks(days)),
  ]);
  if (!visits.ok || !clicks.ok) return { ...recap, channels: { state: "failed" } };
  return {
    ...recap,
    channels: compareChannels(periods, [...visits.value, ...visitWindow.records], [...clicks.value, ...clickDays]),
  };
}
