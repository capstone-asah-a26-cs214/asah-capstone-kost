import "server-only";

// Calendar days in Waktu Indonesia Barat (UTC+7) for the daily chat limits
// and the WhatsApp click counts (docs/api-contract.md section 1.5, T6).
//
// [turunan] T45: WIB is a fixed offset of +07:00. Indonesia does not use
// daylight saving time, so no time zone database is consulted: neither Intl
// nor the TZ of the process can move a day boundary. A WIB day starts at
// 17.00.00 UTC of the day before.

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// "The last 30 days" is today and the 29 days before it (T6).
export const WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

// The WIB calendar date of a moment, as YYYY-MM-DD. Used as a document ID.
export function wibDate(now: Date = new Date()): string {
  const time = now.getTime();
  if (!Number.isFinite(time)) throw new RangeError("wibDate needs a valid date.");
  return new Date(time + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

// The moment the next WIB day starts: 17.00.00 UTC of the WIB date of now.
// Used as expiresAt of a chat visitor count ([turunan] T49).
export function nextWibDayStart(now: Date = new Date()): Date {
  const today = wibDate(now);
  return new Date(Date.parse(`${today}T00:00:00.000Z`) + DAY_MS - WIB_OFFSET_MS);
}

export type DayWindow = {
  // The first and the last WIB date of the window, as YYYY-MM-DD.
  start: string;
  end: string;
  // Every WIB date of the window, oldest first; WINDOW_DAYS entries.
  days: string[];
};

// The window of WINDOW_DAYS WIB dates that ends today. Dates are stepped at
// noon UTC of the WIB date, so the arithmetic is plain UTC days.
export function dayWindow(now: Date = new Date()): DayWindow {
  const end = wibDate(now);
  const endNoon = Date.parse(`${end}T12:00:00.000Z`);
  const days: string[] = [];
  for (let back = WINDOW_DAYS - 1; back >= 0; back -= 1) {
    days.push(new Date(endNoon - back * DAY_MS).toISOString().slice(0, 10));
  }
  return { start: days[0], end, days };
}
