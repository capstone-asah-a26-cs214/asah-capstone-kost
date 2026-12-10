import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAIN_CONTENT_ID, SKIP_TO_MAIN_LABEL } from "@/lib/skip-link";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-redesign R13.6, R13.7: the public layout starts with the skip link,
// every public <main> is its target, and only the public layout sets a theme
// colour.

const read = (...parts: string[]) => stripComments(readFileSync(path.join(webRoot, ...parts), "utf8"));

describe("skip link to the main content (R13.6)", () => {
  it("is the first element of the public layout and points at the main id", () => {
    const layout = read("app", "(public)", "layout.tsx");
    const body = layout.slice(layout.indexOf("font-public"));
    expect(body.indexOf("<a")).toBeGreaterThan(-1);
    expect(body.indexOf("<a")).toBeLessThan(body.indexOf("{children}"));
    expect(layout).toContain("href={`#${MAIN_CONTENT_ID}`}");
    expect(layout).toContain("{SKIP_TO_MAIN_LABEL}");
    expect(layout).toMatch(/className="sr-only focus:not-sr-only/);
    expect(MAIN_CONTENT_ID).toBe("isi-utama");
    expect(SKIP_TO_MAIN_LABEL).toBe("Lewati ke isi utama");
  });

  it.each([
    ["page.tsx"],
    ["kamar/[code]/page.tsx"],
    ["kamar/[code]/not-found.tsx"],
    ["biaya-dan-aturan/page.tsx"],
  ])("gives the <main> of %s the target id and focusability", (file) => {
    const source = read("app", "(public)", ...file.split("/"));
    const mains = source.match(/<main [^>]*>/g) ?? [];
    expect(mains).toHaveLength(1);
    expect(mains[0]).toContain("id={MAIN_CONTENT_ID}");
    expect(mains[0]).toContain("tabIndex={-1}");
  });
});

describe("theme colour (R13.7, R11.4)", () => {
  it("is set by the public layout only, white like the header", () => {
    expect(read("app", "(public)", "layout.tsx")).toMatch(/themeColor: "#FFFFFF"/);
    expect(read("app", "layout.tsx")).not.toContain("themeColor");
    expect(read("app", "pengelola", "(panel)", "layout.tsx")).not.toContain("themeColor");
  });
});
