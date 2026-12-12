import { StarIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { formatClickPeriod, SIMULATED_SHORT_LABEL } from "@/lib/room-format";
import type { MostAskedRooms } from "@/lib/server/whatsapp-clicks";
import type { Settled } from "@/lib/settled";

// panel-figma-v4 R9.1, R9.2 ([turunan PF21]): "Paling banyak ditanyakan" on
// the dashboard, from the same getMostAskedRooms result as the catalogue. It
// shows the source and the period, the clicks of each room as text, and says
// the clicks are not tenants (CLAUDE.md section 7). Without clicks it says
// so; a failed read shows its own message, never a 0, and nothing else
// (clustering, simulated data, available rooms) takes its place. The bars
// are decoration: the number is the text next to them. No import from
// components/catalog, so the public card stays as it is.

export const MOST_ASKED_PANEL_TITLE = "Paling banyak ditanyakan";
export const MOST_ASKED_PANEL_NOTE = "Klik dari sesi pengelola tidak dihitung. Jumlah klik, bukan jumlah penyewa.";
export const MOST_ASKED_PANEL_FAILED_TEXT = "Kamar paling banyak ditanyakan belum bisa dimuat.";

export function mostAskedClicksText(clicks: number): string {
  return `${clicks} klik`;
}

const CARD_CLASS = "rounded-2xl border border-card-line bg-surface p-4 lg:p-5";

export function PanelMostAsked({ result }: { result: Settled<MostAskedRooms> }) {
  return (
    <section aria-labelledby="panel-most-asked-title" data-testid="panel-most-asked" className={CARD_CLASS}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-ink">
          <StarIcon className="h-4 w-4" />
        </span>
        <h2 id="panel-most-asked-title" className="text-[18px] leading-[26px] font-semibold text-ink">
          {MOST_ASKED_PANEL_TITLE}
        </h2>
      </div>
      {result.ok ? (
        <MostAskedBody value={result.value} />
      ) : (
        <p data-testid="panel-most-asked-failed" role="alert" className="mt-3 text-[15px] leading-6 text-error-ink">
          {MOST_ASKED_PANEL_FAILED_TEXT}
        </p>
      )}
    </section>
  );
}

function MostAskedBody({ value }: { value: MostAskedRooms }) {
  const most = Math.max(1, ...value.rooms.map((room) => room.whatsappClicks));
  return (
    <>
      <p data-testid="panel-most-asked-source" className="mt-3 text-[13px] leading-[18px] text-ink-2">
        {value.sourceLabel}, {formatClickPeriod(value.period)}. {MOST_ASKED_PANEL_NOTE}
      </p>
      {value.state === "empty" ? (
        <p data-testid="panel-most-asked-empty" className="mt-3 text-[15px] leading-6 text-ink">
          {value.emptyMessage}
        </p>
      ) : (
        // One code column for all rows, as wide as the widest code, so no code
        // breaks and the bars start at the same place (R16.6, [turunan PF33]).
        <ol className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-2">
          {value.rooms.map((room) => (
            <li
              key={room.code}
              data-testid="panel-most-asked-room"
              data-code={room.code}
              className="col-span-3 grid grid-cols-subgrid items-center"
            >
              <span className="flex flex-col items-start gap-1">
                <span className="text-[14px] leading-5 font-semibold text-ink">
                  <RoomCode code={room.code} longClass="text-[12px]" />
                </span>
                {room.isSimulated && (
                  <span
                    data-testid="panel-most-asked-simulated"
                    className="inline-flex items-center rounded-full border border-control-line px-2 py-0.5 text-[12px] leading-4 font-semibold text-ink-2"
                  >
                    {SIMULATED_SHORT_LABEL}
                  </span>
                )}
              </span>
              <span aria-hidden="true" className="block h-2 rounded-full bg-primary-soft">
                <span
                  className="block h-2 rounded-full bg-primary"
                  style={{ width: `${Math.round((room.whatsappClicks / most) * 100)}%` }}
                />
              </span>
              <span data-testid="panel-most-asked-clicks" className="text-[13px] leading-[18px] text-ink-2">
                {mostAskedClicksText(room.whatsappClicks)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
