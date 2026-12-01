"use client";

import { PrinterIcon } from "@/components/ui/icons";
import { PRINT_BUTTON_LABEL } from "@/lib/room-promotion";

// Screen-only print trigger for /pengelola/poster and /pengelola/poster/label
// (spec room-promotion R2.1, R3.2; PR5). Hidden automatically in @media print.

type Props = {
  disabled?: boolean;
};

export function PrintButton({ disabled = false }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => window.print()}
      className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-accent px-4 text-base font-bold text-surface hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
    >
      <PrinterIcon className="h-4 w-4 shrink-0" />
      {PRINT_BUTTON_LABEL}
    </button>
  );
}
