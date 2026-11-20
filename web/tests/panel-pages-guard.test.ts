import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PANEL_DIR } from "./helpers/panel-actions";
import { listFiles, webRoot } from "./helpers/repo-files";

// Task 32 (8.5, 8.9): every panel page checks the session through AdminGate
// before its content renders. The pages are found by reading the directory,
// so a page added later by another spec is checked without changing this test.

const pages = () => listFiles(PANEL_DIR).filter((file) => file.split("/").pop() === "page.tsx");

const GATE_IMPORT = /^import\s*\{[^}]*\bAdminGate\b[^}]*\}\s*from\s*["']@\/components\/panel\/admin-gate["'];?$/m;

describe("every panel page uses AdminGate (8.5, 8.9)", () => {
  it("finds the panel pages", () => {
    expect(pages()).toContain(`${PANEL_DIR}/page.tsx`);
  });

  it.each(pages().map((file) => [file]))("%s imports AdminGate and renders it inside Suspense", (file) => {
    const source = readFileSync(path.join(webRoot, file), "utf8");
    expect(source, file).toMatch(GATE_IMPORT);
    expect(source, file).toMatch(/<AdminGate>/);
    expect(source, file).toMatch(/<Suspense\b/);
  });

  it("keeps the panel out of search engines through the panel layout", () => {
    const layout = readFileSync(path.join(webRoot, PANEL_DIR, "layout.tsx"), "utf8");
    expect(layout).toMatch(/robots:\s*\{\s*index:\s*false/);
  });
});
