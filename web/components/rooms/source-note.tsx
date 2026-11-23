import { SOURCE_LABELS } from "@/lib/room-format";
import type { RoomSource } from "@/lib/schemas/room";

// The sources of a room as text, never as a field (room-management R2.12,
// R3.7, R4.4; K1). The add-room form always sends "manager" for both.

export const NEW_ROOM_SOURCE_TEXT = "Sumber data dan sumber status: pengelola.";

export function SourceNote({ dataSource, statusSource }: { dataSource: RoomSource; statusSource: RoomSource }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      <dt className="text-neutral-600">Sumber data</dt>
      <dd data-testid="data-source">{SOURCE_LABELS[dataSource]}</dd>
      <dt className="text-neutral-600">Sumber status</dt>
      <dd data-testid="status-source">{SOURCE_LABELS[statusSource]}</dd>
    </dl>
  );
}
