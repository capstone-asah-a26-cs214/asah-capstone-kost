import Link from "next/link";
import type { ComponentType } from "react";
import { CheckIcon, InfoIcon, LockIcon } from "@/components/ui/icons";
import { StatusPill } from "@/components/ui/status-pill";
import { groupRoomsByHouse, HOUSE_GROUP_LABELS } from "@/lib/catalog";
import { ROOM_STATUS_LABELS, shownStatus } from "@/lib/room-format";
import type { RoomStatus } from "@/lib/schemas/room";
import { roomPagePath } from "./room-card";

// The "Status N kamar" grid of the catalogue / (public-figma-v4 R9.1–R9.6;
// design.md 6.4, Figma 24:182 phone and 25:547 desktop). A Server Component:
// every public room, never filtered (FV5), grouped "Rumah depan", "Rumah
// belakang", then "Letak belum dicatat" when such rooms exist. Each tile is a
// link to the room page of at least 44 x 44 px whose status is told by an
// icon and by its accessible name, never by colour alone (R9.3). An
// unconfirmed tile has a dashed edge and never the available colours.

export const STATUS_GRID_ANCHOR = "status-kamar";
export const STATUS_GRID_HINT = "Ketuk kode untuk membuka halaman kamar.";

type GridRoom = { code: string; status: string; houseLocation: unknown };

const TILE: Record<RoomStatus, { className: string; Icon: ComponentType<{ className?: string }> }> = {
  available: {
    className: "border-[1.5px] border-available-ink bg-available-bg text-available-ink",
    Icon: CheckIcon,
  },
  occupied: {
    className: "border-[1.5px] border-transparent bg-occupied-soft-bg text-occupied-soft-ink",
    Icon: LockIcon,
  },
  unconfirmed: {
    className: "border-[1.5px] border-dashed border-unconfirmed-line bg-unconfirmed-bg text-unconfirmed-ink",
    Icon: InfoIcon,
  },
};

const LEGEND: RoomStatus[] = ["available", "occupied", "unconfirmed"];

export function statusTileLabel(code: string, status: string): string {
  return `Kamar ${code}, ${ROOM_STATUS_LABELS[shownStatus(status)].toLowerCase()}`;
}

export function StatusGrid({ rooms, className = "" }: { rooms: readonly GridRoom[]; className?: string }) {
  const groups = groupRoomsByHouse([...rooms]);
  return (
    <section
      id={STATUS_GRID_ANCHOR}
      data-motion-section=""
      aria-labelledby="status-grid-title"
      data-testid="status-grid"
      className={`scroll-mt-20 space-y-4 rounded-[20px] border border-card-line bg-surface p-4 shadow-card md:p-5 ${className}`}
    >
      <div className="space-y-2.5">
        <h2 id="status-grid-title" className="text-[20px] leading-7 font-semibold text-ink">
          Status {rooms.length} kamar
        </h2>
        <ul aria-label="Arti warna petak" className="flex flex-wrap gap-2">
          {LEGEND.map((status) => (
            <li key={status}>
              <StatusPill status={status} />
            </li>
          ))}
        </ul>
      </div>
      {groups.map((group) => (
        <div key={group.house} data-testid="status-group" data-house={group.house} className="space-y-2">
          <h3 className="text-[14px] leading-5 font-semibold text-ink-2">
            {HOUSE_GROUP_LABELS[group.house]}, {group.rooms.length} kamar
          </h3>
          {/* Tiles fill the row on a phone (5) and at 768 px (8); from 1024 px
              ten fixed 51 x 44 tiles 6 px apart, from 1280 px 54 x 44 tiles 8
              px apart (public-figma-v4 Task 16, Figma 72:533, 72:929). */}
          <ul
            aria-label={`Kamar di ${HOUSE_GROUP_LABELS[group.house]}`}
            className="motion-trail grid grid-cols-5 gap-1.5 md:grid-cols-8 lg:grid-cols-[repeat(10,51px)] xl:grid-cols-[repeat(10,54px)] xl:gap-2"
          >
            {group.rooms.map((room) => {
              const status = shownStatus(room.status);
              const { className: tileClass, Icon } = TILE[status];
              return (
                <li key={room.code}>
                  <Link
                    href={roomPagePath(room.code)}
                    data-testid="status-tile"
                    data-code={room.code}
                    data-status={status}
                    aria-label={statusTileLabel(room.code, room.status)}
                    className={`flex min-h-11 min-w-11 flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 text-[12px] leading-4 font-medium ${tileClass}`}
                  >
                    <Icon className="h-3 w-3 shrink-0" />
                    {/* A long code is cut with an ellipsis from 1024 px (51/54 px
                        tiles); the accessible name keeps it whole (owner,
                        11 December 2026: a known limit, not fixed). */}
                    <span className="max-w-full truncate" translate="no">
                      {room.code}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <p className="text-[12px] leading-4 text-ink-3">{STATUS_GRID_HINT}</p>
    </section>
  );
}
