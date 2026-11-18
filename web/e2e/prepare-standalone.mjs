// Copies the files `next build` leaves outside .next/standalone, as the
// Dockerfile does: .next/static, and public when it exists. Without them the
// standalone server answers pages but not their JavaScript and CSS.

import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const standalone = path.join(webDir, ".next", "standalone");

if (!existsSync(path.join(standalone, "server.js"))) {
  throw new Error("No standalone build found. Run `npm run build` first.");
}

const copies = [
  [path.join(webDir, ".next", "static"), path.join(standalone, ".next", "static")],
  [path.join(webDir, "public"), path.join(standalone, "public")],
];

for (const [from, to] of copies) {
  if (!existsSync(from)) continue;
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log(`Copied ${path.relative(webDir, from)} to ${path.relative(webDir, to)}`);
}
