import type { ReactNode } from "react";
import { publicThemeStyle } from "@/lib/public-theme";

// The public pages (/, /kamar/{code}, /biaya-dan-aturan) and the chat widget
// rendered inside them (public-refresh R2.5, R2.6; public-redesign R2.5). The
// wrapper overrides the page, ink, field-border, and accent tokens with
// PUBLIC_THEME_OVERRIDES; the manager panel lives outside this route group and
// keeps the shared values.
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div data-theme="public" style={publicThemeStyle} className="min-h-svh bg-page">
      {children}
    </div>
  );
}
