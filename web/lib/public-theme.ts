import type { CSSProperties } from "react";

// public-figma-v4 R1.1 (owner decision of 10 December 2026, Figma "v4 Biru";
// replaces the Arah 2 values of public-redesign R2.5): the public pages use
// their own page, line, ink, accent, and status colours, while the manager
// panel keeps the values of docs/tampilan.md, "Token warna". The tokens are
// overridden only by app/(public)/layout.tsx. docs/tampilan.md, "Token timpaan
// halaman publik", lists the same values; web/tests/design-tokens.test.ts
// checks that the two agree, key for key. The blue, navy, and photo colours of
// v4 are shared tokens of their own (`primary`, `primary-strong`,
// `primary-soft`, `navy`, `photo`, `photo-ink`), since the panel has none.
// The yellow accent is only the fill of a yellow button or of a pill on blue
// (with ink text, and an ink edge on a light ground); links and the focus
// indicator are never yellow.
export const PUBLIC_THEME_OVERRIDES = {
  page: "#F4F7FE",
  "card-line": "#E2E8F0",
  "control-line": "#7B8AA3",
  ink: "#0F172A",
  "ink-2": "#475569",
  "ink-3": "#5A6A80",
  accent: "#FFC83D",
  // Not in Figma: a lighter yellow for hover ([turunan FV7]).
  "accent-hover": "#FFD466",
  // Figma v4/Status: "Tersedia" light green, "Terisi" (counts) light slate,
  // "Belum terkonfirmasi" cream with an orange dashed edge, an info icon, and
  // its words; far paler than the yellow accent, and never the available
  // colours. The panel keeps the shared values.
  "available-bg": "#DCFCE7",
  "available-ink": "#166534",
  // public-figma-v4 Task 3: the "Terisi" pill of v4/Status is light slate with
  // dark slate text, not the panel's dark grey pill.
  "occupied-bg": "#E2E8F0",
  "occupied-ink": "#334155",
  "occupied-soft-bg": "#E2E8F0",
  "occupied-soft-ink": "#334155",
  "unconfirmed-bg": "#FFF7E6",
  "unconfirmed-line": "#B45309",
  "unconfirmed-ink": "#92400E",
} as const;

export type PublicThemeToken = keyof typeof PUBLIC_THEME_OVERRIDES;

// Tailwind 4 utilities read `var(--color-<token>)` where they are used, so
// setting the variables on the wrapper re-colours every public component
// without renaming a class.
export const publicThemeStyle = Object.fromEntries(
  Object.entries(PUBLIC_THEME_OVERRIDES).map(([token, value]) => [`--color-${token}`, value]),
) as CSSProperties;
