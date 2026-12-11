// public-figma-v4 R1.1 (owner decision of 10 December 2026, Figma "v4 Biru"):
// the page, line, ink, accent, and status colours of the public pages.
//
// panel-figma-v4 R1.1, R1.2 (owner, 11 December 2026): these are now the root
// tokens of web/app/globals.css for every page, so the public layout no
// longer overrides anything and `publicThemeStyle` is gone. The list stays,
// with the same values, because five public end-to-end tests read the v4
// colours from it, and they pass unchanged (R17.2).
// web/tests/design-tokens.test.ts checks that every value here equals the
// root token of the same name. The yellow accent is only the fill of a yellow
// button or of a pill on blue (with ink text, and an ink edge on a light
// ground); links and the focus indicator are never yellow.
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
  // Figma v4/Status: "Tersedia" light green, "Terisi" light slate, "Belum
  // terkonfirmasi" cream with an orange dashed edge, an info icon, and its
  // words; far paler than the yellow accent, and never the available colours.
  "available-bg": "#DCFCE7",
  "available-ink": "#166534",
  "occupied-bg": "#E2E8F0",
  "occupied-ink": "#334155",
  "occupied-soft-bg": "#E2E8F0",
  "occupied-soft-ink": "#334155",
  "unconfirmed-bg": "#FFF7E6",
  "unconfirmed-line": "#B45309",
  "unconfirmed-ink": "#92400E",
} as const;

export type PublicThemeToken = keyof typeof PUBLIC_THEME_OVERRIDES;
