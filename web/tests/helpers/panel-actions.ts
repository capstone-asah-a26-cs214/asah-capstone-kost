import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { listFiles, webRoot } from "./repo-files";

// Finds the panel's Server Actions by reading the files, so that an action
// added later is tested without changing a test (9.12).

export const PANEL_DIR = "app/pengelola/(panel)";
export const SIGN_IN_ACTIONS_FILE = "app/pengelola/masuk/actions.ts";

// Every actions.ts under app/pengelola/(panel)/, at any depth.
export function panelActionFiles(): string[] {
  return listFiles(PANEL_DIR).filter((file) => file.split("/").pop() === "actions.ts");
}

// The two places a 'use server' directive may be (9.2, design T2).
export function isAllowedUseServerFile(file: string): boolean {
  return file === SIGN_IN_ACTIONS_FILE || (file.startsWith(`${PANEL_DIR}/`) && file.endsWith("/actions.ts"));
}

// Code of web/ that can end up in the application: everything except tests,
// end-to-end tests, dependencies, and build output. Scripts are included; a
// 'use server' there would be just as wrong.
const SKIPPED_DIRS = new Set(["tests", "e2e", "node_modules", ".next", "test-results", "coverage", "public"]);
const CODE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/;

export function webCodeFiles(): string[] {
  const top = listFiles(".")
    .map((file) => file.replace(/^\.\//, ""))
    .filter((file) => !SKIPPED_DIRS.has(file.split("/")[0]));
  return top.filter((file) => CODE_FILE.test(file));
}

// The directive in either quote style, anywhere in the file: at the top, or
// inline in a function body. A comment that quotes it counts too, on purpose.
const USE_SERVER = /(["'])use server\1/;

export function hasUseServer(file: string): boolean {
  return USE_SERVER.test(readFileSync(path.join(webRoot, file), "utf8"));
}

export type PanelExport = { file: string; name: string; value: unknown };

// Every export of every panel actions.ts, loaded the way the application
// loads it, through the module's own path.
export async function panelExports(): Promise<PanelExport[]> {
  const found: PanelExport[] = [];
  for (const file of panelActionFiles()) {
    const loaded = (await import(pathToFileURL(path.join(webRoot, file)).href)) as Record<string, unknown>;
    for (const [name, value] of Object.entries(loaded)) found.push({ file, name, value });
  }
  return found;
}
