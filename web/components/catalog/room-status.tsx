import { StatusPill } from "@/components/ui/status-pill";
import { statusNote } from "@/lib/room-format";

// The status of a public room (public-catalog R1.5, R1.11, R2.3, R2.4; C4):
// the pill with its label, icon, and colour, and the note under it as text.
// An available or occupied room shows "Diperbarui {tanggal WIB}"; an
// unconfirmed room always shows "Ketersediaan belum dikonfirmasi" and never a
// date. The colour only adds to the text.

type Props = { status: string; statusUpdatedAt: string | null };

export function RoomStatusNote({ status, statusUpdatedAt, className }: Props & { className?: string }) {
  const note = statusNote(status, statusUpdatedAt);
  if (note === null) return null;
  return (
    <span data-testid="status-note" className={className}>
      {note}
    </span>
  );
}

// On the navy room board (public-redesign R7.1) the note is light
// (`sign-ink-2` on `sign`, 9.00), and the pill keeps its own background with a
// light 1 px ring around it (StatusPill `onSign`).
export function RoomStatus({ status, statusUpdatedAt, onSign = false }: Props & { onSign?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <StatusPill status={status} onSign={onSign} />
      <RoomStatusNote
        status={status}
        statusUpdatedAt={statusUpdatedAt}
        className={onSign ? "text-sm text-sign-ink-2" : "text-sm text-ink-2"}
      />
    </div>
  );
}
