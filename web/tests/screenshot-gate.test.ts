import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// catalog-reach R10.1 (task 13): an e2e run rewrites the screenshots in
// docs/testing only when UPDATE_SCREENSHOTS=1. Every screenshot in web/e2e
// goes through a path helper that checks the variable, and no spec names the
// docs folder in a screenshot call.

const E2E_DIR = path.join(webRoot, "e2e");
const specs = readdirSync(E2E_DIR).filter((file) => file.endsWith(".ts"));

function source(file: string): string {
  return stripComments(readFileSync(path.join(E2E_DIR, file), "utf8"));
}

describe("screenshots into docs/testing (R10.1)", () => {
  it("are written by responsive-public.spec.ts only through screenshotPath()", () => {
    const text = source("responsive-public.spec.ts");
    expect(text).toContain('process.env.UPDATE_SCREENSHOTS === "1"');
    expect(text).toMatch(/if \(!UPDATE_SCREENSHOTS\) return test\.info\(\)\.outputPath\(name\);/);
    const calls = text.match(/page\.screenshot\(\{\s*path: [^,]+/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) expect(call).toMatch(/path: screenshotPath\(/);
  });

  it("never name the docs folder in a screenshot call of any spec", () => {
    const offenders = specs.filter((file) => {
      const calls = source(file).match(/\.screenshot\(\{[\s\S]*?\}\)/g) ?? [];
      return calls.some((call) => /SCREENSHOT_DIR|docs/.test(call));
    });
    expect(offenders).toEqual([]);
  });
});
