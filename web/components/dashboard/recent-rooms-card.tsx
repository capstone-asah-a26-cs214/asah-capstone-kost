import Link from "next/link";
import { roomEditPath } from "@/components/rooms/room-list";
import { RoomStatusChips } from "@/components/rooms/room-status-chips";
import { ImageIcon, PencilIcon } from "@/components/ui/icons";
import { RoomCode } from "@/components/ui/room-code";
import { StatusPill } from "@/components/ui/status-pill";
import { roomFactsText } from "@/lib/room-facts";
import { formatMonthlyPrice, formatWibDateTime, formatWibShortDateTime, PRICE_NOT_FILLED_LABEL } from "@/lib/room-format";
import { ROOM_LIST_PATH } from "@/lib/room-list-filter";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import type { AdminRoom } from "@/lib/server/rooms";

// panel-figma-v4 R9.5, Q2 ([turunan PF20]; Figma 29:278): the "Kamar" card of
// the dashboard from 1024 px. The rooms and the chip numbers come from the
// one room read of the page (recentCatalogRooms over listAdminRooms, and the
// summary of the boxes). The chips are links to the room list; the card has
// no status control. The edit links are not prefetched, like the rows of the
// room list (catalog-reach R10.5, R10.6: no room data in the route cache).

export const RECENT_ROOMS_TITLE = "Kamar";
export const RECENT_ROOMS_ALL_TEXT = "Lihat semua";
export const RECENT_ROOMS_EMPTY_TEXT = "Belum ada kamar di katalog.";

export function editRoomLabel(code: string): string {
  return `Ubah ${code}`;
}

// Moved to lib/room-facts.ts in Task 8 (shared with the room list); kept
// here as an export for the tests of this card.
export { roomFactsText };

const HEAD_CLASS = "px-3 py-2 text-left text-[13px] leading-[18px] font-medium text-ink-2 xl:px-2";
const CELL_CLASS = "px-3 py-3 align-middle xl:px-2";
// From 1280 px the card is one of two columns, 484 px wide inside, and five
// columns stuck out of it by 66 px or more ([turunan PF33]): the time then
// stands under the status instead of in its own column.
const TIME_COLUMN_CLASS = "xl:hidden";

export function RecentRoomsCard({ rooms, summary }: { rooms: readonly AdminRoom[]; summary: DashboardSummary }) {
  return (
    <section
      aria-labelledby="recent-rooms-title"
      data-testid="recent-rooms-card"
      className="hidden rounded-2xl border border-card-line bg-surface p-5 lg:block print:hidden"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-rooms-title" className="text-[18px] leading-[26px] font-semibold text-ink">
          {RECENT_ROOMS_TITLE}
        </h2>
        <Link
          href={ROOM_LIST_PATH}
          className="inline-flex min-h-11 items-center text-[14px] font-semibold text-primary hover:text-primary-strong"
        >
          {RECENT_ROOMS_ALL_TEXT}
        </Link>
      </div>
      <RoomStatusChips counts={summary.catalog} testId="recent-rooms-chip" className="mt-3 flex flex-wrap gap-2" />
      {rooms.length === 0 ? (
        <p data-testid="recent-rooms-empty" className="mt-4 text-[15px] leading-6 text-ink">
          {RECENT_ROOMS_EMPTY_TEXT}
        </p>
      ) : (
        // A code of up to 12 characters fits; with a much longer one, which
        // never breaks (R16.6), the table scrolls inside the card from 1280 px.
        <div data-testid="recent-rooms-scroll" className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-page">
              <tr>
                <th scope="col" className={`${HEAD_CLASS} rounded-l-xl`}>
                  Kamar
                </th>
                <th scope="col" className={HEAD_CLASS}>
                  Harga
                </th>
                <th scope="col" className={HEAD_CLASS}>
                  Status
                </th>
                <th scope="col" className={`${HEAD_CLASS} ${TIME_COLUMN_CLASS}`}>
                  Diperbarui
                </th>
                <th scope="col" className={`${HEAD_CLASS} rounded-r-xl`}>
                  <span className="sr-only">Ubah</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-card-line">
              {rooms.map((room) => {
                const shortTime = formatWibShortDateTime(room.statusUpdatedAt);
                const time =
                  shortTime && room.statusUpdatedAt ? (
                    <time dateTime={room.statusUpdatedAt} title={formatWibDateTime(room.statusUpdatedAt) ?? undefined}>
                      {shortTime}
                    </time>
                  ) : null;
                return (
                  <tr key={room.code} data-testid="recent-room" data-code={room.code}>
                    <td className={CELL_CLASS}>
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-photo text-photo-ink"
                        >
                          <ImageIcon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] leading-5 font-semibold text-ink">
                            <RoomCode code={room.code} longClass="text-[12px]" />
                          </span>
                          <span className="block text-[13px] leading-[18px] text-ink-2">{roomFactsText(room)}</span>
                        </span>
                      </div>
                    </td>
                    <td className={`${CELL_CLASS} text-[14px] leading-5 font-semibold text-primary`}>
                      {room.monthlyPrice === null ? PRICE_NOT_FILLED_LABEL : formatMonthlyPrice(room.monthlyPrice)}
                    </td>
                    <td className={CELL_CLASS}>
                      <StatusPill status={room.status} />
                      {time && (
                        <p data-testid="recent-room-time" className="mt-1 hidden text-[12px] leading-4 text-ink-2 xl:block">
                          Diperbarui {time}
                        </p>
                      )}
                    </td>
                    <td className={`${CELL_CLASS} ${TIME_COLUMN_CLASS} text-[13px] leading-[18px] text-ink-2`}>{time ?? "–"}</td>
                    <td className={`${CELL_CLASS} text-right`}>
                      <Link
                        href={roomEditPath(room.code)}
                        prefetch={false}
                        aria-label={editRoomLabel(room.code)}
                        data-testid="recent-room-edit"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-transparent bg-primary-soft text-primary-strong hover:border-primary-strong"
                      >
                        <PencilIcon className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
