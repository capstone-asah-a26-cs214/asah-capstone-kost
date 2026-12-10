import type { Viewport } from "next";
import type { ReactNode } from "react";
import { publicFont } from "@/lib/fonts/public-font";
import { publicThemeStyle } from "@/lib/public-theme";
import { MAIN_CONTENT_ID, SKIP_TO_MAIN_LABEL } from "@/lib/skip-link";

// The public pages (/, /kamar/{code}, /biaya-dan-aturan) and the chat widget
// rendered inside them (public-refresh R2.5, R2.6; public-redesign R2.5). The
// wrapper overrides the page, ink, field-border, and accent tokens with
// PUBLIC_THEME_OVERRIDES, and sets Poppins (public-figma-v4 R1.2; Atkinson
// Hyperlegible before); the manager panel lives outside this route group and
// keeps the shared values and Plus Jakarta Sans.
// public-redesign R13.6: the first focusable element is the skip link, hidden
// until focused. R13.7: the browser bar takes the white of the header; the
// manager panel sets no theme colour (R11.4).

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-theme="public"
      style={publicThemeStyle}
      className={`${publicFont.variable} min-h-svh bg-page font-public`}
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
