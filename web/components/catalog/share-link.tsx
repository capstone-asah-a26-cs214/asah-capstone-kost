"use client";

import { useId, useRef, useState } from "react";
import { CopyIcon } from "@/components/ui/icons";

// A link to share, with a "Salin tautan" button (public-catalog R4.2, R4.9).
// The URL comes from the server, read from PUBLIC_BASE_URL at request time
// (R4.6). It is always shown as text in a read-only field, so it can be
// selected by hand. When the clipboard is missing or refuses, the text in
// the field is selected and the page says the link was not copied.

export const COPY_LINK_LABEL = "Salin tautan";
export const LINK_COPIED_TEXT = "Tautan tersalin.";
export const LINK_NOT_COPIED_TEXT = "Tautan belum tersalin. Salin teks di kolom ini secara manual.";

type Props = { url: string; label: string };

export function ShareLink({ url, label }: Props) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<"copied" | "failed" | null>(null);

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("No clipboard");
      await navigator.clipboard.writeText(url);
      setResult("copied");
    } catch {
      field.current?.focus();
      field.current?.select();
      setResult("failed");
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="block text-[13px] font-semibold text-ink-2">
        {label}
      </label>
      <input
        id={id}
        ref={field}
        type="text"
        readOnly
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="block min-h-11 w-full min-w-0 rounded-xl border border-control-line bg-surface px-3 text-sm text-ink"
      />
      <button
        type="button"
        onClick={copy}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink transition-colors hover:border-ink"
      >
        <CopyIcon className="h-4 w-4 shrink-0" />
        {COPY_LINK_LABEL}
      </button>
      <p role="status" data-testid="copy-result" className="min-h-5 text-[13px] text-ink-2">
        {result === "copied" ? LINK_COPIED_TEXT : result === "failed" ? LINK_NOT_COPIED_TEXT : ""}
      </p>
    </div>
  );
}
