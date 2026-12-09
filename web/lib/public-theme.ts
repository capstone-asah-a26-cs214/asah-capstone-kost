import type { CSSProperties } from "react";

// public-redesign R2.5 (owner decision of 9 December 2026, Arah 2 "Papan
// petunjuk"): the public pages use their own page, ink, field-border, and
// accent colours, while the manager panel keeps the values of
// docs/tampilan.md, "Token warna". The tokens are overridden only by
// app/(public)/layout.tsx. docs/tampilan.md, "Token timpaan halaman publik",
// lists the same values; web/tests/design-tokens.test.ts checks that the two
// agree, key for key. The yellow accent is only the fill of the accent button
// (with ink text and an ink edge); links and the focus indicator are ink.
export const PUBLIC_THEME_OVERRIDES = {
  page: "#F3F5F4",
  ink: "#13243B",
  "ink-2": "#44536A",
  "ink-3": "#55627A",
  "control-line": "#6E7A8A",
  accent: "#F5B700",
  "accent-hover": "#FFC933",
} as const;

export type PublicThemeToken = keyof typeof PUBLIC_THEME_OVERRIDES;

// Tailwind 4 utilities read `var(--color-<token>)` where they are used, so
// setting the variables on the wrapper re-colours every public component
// without renaming a class.
export const publicThemeStyle = Object.fromEntries(
  Object.entries(PUBLIC_THEME_OVERRIDES).map(([token, value]) => [`--color-${token}`, value]),
) as CSSProperties;
