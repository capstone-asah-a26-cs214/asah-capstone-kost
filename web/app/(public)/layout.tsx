import type { Viewport } from "next";
import type { ReactNode } from "react";
import { MAIN_CONTENT_ID, SKIP_TO_MAIN_LABEL } from "@/lib/skip-link";

// The public pages (/, /kamar/{code}, /biaya-dan-aturan) and the chat widget
// rendered inside them (public-refresh R2.5, R2.6; public-redesign R2.5). The
// colours are the root tokens of globals.css, which became the v4 values in
// panel-figma-v4 Task 1 (R1.2), so this wrapper overrides none; it keeps
// `data-theme="public"` for the public-only CSS rules (scroll padding; the tap
// highlight and touch-action moved to the root in panel-figma-v4 Task 20).
// Poppins (public-figma-v4 R1.2) comes from the root layout since
// panel-figma-v4 Task 2; `font-public` reads it.
// public-redesign R13.6: the first focusable element is the skip link, hidden
// until focused. R13.7: the browser bar takes the white of the header; the
// manager panel sets no theme colour (R11.4).

// DocumentSuspense waits for the request when rendering readable HTML.
export const instant = false;

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-theme="public"
      className="min-h-svh bg-page font-public"
    >
      <a
        href={`#${MAIN_CONTENT_ID}`}
        data-testid="skip-link"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-md focus:border-2 focus:border-ink focus:bg-surface focus:px-4 focus:text-[15px] focus:font-bold focus:text-ink focus:underline focus:underline-offset-4"
      >
        {SKIP_TO_MAIN_LABEL}
      </a>
      {children}
    </div>
  );
}
