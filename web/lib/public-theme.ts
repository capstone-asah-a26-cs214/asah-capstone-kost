import type { CSSProperties } from "react";

// public-refresh R2.5, R2.6 (owner decision of 9 December 2026): the public
// pages use the Kapur page colour and the Nila accent, while the manager panel
// keeps the values of docs/tampilan.md, "Token warna". The three tokens are
// overridden only by app/(public)/layout.tsx. docs/tampilan.md, "Token timpaan
// halaman publik", lists the same values; web/tests/design-tokens.test.ts
// checks that the two agree, key for key.
export const PUBLIC_THEME_OVERRIDES = {
  page: "#F2F3EF",
  accent: "#1F3A7A",
  "accent-hover": "#172C5E",
} as const;

export type PublicThemeToken = keyof typeof PUBLIC_THEME_OVERRIDES;

// Tailwind 4 utilities read `var(--color-<token>)` where they are used, so
// setting the variables on the wrapper re-colours every public component
// without renaming a class.
export const publicThemeStyle = Object.fromEntries(
  Object.entries(PUBLIC_THEME_OVERRIDES).map(([token, value]) => [`--color-${token}`, value]),
) as CSSProperties;
