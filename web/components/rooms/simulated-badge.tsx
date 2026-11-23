import type { ReactNode } from "react";
import { SIMULATED_DATA_LABEL, SIMULATED_STATUS_LABEL } from "@/lib/room-format";
import type { RoomSource } from "@/lib/schemas/room";

// The simulation labels of the manager's pages (room-management R1.3, R1.10,
// R5.6, R5.7). The text is the same as on the public room page, from
// lib/room-format.ts, and is written out, not shown by colour only.

type Props = {
  dataSource: RoomSource;
  statusSource: RoomSource;
  // Extra text under the labels, such as how a simulated room is replaced.
  children?: ReactNode;
};

export function isSimulatedRoom(room: { dataSource: RoomSource; statusSource: RoomSource }): boolean {
  return room.dataSource === "simulated" || room.statusSource === "simulated";
}

export function SimulatedBadge({ dataSource, statusSource, children }: Props) {
  if (dataSource !== "simulated" && statusSource !== "simulated") return null;
  return (
    <div
      role="note"
      data-testid="simulated-badge"
      className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
    >
      {dataSource === "simulated" && <p className="font-semibold">{SIMULATED_DATA_LABEL}</p>}
      {statusSource === "simulated" && <p>{SIMULATED_STATUS_LABEL}</p>}
      {children}
    </div>
  );
}
