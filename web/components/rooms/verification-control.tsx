"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { updateRoomAction } from "@/app/pengelola/(panel)/actions";
import { callAction } from "@/lib/action-client";
import { VERIFICATION_LABELS } from "@/lib/room-format";
import type { RoomSource, VerificationStatus } from "@/lib/schemas/room";
import { Notice } from "./notice";
import { SimulatedBadge } from "./simulated-badge";

// Draft or verified (room-management R5.1 to R5.6). A draft never shows in
// the catalogue; the page says so (R5.5). Marking a room verified without a
// price is refused by the repository with a message to fill in the price
// (R5.2). A simulated room has its label next to the button, so the manager
// knows it shows as simulated data (R5.6).

type Props = {
  code: string;
  verificationStatus: VerificationStatus;
  dataSource: RoomSource;
  statusSource: RoomSource;
};

export function VerificationControl({ code, verificationStatus, dataSource, statusSource }: Props) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const [message, setMessage] = useState("");
  const saving = useRef(false);
  const next: VerificationStatus = verificationStatus === "verified" ? "draft" : "verified";

  async function change() {
    if (saving.current) return;
    saving.current = true;
    setState("saving");
    setMessage("");
    const result = await callAction(updateRoomAction, { code, patch: { verificationStatus: next } });
    saving.current = false;
    if (result.ok) {
      setState("saved");
      setMessage(next === "verified" ? "Kamar ditandai terverifikasi." : "Kamar dikembalikan ke draf.");
      router.refresh();
      return;
    }
    setState("failed");
    // The message of a field, such as the price that must be filled in,
    // says what to fix; the general message comes after it.
    const fields = (result.error.details ?? []).map((detail) => detail.message);
    setMessage([...new Set([...fields, result.error.message])].join(" "));
  }

  const busy = state === "saving";
  return (
    <div className="space-y-3">
      <p className="text-sm">
        Status verifikasi: <span data-testid="verification-status" className="font-medium">{VERIFICATION_LABELS[verificationStatus]}</span>
      </p>
      <p className="text-sm text-ink-2">
        Kamar draf tidak tampil di katalog. Kamar terverifikasi tampil di katalog selama kamar itu aktif.
      </p>
      <SimulatedBadge dataSource={dataSource} statusSource={statusSource} />
      {message && <Notice tone={state === "failed" ? "error" : "success"}>{message}</Notice>}
      <button
        type="button"
        onClick={change}
        disabled={busy}
        className="min-h-11 w-full rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink hover:border-ink disabled:text-ink-3"
      >
        {busy ? "Menyimpan…" : next === "verified" ? "Tandai terverifikasi" : "Kembalikan ke draf"}
      </button>
    </div>
  );
}
