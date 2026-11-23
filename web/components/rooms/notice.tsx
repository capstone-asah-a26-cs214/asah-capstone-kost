import type { ReactNode } from "react";

// The success or failure message of a form or control on the manager's pages
// (room-management R10.2). A failure is an alert, so a screen reader says it
// at once; a success is a status.

export function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="rounded-xl bg-error-bg p-3 text-sm text-error-ink">
      {children}
    </p>
  ) : (
    <p role="status" className="rounded-xl bg-available-bg p-3 text-sm text-available-ink">
      {children}
    </p>
  );
}
