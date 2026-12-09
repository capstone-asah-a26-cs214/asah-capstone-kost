import type { ReactNode } from "react";
import { publicFont } from "@/lib/fonts/public-font";
import { publicThemeStyle } from "@/lib/public-theme";

// The public pages (/, /kamar/{code}, /biaya-dan-aturan) and the chat widget
// rendered inside them (public-refresh R2.5, R2.6; public-redesign R2.5). The
// wrapper overrides the page, ink, field-border, and accent tokens with
// PUBLIC_THEME_OVERRIDES, and sets Atkinson Hyperlegible (public-redesign
// R5.1); the manager panel lives outside this route group and keeps the
// shared values and Plus Jakarta Sans.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div
      data-theme="public"
      style={publicThemeStyle}
      className={`${publicFont.variable} min-h-svh bg-page font-public`}
    >
      {children}
    </div>
  );
}
