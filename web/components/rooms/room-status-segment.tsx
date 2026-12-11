"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { CheckIcon, InfoIcon, LockIcon } from "@/components/ui/icons";
import type { RoomStatus } from "@/lib/schemas/room";
import { SEGMENT_STATUSES, segmentKeyAction } from "@/lib/status-segment";

// panel-figma-v4 R3.3, R4.6, R11 ([turunan PF11]; design.md 4; Figma
// v4/Segmen status 27:82): the three-way room status control of the room list
// and the edit page (mounted in Task 6 and Task 9). A radiogroup named
// "Status kamar [kode]" with three radios, each at least 44 px tall, with an
// icon and a visible label; "Belum" is named "Belum terkonfirmasi" in full.
// The chosen option takes its status colours: green edge for Tersedia, slate
// edge for Terisi, and a dashed orange edge for Belum, so "Belum" never looks
// available. The unchosen options take no status colour. The arrows move the
// focus without saving; Enter, Space, or a tap saves through `onSelect`.
// Without `onSelect` (no JavaScript yet, R11.9) or while a save is pending,
// every option is disabled. Never yellow (R3.5).

const OPTIONS: Record<RoomStatus, { label: string; name?: string; icon: ReactNode; chosen: string }> = {
  available: {
    label: "Tersedia",
    icon: <CheckIcon />,
    chosen: "bg-available-bg border-[1.5px] border-available-ink text-available-ink",
  },
  occupied: {
    label: "Terisi",
    icon: <LockIcon />,
    chosen: "bg-occupied-soft-bg border-[1.5px] border-occupied-soft-ink text-occupied-soft-ink",
  },
  unconfirmed: {
    label: "Belum",
    name: "Belum terkonfirmasi",
    icon: <InfoIcon />,
    chosen: "bg-unconfirmed-bg border-[1.2px] border-dashed border-unconfirmed-line text-unconfirmed-ink",
  },
};

// flex-auto, not flex-1: three equal thirds left "Tersedia" with its icon
// wider than its third in a 360 px row card, so the page scrolled sideways
// (panel-figma-v4 Task 8). Each option now grows from its own width.
const OPTION_BASE =
  "inline-flex min-h-11 flex-auto items-center justify-center gap-1 rounded-lg px-1.5 text-[13px] leading-[18px] font-semibold transition-colors disabled:cursor-not-allowed";

const UNCHOSEN = "border border-transparent text-ink-2 enabled:hover:bg-surface";

export function RoomStatusSegment({
  code,
  value,
  onSelect,
  pending = false,
}: {
  code: string;
  value: RoomStatus;
  onSelect?: (status: RoomStatus) => void;
  pending?: boolean;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const disabled = onSelect === undefined || pending;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const action = segmentKeyAction(event.key, index);
    // Enter and Space stay with the native click, so a key press saves once.
    if (action.kind !== "focus") return;
    event.preventDefault();
    buttons.current[action.index]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={`Status kamar ${code}`}
      aria-busy={pending}
      className="flex w-full gap-1 rounded-xl border border-control-line bg-page p-1"
    >
      {SEGMENT_STATUSES.map((status, index) => {
        const option = OPTIONS[status];
        const checked = status === value;
        return (
          <button
            key={status}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            type="button"
            role="radio"
            data-status={status}
            aria-checked={checked}
            aria-label={option.name}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            className={`${OPTION_BASE} ${checked ? option.chosen : UNCHOSEN}`}
            onClick={() => {
              if (!checked) onSelect?.(status);
            }}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
