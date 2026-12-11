"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { updateRoomAction } from "@/app/pengelola/(panel)/actions";
import { CheckIcon } from "@/components/ui/icons";
import { callAction } from "@/lib/action-client";
import { VERIFICATION_LABELS } from "@/lib/room-format";
import type { RoomSource, VerificationStatus } from "@/lib/schemas/room";
import { segmentKeyAction } from "@/lib/status-segment";
import { Notice } from "./notice";
import { SimulatedBadge } from "./simulated-badge";

// Draft or verified (room-management R5.1 to R5.6). A draft never shows in
// the catalogue; the page says so (R5.5). Marking a room verified without a
// price is refused by the repository with a message to fill in the price
// (R5.2). A simulated room has its label here, so the manager knows it shows
// as simulated data (R5.6).
//
// panel-figma-v4 R13.6, Q5 ([turunan PF25]; Figma 28:438): a segment of two
// radios, Draf and Terverifikasi, saved on tap. The new choice shows at once;
// after a refusal the segment goes back to the stored choice and the message
// shows in this card. The chosen option is "Lembut" with a check icon. The
// arrows move the focus without saving; Enter, Space, or a tap saves. The
// chosen option sends nothing. Before hydration both are disabled.

type Props = {
  code: string;
  verificationStatus: VerificationStatus;
  dataSource: RoomSource;
  statusSource: RoomSource;
};

const OPTIONS: readonly VerificationStatus[] = ["draft", "verified"];

const OPTION_BASE =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[14px] leading-5 font-semibold transition-colors disabled:cursor-not-allowed";
const CHOSEN = "border-[1.5px] border-primary-strong bg-primary-soft text-primary-strong";
const UNCHOSEN = "border border-transparent text-ink-2 enabled:hover:bg-surface";

const subscribeNothing = () => () => {};

export function VerificationControl({ code, verificationStatus, dataSource, statusSource }: Props) {
  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [chosen, setChosen] = useState<VerificationStatus | null>(null);
  const [stored, setStored] = useState(verificationStatus);
  if (stored !== verificationStatus) {
    setStored(verificationStatus);
    setChosen(null);
  }
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<"idle" | "saved" | "failed">("idle");
  const [message, setMessage] = useState("");
  const value = chosen ?? verificationStatus;

  async function select(next: VerificationStatus) {
    if (pending || next === value) return;
    setChosen(next);
    setPending(true);
    setMessage("");
    const result = await callAction(updateRoomAction, { code, patch: { verificationStatus: next } });
    setPending(false);
    if (result.ok) {
      setState("saved");
      setMessage(next === "verified" ? "Kamar ditandai terverifikasi." : "Kamar dikembalikan ke draf.");
      router.refresh();
      return;
    }
    setChosen(null);
    setState("failed");
    // The message of a field, such as the price that must be filled in,
    // says what to fix; the general message comes after it.
    const fields = (result.error.details ?? []).map((detail) => detail.message);
    setMessage([...new Set([...fields, result.error.message])].join(" "));
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const action = segmentKeyAction(event.key, index, OPTIONS.length);
    // Enter and Space stay with the native click, so a key press saves once.
    if (action.kind !== "focus") return;
    event.preventDefault();
    buttons.current[action.index]?.focus();
  }

  const disabled = !ready || pending;
  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label={`Verifikasi kamar ${code}`}
        aria-busy={pending}
        className="flex w-full gap-1 rounded-xl border border-control-line bg-page p-1"
      >
        {OPTIONS.map((option, index) => {
          const checked = option === value;
          return (
            <button
              key={option}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              type="button"
              role="radio"
              data-verification={option}
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              disabled={disabled}
              className={`${OPTION_BASE} ${checked ? CHOSEN : UNCHOSEN}`}
              onClick={() => {
                if (!checked) void select(option);
              }}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              {checked && <CheckIcon />}
              <span>{VERIFICATION_LABELS[option]}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[13px] leading-[18px] text-ink-2">
        Kamar draf tidak tampil di katalog. Kamar terverifikasi tampil di katalog selama kamar itu aktif.
      </p>
      <SimulatedBadge dataSource={dataSource} statusSource={statusSource} />
      {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
    </div>
  );
}
