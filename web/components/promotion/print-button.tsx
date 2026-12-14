"use client";

import { buttonClass } from "@/components/ui/button-class";
import { PrinterIcon } from "@/components/ui/icons";
import { PRINT_BUTTON_LABEL } from "@/lib/room-promotion";

// Screen-only print trigger for /pengelola/poster (spec room-promotion R2.1;
// PR5). Hidden automatically in @media print.

type Props = {
  disabled?: boolean;
  // owner-insights R1.11: the monthly summary uses its own label.
  label?: string;
  variant?: "primary" | "outline";
};

export function PrintButton({ disabled = false, label = PRINT_BUTTON_LABEL, variant = "primary" }: Props) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => window.print()}
      className={`${buttonClass({ variant, size: variant === "primary" ? "lg" : "md" })} disabled:cursor-not-allowed disabled:bg-ink-3 print:hidden`}
    >
      {variant === "primary" && <PrinterIcon className="h-4 w-4 shrink-0" />}
      {label}
    </button>
  );
}
