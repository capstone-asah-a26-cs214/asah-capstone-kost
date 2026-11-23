import type { ReactNode } from "react";

// The success or failure message of a form or control on the manager's pages
// (room-management R10.2). A failure is an alert, so a screen reader says it
// at once; a success is a status.

export function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800">
      {children}
    </p>
  ) : (
    <p role="status" className="rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900">
      {children}
    </p>
  );
}
