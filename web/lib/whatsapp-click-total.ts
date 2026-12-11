import type { ClickDaySourceRecord } from "@/lib/business-indicators";
import { TRAFFIC_SOURCES } from "@/lib/traffic-source";

// panel-figma-v4 R7.3 ([turunan PF19]): the number of the "Klik WhatsApp"
// card of the dashboard. The WhatsApp button clicks of the catalogue over the
// day documents of the 30-day window, summed over every traffic source, as the
// indicator page sums them. Clicks from a manager session are never recorded
// (public-catalog R15), so they are not in it. A plain function.

export type WhatsappClickTotal = {
  total: number;
  // The WIB dates of the window, first and last, both counted.
  period: { start: string; end: string; days: number };
};

function count(value: unknown): number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function sumWhatsappClicks(days: readonly ClickDaySourceRecord[]): number {
  let total = 0;
  for (const day of days) {
    for (const source of TRAFFIC_SOURCES) total += count(day.bySource[source]);
  }
  return total;
}
