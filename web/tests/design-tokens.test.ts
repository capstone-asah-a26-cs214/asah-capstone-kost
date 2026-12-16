import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { listFiles, webRoot } from "./helpers/repo-files";

// public-catalog task 4a: the design tokens of docs/tampilan.md and their
// contrast (public-catalog R7.7, R7.8; admin-auth R6.5; room-management
// R10.6). The two tables of docs/tampilan.md are the source; app/globals.css
// must hold the same values, and every colour pair must meet its minimum by
// the WCAG 2.x formula.
//
// panel-figma-v4 Task 1 (R1, R4.5, R17; owner, 11 December 2026): one v4
// token set for the public pages, the manager panel, and the root error
// pages. The public pages no longer override tokens, so the tables "Token
// timpaan halaman publik" and "Pasangan warna halaman publik" are gone and
// their pairs are in "Pasangan warna". This file replaces the tests on those
// two tables, on the public layout applying `publicThemeStyle`, on the
// public-only focus and pill rules, and on "the panel does not use the blue
// tokens" (docs/testing/panel-figma-v4.md lists each old test and its
// replacement).

const tampilan = readFileSync(path.join(webRoot, "..", "docs", "tampilan.md"), "utf8").replaceAll("\r\n", "\n");
const globalsCss = readFileSync(path.join(webRoot, "app", "globals.css"), "utf8");
const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

// The rows of the table under a "## " heading, as arrays of trimmed cells,
// without the header and the separator.
function tableRows(markdown: string, heading: string): string[][] {
  const start = markdown.indexOf(`\n## ${heading}\n`);
  if (start === -1) throw new Error(`No section "${heading}" in docs/tampilan.md`);
  const rest = markdown.slice(start + 1);
  const next = rest.indexOf("\n## ", 1);
  const section = next === -1 ? rest : rest.slice(0, next);
  const lines = section.split(/\r?\n/).filter((line) => line.startsWith("|"));
  return lines.slice(2).map((line) =>
    line
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim()),
  );
}

const tokenName = (cell: string) => cell.replace(/^`|`$/g, "");

const docTokens = new Map(
  tableRows(tampilan, "Token warna").map(([name, value]) => [tokenName(name), value.toUpperCase()]),
);

const cssTokens = new Map(
  [...globalsCss.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6});/g)].map(([, name, value]) => [
    name,
    value.toUpperCase(),
  ]),
);

type Pair = { fore: string; back: string; kind: string; minimum: number; stated: number };

const pairs: Pair[] = tableRows(tampilan, "Pasangan warna").map(([fore, back, kind, minimum, stated]) => ({
  fore: tokenName(fore),
  back: tokenName(back),
  kind,
  minimum: Number(minimum),
  stated: Number(stated.replace(",", ".")),
}));

const has = (fore: string, back: string, kind: string) =>
  pairs.some((pair) => pair.fore === fore && pair.back === back && pair.kind === kind);

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// The end of the `@layer base { ... }` block of globals.css.
function baseLayerEnd(): number {
  const layerAt = globalsCss.indexOf("@layer base {");
  const layerBody = globalsCss.slice(layerAt);
  let depth = 0;
  for (let i = layerBody.indexOf("{"); i < layerBody.length; i += 1) {
    if (layerBody[i] === "{") depth += 1;
    if (layerBody[i] === "}") depth -= 1;
    if (depth === 0) return layerAt + i;
  }
  return -1;
}

describe("the contrast formula", () => {
  it("gives 21 for black on white and 1 for a colour on itself", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#F4F7FE", "#F4F7FE")).toBeCloseTo(1, 5);
  });
});

