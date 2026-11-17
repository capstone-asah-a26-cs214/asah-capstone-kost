import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const webRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

// Lists files under web/<dir>, as forward-slash paths relative to web/.
// Returns an empty list when the directory does not exist yet.
export function listFiles(dir: string): string[] {
  const start = path.join(webRoot, dir);
  if (!existsSync(start)) return [];

  const found: string[] = [];
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === "node_modules" || entry.name === ".next") continue;
        walk(full);
      } else {
        found.push(path.relative(webRoot, full).split(path.sep).join("/"));
      }
    }
  };
  walk(start);
  return found.sort();
}

// Files Next.js treats as routes or metadata inside web/app, plus the two
// non-route files the design allows there: actions.ts and globals.css.
const ROUTE_FILES =
  /^(page|layout|loading|error|global-error|not-found|forbidden|unauthorized|template|default|route)\.(tsx|ts)$/;
const METADATA_FILES =
  /^(opengraph-image|twitter-image|icon|apple-icon)\.(tsx|ts|png|jpg|jpeg|gif|svg|ico)$|^(opengraph-image|twitter-image)\.alt\.txt$|^favicon\.ico$|^robots\.(ts|txt)$|^sitemap\.(ts|xml)$|^manifest\.(ts|json|webmanifest)$/;
const OTHER_ALLOWED = /^(actions\.ts|globals\.css|\.gitkeep)$/;

export function isAllowedAppFile(relativePath: string): boolean {
  const name = relativePath.split("/").pop() ?? "";
  return ROUTE_FILES.test(name) || METADATA_FILES.test(name) || OTHER_ALLOWED.test(name);
}

const SERVER_ONLY_IMPORT = /^\s*import\s+["']server-only["'];?\s*$/m;

export function hasServerOnlyMarker(source: string): boolean {
  return SERVER_ONLY_IMPORT.test(source);
}
