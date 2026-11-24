import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// public-catalog task 4a: no emoji in the screens (docs/tampilan.md, "Ikon").
// Icons are stroke SVG from components/ui/icons.tsx; an emoji would look
// different on every phone and read out oddly on a screen reader.

const EMOJI = /\p{Extended_Pictographic}/u;

// The copyright sign is Extended_Pictographic too, but it shows as text
// unless a variation selector 16 follows it. The OpenStreetMap attribution
// needs it ("© kontributor OpenStreetMap", owner, 24 November 2026), so the
// plain sign is the one exception; its emoji form still counts.
const ALLOWED_TEXT_SYMBOLS = /©(?!️)/g;
const hasEmoji = (line: string) => EMOJI.test(line.replace(ALLOWED_TEXT_SYMBOLS, ""));

describe("no emoji in web/app and web/components", () => {
  const files = ["app", "components"]
    .flatMap((dir) => listFiles(dir))
    .filter((file) => /\.(ts|tsx|css|js|mjs)$/.test(file));

  it("finds the source files", () => {
    expect(files).toEqual(expect.arrayContaining(["app/layout.tsx", "components/ui/icons.tsx"]));
  });

  it("finds an emoji when there is one", () => {
    expect(EMOJI.test(String.fromCodePoint(0x1f3e0))).toBe(true);
    expect(EMOJI.test("Kamar tersedia")).toBe(false);
  });

  it("allows the plain copyright sign only, not its emoji form or other symbols", () => {
    expect(hasEmoji("© kontributor OpenStreetMap")).toBe(false);
    expect(hasEmoji("©️ kontributor")).toBe(true);
    expect(hasEmoji("®")).toBe(true);
    expect(hasEmoji(`© ${String.fromCodePoint(0x1f3e0)}`)).toBe(true);
  });

  it.each(files)("%s holds no emoji", (file) => {
    const lines = readFileSync(path.join(webRoot, file), "utf8").split(/\r?\n/);
    const found = lines.flatMap((line, index) => (hasEmoji(line) ? [`${index + 1}: ${line.trim()}`] : []));
    expect(found).toEqual([]);
  });
});
