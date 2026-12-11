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

const tampilan = readFileSync(path.join(webRoot, "..", "docs", "tampilan.md"), "utf8");
const globalsCss = readFileSync(path.join(webRoot, "app", "globals.css"), "utf8");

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

function readPairs(heading: string): Pair[] {
  return tableRows(tampilan, heading).map(([fore, back, kind, minimum, stated]) => ({
    fore: tokenName(fore),
    back: tokenName(back),
    kind,
    minimum: Number(minimum),
    stated: Number(stated.replace(",", ".")),
  }));
}

const pairs: Pair[] = readPairs("Pasangan warna");

// public-refresh R2.6, R2.7 and public-redesign R2.5, R2.6: the tokens
// overridden on the public pages, and the colour pairs of those pages, where
// every overridden token takes its public value.
const overrideRows = tableRows(tampilan, "Token timpaan halaman publik");
const docOverrides = new Map(
  overrideRows.map(([name, publicValue]) => [tokenName(name), publicValue.toUpperCase()]),
);
const publicPairs: Pair[] = readPairs("Pasangan warna halaman publik");
const publicValue = (token: string): string | undefined => docOverrides.get(token) ?? docTokens.get(token);
const layoutSource = readFileSync(path.join(webRoot, "app", "(public)", "layout.tsx"), "utf8");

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

describe("the contrast formula", () => {
  it("gives 21 for black on white and 1 for a colour on itself", () => {
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrast("#F6F4EF", "#F6F4EF")).toBeCloseTo(1, 5);
  });
});

