import Image from "next/image";
import Link from "next/link";
import {
  formatMonthlyPrice,
  formatWibDateTime,
  photoAltText,
  PRICE_NOT_FILLED_LABEL,
  VERIFICATION_LABELS,
} from "@/lib/room-format";
import type { AdminRoom } from "@/lib/server/rooms";
import { SimulatedBadge } from "./simulated-badge";
import { StatusBadge } from "./status-badge";

// The rows of /pengelola/kamar (room-management R1.1 to R1.4, R1.8, R1.10).
// Every room, drafts and inactive rooms included, in the order of
// listAdminRooms, which is the order of the codes. Each row is one link to
// the edit page, large enough for a finger.

export const ROOMS_PAGE_PATH = "/pengelola/kamar";
export const NEW_ROOM_PATH = "/pengelola/kamar/baru";
export const roomEditPath = (code: string) => `/pengelola/kamar/${code}`;

export function RoomList({ rooms }: { rooms: AdminRoom[] }) {
  return (
    <ul aria-label="Daftar kamar" className="space-y-3">
      {rooms.map((room) => (
        <li key={room.code}>
          <RoomRow room={room} />
        </li>
      ))}
    </ul>
  );
}

function RoomRow({ room }: { room: AdminRoom }) {
  const [cover] = room.photos;
  const statusTime = formatWibDateTime(room.statusUpdatedAt);
  return (
    <Link
      href={roomEditPath(room.code)}
      data-testid="room-row"
      data-code={room.code}
      className="block min-h-11 rounded-md border border-neutral-300 p-3 hover:border-neutral-500"
    >
      <div className="flex gap-3">
        {cover ? (
          <Image
            src={`/foto/${room.code}/${cover.id}/thumb.webp`}
            alt={photoAltText(room.code, cover.altText)}
            width={96}
            height={72}
            unoptimized
            className="h-18 w-24 shrink-0 rounded object-cover"
          />
        ) : (
          <div className="flex h-18 w-24 shrink-0 items-center justify-center rounded bg-neutral-100 text-xs text-neutral-500">
            Belum ada foto
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-semibold break-words">{room.code}</p>
          <p className="text-sm break-words">
            {room.roomType}
            {room.name ? ` · ${room.name}` : ""}
          </p>
          <p className="text-sm">
            {room.monthlyPrice === null ? PRICE_NOT_FILLED_LABEL : formatMonthlyPrice(room.monthlyPrice)}
          </p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <StatusBadge status={room.status} />
        <span className="rounded border border-neutral-300 px-2 py-0.5">
          {VERIFICATION_LABELS[room.verificationStatus]}
        </span>
        <span className="rounded border border-neutral-300 px-2 py-0.5">
          {room.isActive ? "Aktif" : "Tidak aktif"}
        </span>
      </div>
      {statusTime && <p className="mt-1 text-xs text-neutral-600">Status diperbarui {statusTime}</p>}
      <div className="mt-2 empty:hidden">
        <SimulatedBadge dataSource={room.dataSource} statusSource={room.statusSource} />
      </div>
    </Link>
  );
}
