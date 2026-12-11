"use client";

import { PrinterIcon } from "@/components/ui/icons";
import { PRINT_BUTTON_LABEL } from "@/lib/room-promotion";

// Screen-only print trigger for /pengelola/poster (spec room-promotion R2.1;
// PR5). Hidden automatically in @media print.

type Props = {
  disabled?: boolean;
  // owner-insights R1.11: the monthly summary uses its own label.
  label?: string;
};

export function PrintButton({ disabled = false, label = PRINT_BUTTON_LABEL }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => window.print()}
      className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-4 text-base font-bold text-surface hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50 print:hidden"
    >
      <PrinterIcon className="h-4 w-4 shrink-0" />
      {label}
    </button>
  );
}
