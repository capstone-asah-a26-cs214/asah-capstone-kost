import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// public-redesign R2.1, R2.3, R2.7 (owner decisions K1 and K3): on the public
// pages the yellow accent is only the fill of the accent button, with ink
// text and an ink edge; links are ink and underlined, never accent-coloured.
// This test reads the class strings of the public components and route files.

const PUBLIC_FILES = [...listFiles("components/catalog"), ...listFiles("app/(public)")].filter((file) =>
  file.endsWith(".tsx"),
);

// Every string literal and template literal of a source file.
function stringLiterals(source: string): string[] {
  return [...source.matchAll(/"[^"\n]*"|`[^`]*`/g)].map(([literal]) => literal.slice(1, -1));
}

const hasClass = (classes: string, name: string) =>
  new RegExp(`(^|[\\s"'\`{])${name.replace(/[-:[\]/]/g, (c) => `\\${c}`)}($|[\\s"'\`}])`).test(classes);

type Finding = { file: string; literal: string };

function scan(check: (literal: string) => boolean): Finding[] {
  const found: Finding[] = [];
  for (const file of PUBLIC_FILES) {
    const source = readFileSync(path.join(webRoot, file), "utf8");
    for (const literal of stringLiterals(source)) {
      if (check(literal)) found.push({ file, literal });
    }
  }
  return found;
}

describe("public component class strings (public-redesign R2.7)", () => {
  it("cover the public components and route files", () => {
    expect(PUBLIC_FILES).toContain("components/catalog/catalog-hero.tsx");
    expect(PUBLIC_FILES).toContain("components/catalog/chat-widget.tsx");
    expect(PUBLIC_FILES).toContain("app/(public)/page.tsx");
  });

  it("never colour text or links with the accent (K3)", () => {
    const found = scan((literal) => /(^|[\s:])text-accent(-hover)?($|\s)/.test(literal));
    expect(found).toEqual([]);
  });

  it("never put white text on the accent fill, and give every accent fill ink text and an ink edge (K1)", () => {
    const fills = scan((literal) => hasClass(literal, "bg-accent"));
    // public-figma-v4 Task 5 removed the banner's accent button, Task 11 made
    // the room WhatsApp button blue, and Task 15 made the FAQ "Tanya
    // pengelola" blue, so no accent fill is left in the components (the
    // yellow banner pill lives in public-button.ts as ACCENT_ON_PRIMARY_PILL,
    // tested there). This replaced the floor "at least one fill"; the rule
    // below still holds for any fill that comes back, and the last line
    // proves the check catches one.
    expect(fills).toEqual([]);
    expect(hasClass("border-2 border-ink bg-accent text-ink", "bg-accent")).toBe(true);
    for (const { file, literal } of fills) {
      expect(hasClass(literal, "text-surface") || hasClass(literal, "text-white"), `${file}: ${literal}`).toBe(false);
      expect(hasClass(literal, "text-ink"), `${file}: ${literal}`).toBe(true);
      expect(hasClass(literal, "border-ink"), `${file}: ${literal}`).toBe(true);
    }
  });

  it("never use the accent for a border, an outline, a ring, or an icon colour", () => {
    const found = scan((literal) => /(^|[\s:])(border|outline|ring|fill|stroke|decoration)-accent($|[\s-])/.test(literal));
    expect(found).toEqual([]);
  });

  // public-figma-v4 R3.2, R3.8: blue text on light blue is only 4.48:1, so
  // text on `primary-soft` is always `primary-strong`.
  it("never put blue `text-primary` on the light blue `bg-primary-soft` (public-figma-v4 R3.8)", () => {
    const found = scan((literal) => hasClass(literal, "bg-primary-soft") && hasClass(literal, "text-primary"));
    expect(found).toEqual([]);
  });

  it("would catch blue text on light blue in a class string", () => {
    const literal = "rounded-xl bg-primary-soft text-primary";
    expect(hasClass(literal, "bg-primary-soft") && hasClass(literal, "text-primary")).toBe(true);
    const fixed = "rounded-xl bg-primary-soft text-primary-strong";
    expect(hasClass(fixed, "bg-primary-soft") && hasClass(fixed, "text-primary")).toBe(false);
  });
});