describe("tokens (docs/tampilan.md, Token warna)", () => {
  it("reads every token of the table with a six-digit value", () => {
    expect(docTokens.size).toBeGreaterThanOrEqual(27);
    for (const [name, value] of docTokens) {
      expect(name, name).toMatch(/^[a-z0-9-]+$/);
      expect(value, name).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it("are in app/globals.css with the same values, and nothing else is", () => {
    expect(Object.fromEntries(cssTokens)).toEqual(Object.fromEntries(docTokens));
  });

  it("keep the values set by the owner (C16)", () => {
    expect(docTokens.get("control-line")).toBe("#8C8475");
    expect(docTokens.get("placeholder-ink")).toBe("#5B5446");
    expect(docTokens.get("inactive-bg")).toBe("#EEEBE5");
  });
});

describe("colour pairs (docs/tampilan.md, Pasangan warna)", () => {
  it("reads the pairs, with 4.5 for text and 3 for component borders", () => {
    expect(pairs.length).toBeGreaterThanOrEqual(31);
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
    const has = (fore: string, back: string, kind: string) =>
      pairs.some((pair) => pair.fore === fore && pair.back === back && pair.kind === kind);
    expect(has("placeholder-ink", "placeholder-a", "teks")).toBe(true);
    expect(has("placeholder-ink", "placeholder-b", "teks")).toBe(true);
    for (const back of ["surface", "page", "inactive-bg"]) expect(has("control-line", back, "batas")).toBe(true);
    for (const back of ["unconfirmed-bg", "surface", "page"]) expect(has("unconfirmed-line", back, "batas")).toBe(true);
    for (const [fore, back] of [
      ["available-ink", "available-bg"],
      ["occupied-ink", "occupied-bg"],
      // The count boxes of the room panel (room-management task 17, K16).
      ["occupied-soft-ink", "occupied-soft-bg"],
      ["unconfirmed-ink", "unconfirmed-bg"],
      ["simulated-ink", "simulated-bg"],
      ["error-ink", "error-bg"],
      ["panel-ink", "panel-bg"],
      ["panel-label", "panel-bg"],
    ]) {
      expect(has(fore, back, "teks"), `${fore} on ${back}`).toBe(true);
    }
  });
});

describe("public page overrides (docs/tampilan.md, Token timpaan halaman publik)", () => {
  it("list exactly the values app/(public)/layout.tsx applies, key for key", () => {
    const fromCode = Object.fromEntries(
      Object.entries(PUBLIC_THEME_OVERRIDES).map(([token, value]) => [token, value.toUpperCase()]),
    );
    expect(Object.fromEntries(docOverrides)).toEqual(fromCode);
    expect(docOverrides.size).toBeGreaterThanOrEqual(1);
  });

  it("only override tokens of the shared table, and state the shared value as the panel value", () => {
    for (const [name, , panelValue] of overrideRows) {
      const token = tokenName(name);
      expect(docTokens.has(token), token).toBe(true);
      expect(panelValue.toUpperCase(), token).toBe(docTokens.get(token));
    }
  });

  it("use six-digit values that differ from the panel values", () => {
    for (const [token, value] of docOverrides) {
      expect(value, token).toMatch(/^#[0-9A-F]{6}$/);
      expect(value, token).not.toBe(docTokens.get(token));
    }
  });

  it("are applied by the (public) route group layout", () => {
    expect(layoutSource).toMatch(/import \{ publicThemeStyle \} from "@\/lib\/public-theme";/);
    expect(layoutSource).toMatch(/style=\{publicThemeStyle\}/);
  });

  it("set the v4 Biru palette of the owner's choice (public-figma-v4 R1.1)", () => {
    expect(PUBLIC_THEME_OVERRIDES).toMatchObject({
      page: "#F4F7FE",
      "card-line": "#E2E8F0",
      "control-line": "#7B8AA3",
      ink: "#0F172A",
      "ink-2": "#475569",
      "ink-3": "#5A6A80",
      accent: "#FFC83D",
      "accent-hover": "#FFD466",
    });
  });

  it("give the v4 status colours: light green available, cream unconfirmed with an orange dashed edge (public-figma-v4 R1.1)", () => {
    expect(PUBLIC_THEME_OVERRIDES).toMatchObject({
      "available-bg": "#DCFCE7",
      "available-ink": "#166534",
      // Task 3: the light "Terisi" pill of v4/Status.
      "occupied-bg": "#E2E8F0",
      "occupied-ink": "#334155",
      "occupied-soft-bg": "#E2E8F0",
      "occupied-soft-ink": "#334155",
      "unconfirmed-bg": "#FFF7E6",
      "unconfirmed-line": "#B45309",
      "unconfirmed-ink": "#92400E",
    });
    // The panel keeps its dark "Terisi" pill.
    expect(docTokens.get("occupied-bg")).toBe("#3E4747");
    // "Belum terkonfirmasi" never takes the available colours.
    expect(PUBLIC_THEME_OVERRIDES["unconfirmed-bg"]).not.toBe(PUBLIC_THEME_OVERRIDES["available-bg"]);
    // The panel keeps the shared values.
    expect(docTokens.get("unconfirmed-bg")).toBe("#FFF6D6");
    expect(docTokens.get("available-bg")).toBe("#E3F1EE");
  });
});

describe("shared v4 tokens of the public pages (public-figma-v4 design.md 2.1)", () => {
  it("hold the Figma values", () => {
    expect(docTokens.get("primary")).toBe("#2563EB");
    expect(docTokens.get("primary-strong")).toBe("#1D4ED8");
    expect(docTokens.get("primary-soft")).toBe("#E8EFFE");
    expect(docTokens.get("navy")).toBe("#0F1E4A");
    expect(docTokens.get("photo")).toBe("#D6E2F5");
    expect(docTokens.get("photo-ink")).toBe("#3B4A63");
  });

  it("are not overridden, and are not used by the panel", () => {
    const panelFiles = [...listFiles("app/pengelola"), ...listFiles("components/panel"), ...listFiles("components/rooms")].filter(
      (file) => file.endsWith(".tsx") || file.endsWith(".ts"),
    );
    expect(panelFiles.length).toBeGreaterThan(0);
    for (const token of ["primary", "primary-strong", "primary-soft", "navy", "photo", "photo-ink"]) {
      expect(docOverrides.has(token), token).toBe(false);
      for (const file of panelFiles) {
        const source = readFileSync(path.join(webRoot, file), "utf8");
        expect(source, `${file} uses ${token}`).not.toMatch(
          new RegExp(`\\b(?:bg|text|border|ring|outline|fill|stroke|decoration|divide|from|via|to)-${token}(?![-\\w])`),
        );
      }
    }
  });

  it("give the public status pill the 12/16 type outside every layer, without touching StatusPill (Task 3, R1.7; owner, 10 Dec 2026)", () => {
    const rule = globalsCss.match(/\[data-theme="public"\] span\[data-status\] \{([^}]*)\}/);
    expect(rule, "public pill rule").not.toBeNull();
    const body = rule![1];
    expect(body).toMatch(/font-size: 12px;/);
    expect(body).toMatch(/line-height: 16px;/);
    expect(body).toMatch(/font-weight: 500;/);
    expect(body).toMatch(/letter-spacing: 0\.2px;/);
    expect(body).toMatch(/padding: 4px 10px 4px 8px;/);
    // Unlayered: the rule comes after the closing of @layer base, not inside it.
    const ruleAt = globalsCss.indexOf('[data-theme="public"] span[data-status]');
    const layerAt = globalsCss.indexOf("@layer base {");
    const layerBody = globalsCss.slice(layerAt);
    let depth = 0;
    let layerEnd = -1;
    for (let i = layerBody.indexOf("{"); i < layerBody.length; i += 1) {
      if (layerBody[i] === "{") depth += 1;
      if (layerBody[i] === "}") depth -= 1;
      if (depth === 0) {
        layerEnd = layerAt + i;
        break;
      }
    }
    expect(layerEnd).toBeGreaterThan(layerAt);
    expect(ruleAt).toBeGreaterThan(layerEnd);
  });

  // public-figma-v4 Task 21: the old navy board wrapper class left with the
  // board; only the blue and navy v4 grounds remain.
  it("turn the focus indicator white on the blue and navy grounds (public-figma-v4 R3.6)", () => {
    expect(globalsCss).toMatch(
      /\[data-theme="public"\] :is\(\.on-primary, \.on-navy\) :focus-visible \{\s*outline-color: var\(--color-surface\);/,
    );
  });

  it("use primary at 15% as the public tap highlight (public-redesign R13.7; public-figma-v4 Task 21)", () => {
    expect(globalsCss).toMatch(/\[data-theme="public"\] \{\s*-webkit-tap-highlight-color: rgb\(37 99 235 \/ 0\.15\);/);
    expect(docTokens.get("primary")).toBe("#2563EB");
  });
});

// History: public-figma-v4 Task 7 removed the house route tokens, and Task 21
// (owner, 11 December 2026) removed the two tokens of the old navy board of
// public-redesign K2 (#123057 and its light text #C9D6E8), their contrast
// pairs, the board wrapper class, and the pill ring option. This replaces
// "shared tokens of the sign board" (two tests on their values and on not
// being overridden) and gathers the scattered absence checks of the board
// classes (catalog-hero, catalog-layout, chat-widget, faq, room-card tests)
// into one check over every public file. The old names are built from parts,
// so this file is the only one that spells them, and only as history.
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
  it("are absent from the token table, the overrides, and globals.css", () => {
    for (const token of [...OLD_BOARD_NAMES, "route-front", "route-back"]) {
      expect(docTokens.has(token), token).toBe(false);
      expect(docOverrides.has(token), token).toBe(false);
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
      expect(readFileSync(path.join(webRoot, file), "utf8"), file).not.toMatch(OLD_BOARD_USE);
    }
  });

  it("are in no colour pair of the public pages", () => {
    for (const pair of publicPairs) {
      expect(OLD_BOARD_NAMES, `${pair.fore} on ${pair.back}`).not.toContain(pair.fore);
      expect(OLD_BOARD_NAMES, `${pair.fore} on ${pair.back}`).not.toContain(pair.back);
    }
  });
});

describe("public colour pairs (docs/tampilan.md, Pasangan warna halaman publik)", () => {
  it("reads the pairs, with 4.5 for text and 3 for component borders", () => {
    expect(publicPairs.length).toBeGreaterThanOrEqual(20);
    for (const pair of publicPairs) {
      expect(["teks", "batas"], `${pair.fore} on ${pair.back}`).toContain(pair.kind);
      expect(pair.minimum, `${pair.fore} on ${pair.back}`).toBe(pair.kind === "teks" ? 4.5 : 3);
    }
  });

  it("use only tokens of the shared table or the overrides", () => {
    for (const pair of publicPairs) {
      expect(publicValue(pair.fore), pair.fore).toBeDefined();
      expect(publicValue(pair.back), pair.back).toBeDefined();
    }
  });

  it.each(publicPairs.map((pair) => [`${pair.fore} on ${pair.back} (${pair.kind})`, pair] as const))(
    "%s meets its minimum with the public values, and the written ratio is the computed one",
    (_label, pair) => {
      const ratio = contrast(publicValue(pair.fore)!, publicValue(pair.back)!);
      expect(ratio).toBeGreaterThanOrEqual(pair.minimum);
      expect(Math.abs(ratio - pair.stated)).toBeLessThan(0.01);
    },
  );

  it("include the pairs the owner asked to be proven (public-redesign R2.6, R4.4, R6.7)", () => {
    const has = (fore: string, back: string, kind: string) =>
      publicPairs.some((pair) => pair.fore === fore && pair.back === back && pair.kind === kind);
    // Text on the public page colour and on white.
    for (const fore of ["ink", "ink-2", "ink-3", "error-ink"]) expect(has(fore, "page", "teks"), fore).toBe(true);
    for (const fore of ["ink", "ink-2", "ink-3"]) expect(has(fore, "surface", "teks"), fore).toBe(true);
    // Ink text on the yellow accent button and its hover (K1).
    expect(has("ink", "accent", "teks")).toBe(true);
    expect(has("ink", "accent-hover", "teks")).toBe(true);
    // The ink edge of the accent button, ink links, and the focus indicator (K3, R2.4).
    for (const back of ["page", "surface"]) expect(has("ink", back, "batas"), back).toBe(true);
    // The pairs of the old navy board (R6.7; owner, 10 December 2026) left
    // with its tokens (public-figma-v4 Task 21); the v4 navy footer pairs are
    // in the next test. The house route pairs left with the routes (Task 7).
    // Field borders on the public grounds.
    for (const back of ["page", "surface"]) expect(has("control-line", back, "batas"), back).toBe(true);
    // The "Belum terkonfirmasi" pill: its text, and its dashed edge on its own ground and on both grounds (R3.2).
    expect(has("unconfirmed-ink", "unconfirmed-bg", "teks")).toBe(true);
    for (const back of ["unconfirmed-bg", "surface", "page"]) {
      expect(has("unconfirmed-line", back, "batas"), back).toBe(true);
    }
  });

  it("include the v4 pairs of public-figma-v4 design.md 3", () => {
    const has = (fore: string, back: string, kind: string) =>
      publicPairs.some((pair) => pair.fore === fore && pair.back === back && pair.kind === kind);
    for (const [fore, back] of [
      ["surface", "primary"],
      ["surface", "primary-strong"],
      ["primary", "surface"],
      ["primary", "page"],
      ["primary-strong", "primary-soft"],
      ["primary-strong", "surface"],
      ["ink-3", "primary-soft"],
      ["ink-2", "unconfirmed-bg"],
      ["surface", "navy"],
      ["primary-soft", "navy"],
      ["photo-ink", "photo"],
      ["available-ink", "available-bg"],
      ["occupied-ink", "occupied-bg"],
      ["occupied-soft-ink", "occupied-soft-bg"],
    ]) {
      expect(has(fore, back, "teks"), `${fore} on ${back}`).toBe(true);
    }
    for (const [fore, back] of [
      ["primary", "surface"],
      ["accent", "primary"],
      ["primary", "navy"],
      ["surface", "primary"],
      ["surface", "navy"],
      ["available-ink", "surface"],
      // public-figma-v4 Task 21: the primary-strong icon of the panel
      // pictogram on its primary-soft square (Figma 72:73).
      ["primary-strong", "primary-soft"],
    ]) {
      expect(has(fore, back, "batas"), `${fore} on ${back}`).toBe(true);
    }
  });

  it("never list blue text on light blue, which is only 4.48:1 (public-figma-v4 R3.2)", () => {
    expect(contrast(docTokens.get("primary")!, docTokens.get("primary-soft")!)).toBeLessThan(4.5);
    expect(publicPairs.some((pair) => pair.fore === "primary" && pair.back === "primary-soft")).toBe(false);
  });

  it("never list the yellow accent as text or as a border on a light ground (K1)", () => {
    const light = new Set(["page", "surface"]);
    for (const pair of publicPairs) {
      if (pair.fore === "accent" || pair.fore === "accent-hover") {
        expect(light.has(pair.back), `${pair.fore} on ${pair.back}`).toBe(false);
      }
    }
  });
});