describe("tokens (docs/tampilan.md, Token warna)", () => {
  it("reads every token of the table with a six-digit value", () => {
    expect(docTokens.size).toBeGreaterThanOrEqual(30);
    for (const [name, value] of docTokens) {
      expect(name, name).toMatch(/^[a-z0-9-]+$/);
      expect(value, name).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("are in app/globals.css with the same values, and nothing else is", () => {
    expect(Object.fromEntries(cssTokens)).toEqual(Object.fromEntries(docTokens));
  });

  it("are the v4 Biru values for every page (panel-figma-v4 R1.1, design.md 2.1)", () => {
    expect(Object.fromEntries(docTokens)).toMatchObject({
      page: "#F4F7FE",
      surface: "#FFFFFF",
      "card-line": "#E2E8F0",
      "control-line": "#7B8AA3",
      ink: "#0F172A",
      "ink-2": "#475569",
      "ink-3": "#5A6A80",
      accent: "#FFC83D",
      "accent-hover": "#FFD466",
      "available-bg": "#DCFCE7",
      "available-ink": "#166534",
      "occupied-bg": "#E2E8F0",
      "occupied-ink": "#334155",
      "occupied-soft-bg": "#E2E8F0",
      "occupied-soft-ink": "#334155",
      "unconfirmed-bg": "#FFF7E6",
      "unconfirmed-line": "#B45309",
      "unconfirmed-ink": "#92400E",
      primary: "#2563EB",
      "primary-strong": "#1D4ED8",
      "primary-soft": "#E8EFFE",
      navy: "#0F1E4A",
      photo: "#D6E2F5",
      "photo-ink": "#3B4A63",
    });
  });

  it("keep the owner's photo placeholder label and the new inactive ground (C16, PF1)", () => {
    expect(docTokens.get("placeholder-ink")).toBe("#5B5446");
    expect(docTokens.get("inactive-bg")).toBe("#F1F5F9");
    // "Belum terkonfirmasi" never takes the available colours.
    expect(docTokens.get("unconfirmed-bg")).not.toBe(docTokens.get("available-bg"));
  });
});

describe("no public override is left (panel-figma-v4 R1.2)", () => {
  const layoutSource = read("app/(public)/layout.tsx");

  it("PUBLIC_THEME_OVERRIDES only repeats the root tokens, value for value", () => {
    expect(Object.keys(PUBLIC_THEME_OVERRIDES).length).toBeGreaterThanOrEqual(17);
    for (const [token, value] of Object.entries(PUBLIC_THEME_OVERRIDES)) {
      expect(docTokens.get(token), token).toBe(value.toUpperCase());
      expect(cssTokens.get(token), token).toBe(value.toUpperCase());
    }
  });

  it("the public layout sets no style and imports no theme override, but keeps data-theme", () => {
    expect(layoutSource).not.toMatch(/publicThemeStyle/);
    expect(layoutSource).not.toMatch(/\bstyle=\{/);
    expect(layoutSource).toMatch(/data-theme="public"/);
    expect(read("lib/public-theme.ts")).not.toMatch(/export const publicThemeStyle/);
  });

  it("the override tables are gone from docs/tampilan.md", () => {
    expect(tampilan).not.toMatch(/\n## Token timpaan halaman publik\n/);
    expect(tampilan).not.toMatch(/\n## Pasangan warna halaman publik\n/);
  });
});

describe("colour pairs (docs/tampilan.md, Pasangan warna)", () => {
  it("reads the pairs, with 4.5 for text and 3 for component borders", () => {
    expect(pairs.length).toBeGreaterThanOrEqual(60);
    for (const pair of pairs) {
      expect(["teks", "batas"], `${pair.fore} on ${pair.back}`).toContain(pair.kind);
      expect(pair.minimum, `${pair.fore} on ${pair.back}`).toBe(pair.kind === "teks" ? 4.5 : 3);
    }
  });

  it("use only tokens of the table", () => {
    for (const pair of pairs) {
      expect(docTokens.has(pair.fore), pair.fore).toBe(true);
      expect(docTokens.has(pair.back), pair.back).toBe(true);
    }
  });

  it.each(pairs.map((pair) => [`${pair.fore} on ${pair.back} (${pair.kind})`, pair] as const))(
    "%s meets its minimum, and the written ratio is the computed one",
    (_label, pair) => {
      const ratio = contrast(docTokens.get(pair.fore)!, docTokens.get(pair.back)!);
      expect(ratio).toBeGreaterThanOrEqual(pair.minimum);
      expect(Math.abs(ratio - pair.stated)).toBeLessThan(0.01);
    },
  );

  it("include the pairs the owner asked to be proven", () => {
    // Text on the page colours and on white, and on the "Tidak aktif" ground.
    for (const fore of ["ink", "ink-2", "ink-3", "error-ink", "primary", "primary-strong"]) {
      expect(has(fore, "page", "teks"), fore).toBe(true);
    }
    for (const fore of ["ink", "ink-2", "ink-3", "error-ink", "primary", "primary-strong"]) {
      expect(has(fore, "surface", "teks"), fore).toBe(true);
    }
    for (const fore of ["ink", "ink-2", "ink-3", "primary"]) expect(has(fore, "inactive-bg", "teks"), fore).toBe(true);
    expect(has("placeholder-ink", "placeholder-a", "teks")).toBe(true);
    expect(has("placeholder-ink", "placeholder-b", "teks")).toBe(true);
    // Field, chip, and segment borders on every ground (C16; PF1).
    for (const back of ["surface", "page", "inactive-bg"]) expect(has("control-line", back, "batas")).toBe(true);
    // The "Belum terkonfirmasi" dashed edge on its own ground and both grounds.
    for (const back of ["unconfirmed-bg", "surface", "page"]) expect(has("unconfirmed-line", back, "batas")).toBe(true);
    // The ink focus line and the ink edge of a yellow button (R4.5).
    for (const back of ["page", "surface"]) expect(has("ink", back, "batas"), back).toBe(true);
    for (const [fore, back] of [
      ["available-ink", "available-bg"],
      ["occupied-ink", "occupied-bg"],
      // The count boxes of the room panel (room-management task 17, K16).
      ["occupied-soft-ink", "occupied-soft-bg"],
      ["unconfirmed-ink", "unconfirmed-bg"],
      ["simulated-ink", "simulated-bg"],
      ["error-ink", "error-bg"],
      ["ink", "accent"],
      ["ink", "accent-hover"],
      ["surface", "primary"],
      ["surface", "primary-strong"],
      ["primary-strong", "primary-soft"],
      ["surface", "navy"],
      ["photo-ink", "photo"],
    ]) {
      expect(has(fore, back, "teks"), `${fore} on ${back}`).toBe(true);
    }
  });

  it("include the new pairs of panel-figma-v4 design.md 3", () => {
    // "Urungkan": yellow text and edge on the navy notice.
    expect(has("accent", "navy", "teks")).toBe(true);
    expect(has("accent", "navy", "batas")).toBe(true);
    // The edge of a chosen "Terisi" segment, and the soft button on blue.
    expect(has("occupied-ink", "surface", "batas")).toBe(true);
    expect(has("occupied-ink", "occupied-bg", "batas")).toBe(true);
    expect(has("primary-soft", "primary", "batas")).toBe(true);
    // The yellow button on blue, the blue outline, and the focus line on blue and navy.
    for (const [fore, back] of [
      ["accent", "primary"],
      ["primary", "surface"],
      ["primary", "navy"],
      ["surface", "primary"],
      ["surface", "navy"],
      ["available-ink", "surface"],
      ["primary-strong", "primary-soft"],
    ]) {
      expect(has(fore, back, "batas"), `${fore} on ${back}`).toBe(true);
    }
  });

  it("never list blue text on light blue, which is only 4.48:1 (public-figma-v4 R3.2)", () => {
    expect(contrast(docTokens.get("primary")!, docTokens.get("primary-soft")!)).toBeLessThan(4.5);
    expect(pairs.some((pair) => pair.fore === "primary" && pair.back === "primary-soft" && pair.kind === "teks")).toBe(false);
  });

  it("never list the yellow accent as text or a border on a light ground, nor as a ground for white text (K1)", () => {
    const light = new Set(["page", "surface", "inactive-bg", "primary-soft"]);
    for (const pair of pairs) {
      if (pair.fore === "accent" || pair.fore === "accent-hover") {
        expect(light.has(pair.back), `${pair.fore} on ${pair.back}`).toBe(false);
      }
      if (pair.back === "accent" || pair.back === "accent-hover") {
        expect(pair.fore, `${pair.fore} on ${pair.back}`).toBe("ink");
      }
    }
  });
});

describe("focus indicator and status pill (panel-figma-v4 R4.5, PF8)", () => {
  it("is one root rule: a 3 px ink line with 2 px of space, white on blue and navy grounds", () => {
    expect(globalsCss).toMatch(
      /\n {2}:focus-visible \{\s*outline: 3px solid var\(--color-ink\);\s*outline-offset: 2px;\s*\}/,
    );
    expect(globalsCss).toMatch(
      /\n {2}:is\(\.on-primary, \.on-navy\) :focus-visible \{\s*outline-color: var\(--color-surface\);/,
    );
    // No public-only copy and no accent focus line remain.
    expect(globalsCss).not.toMatch(/\[data-theme="public"\][^{]*:focus-visible/);
    expect(globalsCss).not.toMatch(/outline:[^;]*--color-accent/);
  });

  it("gives every status pill the 12/16 type outside every layer, without touching StatusPill (owner, 10 Dec 2026)", () => {
    const rule = globalsCss.match(/\nspan\[data-status\] \{([^}]*)\}/);
    expect(rule, "pill rule").not.toBeNull();
    const body = rule![1];
    expect(body).toMatch(/font-size: 12px;/);
    expect(body).toMatch(/line-height: 16px;/);
    expect(body).toMatch(/font-weight: 500;/);
    expect(body).toMatch(/letter-spacing: 0\.2px;/);
    expect(body).toMatch(/padding: 4px 10px 4px 8px;/);
    expect(globalsCss).not.toMatch(/\[data-theme="public"\] span\[data-status\]/);
    const layerEnd = baseLayerEnd();
    expect(layerEnd).toBeGreaterThan(0);
    expect(globalsCss.indexOf("\nspan[data-status] {")).toBeGreaterThan(layerEnd);
  });

  // At the root since panel-figma-v4 Task 20 (K20, T13-9), so the panel has
  // them too; it was `[data-theme="public"]` before, with the same values.
  it("sets primary at 15% as the tap highlight and touch-action: manipulation at the root, for the public pages and the panel (public-redesign R13.7; public-figma-v4 Task 21)", () => {
    expect(globalsCss).toMatch(/\n {2}html \{\s*-webkit-tap-highlight-color: rgb\(37 99 235 \/ 0\.15\);/);
    expect(globalsCss).toMatch(/\n {2}:is\(a, button, summary, label, input, select, textarea\) \{\s*touch-action: manipulation;/);
    expect(globalsCss.match(/^\s*-webkit-tap-highlight-color:/gm)).toHaveLength(1);
    expect(globalsCss.match(/^\s*touch-action:/gm)).toHaveLength(1);
  });
});

// panel-figma-v4 R1.4, R1.5 (design.md 2.2): the accent is the v4 yellow, so
// the panel and the root error pages use `primary` for buttons, links, and
// chosen rows; never an accent class. The public components keep the yellow
// button (components/catalog), so they are not in this list.
// panel-figma-v4 R3.5 (Task 3): yellow is allowed in two files only, each
// for exactly the classes listed: the shared "Kuning" button variant (on the
// blue Promosikan card), and "Urungkan" on the navy notice.
const ACCENT_ALLOWED: Record<string, string[]> = {
  "components/ui/button-class.ts": ["bg-accent", "hover:bg-accent-hover"],
  "components/panel/status-toast.tsx": ["border-accent", "text-accent"],
  // panel-figma-v4 Task 6: the count badge of "Perlu perhatian", ink text.
  "components/dashboard/attention-card.tsx": ["bg-accent"],
  // panel-figma-v4 Task 7: the star tile of "Paling banyak ditanyakan", ink
  // icon ([turunan PF21]).
  "components/dashboard/panel-most-asked.tsx": ["bg-accent"],
};
const PANEL_AND_ERROR_FILES = [
  ...listFiles("app/pengelola"),
  ...listFiles("components/panel"),
  ...listFiles("components/rooms"),
  ...listFiles("components/dashboard"),
  ...listFiles("components/indicators"),
  ...listFiles("components/promotion"),
  ...listFiles("components/ui"),
  "app/error.tsx",
  "app/global-error.tsx",
  "app/not-found.tsx",
].filter((file) => /\.tsx?$/.test(file));
const ACCENT_CLASS = /(?<![\w-])(?:[\w:[\]-]*:)?(?:bg|text|border|ring|outline|fill|stroke|decoration|accent)-accent(?:-hover)?(?![\w-])/;

describe("the panel and the error pages never use the accent (panel-figma-v4 R1.4, R1.5)", () => {
  it("finds the panel files", () => {
    expect(PANEL_AND_ERROR_FILES.length).toBeGreaterThan(40);
  });

  it.each(PANEL_AND_ERROR_FILES.filter((file) => !(file in ACCENT_ALLOWED)).map((file) => [file] as const))(
    "%s has no accent colour class",
    (file) => {
      expect(read(file)).not.toMatch(ACCENT_CLASS);
    },
  );

  it.each(Object.entries(ACCENT_ALLOWED))("%s uses only its allowed accent classes (R3.5)", (file, allowed) => {
    expect(PANEL_AND_ERROR_FILES).toContain(file);
    const found = [...read(file).matchAll(new RegExp(ACCENT_CLASS.source, "g"))].map(([match]) => match);
    expect(found.length).toBeGreaterThan(0);
    expect([...new Set(found)].sort()).toEqual([...allowed].sort());
  });

  it("puts the yellow of the notice on navy only", () => {
    const toast = read("components/panel/status-toast.tsx");
    expect(toast).toMatch(/on-navy[^"]*bg-navy/);
    expect(toast).not.toMatch(/bg-(?:surface|page)\b(?!\/)/);
  });

  it("the check catches the old classes", () => {
    for (const old of [
      "bg-accent text-surface",
      "hover:bg-accent-hover",
      "text-accent underline",
      "accent-accent",
      "has-[:checked]:border-accent",
      "has-[:focus-visible]:outline-accent",
    ]) {
      expect(old, old).toMatch(ACCENT_CLASS);
    }
    for (const fine of ["bg-primary", "text-primary-strong", "accent-primary", "ACCENT_ON_PRIMARY_PILL"]) {
      expect(fine, fine).not.toMatch(ACCENT_CLASS);
    }
  });
});

// History: public-figma-v4 Task 7 removed the house route tokens, and Task 21
// (owner, 11 December 2026) removed the two tokens of the old navy board of
// public-redesign K2 (#123057 and its light text #C9D6E8), their contrast
// pairs, the board wrapper class, and the pill ring option. The old names are
// built from parts, so this file is the only one that spells them, and only
// as history.
const OLD_BOARD = ["si", "gn"].join("");
const OLD_BOARD_NAMES = [OLD_BOARD, `${OLD_BOARD}-ink-2`];
const OLD_BOARD_USE = new RegExp(
  [
    `--color-${OLD_BOARD}\\b`,
    `\\b(bg|text|ring|border|outline|from|to|fill|stroke)-${OLD_BOARD}(-ink-2)?\\b`,
    `\\bon-${OLD_BOARD}\\b`,
    `ON_${OLD_BOARD.toUpperCase()}_RING`,
    `\\bon${OLD_BOARD[0].toUpperCase()}${OLD_BOARD.slice(1)}\\b`,
    `hero-${OLD_BOARD}\\b`,
    "--color-route-",
  ].join("|"),
);

describe("old board and route tokens are gone (public-figma-v4 Task 7 and Task 21)", () => {
  it("are absent from the token table and globals.css", () => {
    for (const token of [...OLD_BOARD_NAMES, "route-front", "route-back"]) {
      expect(docTokens.has(token), token).toBe(false);
      expect(cssTokens.has(token), token).toBe(false);
    }
    expect(globalsCss).not.toMatch(OLD_BOARD_USE);
  });

  it("are used by no file of web/app, web/components, or web/lib", () => {
    const files = [...listFiles("app"), ...listFiles("components"), ...listFiles("lib")].filter((file) =>
      /\.(tsx?|css)$/.test(file),
    );
    expect(files.length).toBeGreaterThan(50);
    for (const file of files) {
      expect(read(file), file).not.toMatch(OLD_BOARD_USE);
    }
  });

  it("are in no colour pair", () => {
    for (const pair of pairs) {
      expect(OLD_BOARD_NAMES, `${pair.fore} on ${pair.back}`).not.toContain(pair.fore);
      expect(OLD_BOARD_NAMES, `${pair.fore} on ${pair.back}`).not.toContain(pair.back);
    }
  });
});
