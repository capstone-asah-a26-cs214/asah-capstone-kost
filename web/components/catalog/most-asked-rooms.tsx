import Link from "next/link";
import { connection } from "next/server";
import { ArrowRightIcon } from "@/components/ui/icons";
import { formatClickPeriod, SIMULATED_SHORT_LABEL } from "@/lib/room-format";
import { AppError } from "@/lib/server/errors";
import { getMostAskedRooms, type MostAskedRooms as MostAskedResult } from "@/lib/server/whatsapp-clicks";

// "Paling banyak ditanyakan" in the catalogue / (spec popular-rooms, design
// "Komponen bagian", P3 to P6), after docs/tampilan.md, "Katalog /". It shows
// the result of getMostAskedRooms as it is: the same rooms, in the same order,
// with their rank and their number of WhatsApp button clicks (R1.4, R1.5).
// The text speaks of clicks of the WhatsApp button only, never of renting,
// interest, or popularity (R2).

// [turunan] Text of the section.
export const MOST_ASKED_TITLE = "Paling banyak ditanyakan";
// [turunan P3]
export const MOST_ASKED_LOADING_TEXT = "Memuat daftar paling banyak ditanyakan…";
// [turunan P6]
export const MOST_ASKED_FAILED_TEXT = "Daftar ini belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";
// [turunan P5] Read before the rank number by screen readers only: the
// number of the <ol> item is not the rank when rooms are tied.
export const RANK_LABEL = "Peringkat";

const CARD_CLASS =
  "space-y-3 rounded-2xl border border-card-line bg-surface p-4 md:col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-4 lg:mt-5";

// The section on the page, in its own Suspense boundary (R4.1). Read on every
// request, never from a cache, so a new click counts on the next request
// (R5.1; project-foundation 16.7, 17.4). Firestore out of reach fails this
// section only, with its own message and never the empty message (R4.2,
// R4.3); any other error goes on to error.tsx, as for the room list.
export async function MostAskedRooms() {
  await connection();
  let result: MostAskedResult;
  try {
    result = await getMostAskedRooms();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return <MostAskedView failed />;
    throw error;
  }
  return <MostAskedView result={result} />;
}

// The loading view sits where the final card goes and keeps a little less
// room than the card in its smallest (no clicks) state: 173 px on a phone,
// 130 px on a tablet, and 193 px in the desktop side panel, measured on
// 8 December 2026; with Atkinson Hyperlegible (public-redesign Task 3) the
// desktop card is 173 px, so the desktop room is 160 px (lg:min-h-40), as on
// a phone. Sections below it never move up when the card arrives
// (owner's decision of 8 December 2026, docs/tampilan.md "Status memuat").
export const MOST_ASKED_LOADING_CLASS =
  "min-h-40 text-sm text-ink-2 md:col-span-2 md:min-h-32 lg:col-span-1 lg:col-start-1 lg:row-start-4 lg:mt-5 lg:min-h-40";

export function MostAskedLoading() {
  return (
    <p role="status" className={MOST_ASKED_LOADING_CLASS}>
      {MOST_ASKED_LOADING_TEXT}
    </p>
  );
}

type Props = { result: MostAskedResult; failed?: undefined } | { failed: true; result?: undefined };

export function MostAskedView(props: Props) {
  return (
    <section aria-labelledby="most-asked-title" data-testid="most-asked" className={CARD_CLASS}>
      <h2 id="most-asked-title" className="text-lg font-bold text-ink">
        {MOST_ASKED_TITLE}
      </h2>
      {props.failed ? <MostAskedFailed /> : <MostAskedContent result={props.result} />}
    </section>
  );
}

function MostAskedContent({ result }: { result: MostAskedResult }) {
  const { start, end } = result.period;
  const period = formatClickPeriod(result.period);
  // The period text with both dates inside <time>, split where the dates are.
  const dash = period.indexOf("–");
  const close = period.indexOf(" (");
  return (
    <>
      <p data-testid="most-asked-source" className="max-w-[70ch] text-[13px] text-ink-3">
        {result.sourceLabel}, <time dateTime={start}>{period.slice(0, dash)}</time>
        {"–"}
        <time dateTime={end}>{period.slice(dash + 1, close)}</time>
        {period.slice(close)}.
      </p>
      {result.state === "empty" || result.rooms.length === 0 ? (
        <p data-testid="most-asked-empty" className="max-w-[70ch] text-ink">
          {result.emptyMessage}
        </p>
      ) : (
        <ol className="grid grid-cols-1 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-1 lg:gap-2">
          {result.rooms.map((room) => (
            <li key={room.code} className="flex">
              <Link
                href={`/kamar/${room.code}`}
                data-testid="most-asked-room"
                data-code={room.code}
                data-rank={room.rank}
                className="flex h-full min-h-11 w-full items-center gap-3 rounded-xl border border-card-line px-3 py-2 text-ink transition-colors hover:border-ink"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-page text-sm font-bold text-ink">
                  <span className="sr-only">{RANK_LABEL} </span>
                  {room.rank}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-bold">{room.code}</span>
                    {room.isSimulated && (
                      <span
                        data-testid="simulated-label"
                        className="inline-flex rounded-lg bg-simulated-bg px-2 py-0.5 text-[12px] leading-tight font-bold text-simulated-ink"
                      >
                        {SIMULATED_SHORT_LABEL}
                      </span>
                    )}
                  </span>
                  <span className="block text-[13px] text-ink-2">
                    {room.name ? `${room.roomType} · ${room.name}` : room.roomType}
                  </span>
                  <span data-testid="most-asked-clicks" className="block text-[13px] font-bold text-ink">
                    {`${room.whatsappClicks} ${result.countLabel}`}
                  </span>
                </span>
                <ArrowRightIcon className="h-5 w-5 shrink-0 text-ink-3" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function MostAskedFailed() {
  return (
    <div role="alert" data-testid="most-asked-failed" className="space-y-3">
      <p className="text-sm font-bold text-error-ink">{MOST_ASKED_FAILED_TEXT}</p>
      {/* A plain link, so the retry is a full new request. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a reload, not client navigation */}
      <a
        href="/"
        className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-bold text-ink"
      >
        Muat ulang
      </a>
    </div>
  );
}
