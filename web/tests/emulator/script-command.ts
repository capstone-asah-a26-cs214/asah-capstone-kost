import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { repoRoot } from "./helpers";

// How the tests of the admin scripts start them: with the arguments of the
// npm script itself, so a test fails when package.json changes. Only the
// env file is replaced, by one the test chose, so the web/.env.local of
// this machine never reaches a test ([turunan] T67).

export const webDir = path.join(repoRoot, "web");

// The flag of every admin script in package.json. npm runs a script in the
// folder of its package.json, also with `npm --prefix web` from the repo
// root, so the relative path is web/.env.local.
export const ENV_FILE_FLAG = "--env-file-if-exists=.env.local";

// What Node prints to stderr when the env file is missing (Node.js 24.11.1).
export const ENV_FILE_NOTICE = "not found. Continuing without it.";

export function npmScript(name: string): string {
  const pkg = JSON.parse(readFileSync(path.join(webDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
  return pkg.scripts[name];
}

// The arguments after "node" of `npm run <name>`, with web/.env.local
// replaced by envFile. Arguments of the test come after them.
export function scriptArgs(name: string, envFile: string): string[] {
  const [program, ...args] = npmScript(name).split(/\s+/);
  if (program !== "node") throw new Error(`npm run ${name} does not start with node.`);
  return args.map((arg) => (arg === ENV_FILE_FLAG ? `--env-file-if-exists=${envFile}` : arg));
}

function newFolder(): string {
  return mkdtempSync(path.join(tmpdir(), "kost-web-env-file-"));
}

// An env file with these values, one NAME=value per line as in .env.example.
export function envFileWith(values: Record<string, string>): string {
  const file = path.join(newFolder(), ".env.local");
  writeFileSync(file, Object.entries(values).map(([name, value]) => `${name}=${value}\n`).join(""));
  return file;
}

// The default of the tests: an empty file, so nothing is read from it and
// Node prints no notice.
export function emptyEnvFile(): string {
  return envFileWith({});
}

export function missingEnvFile(): string {
  return path.join(newFolder(), ".env.local");
}

export function countNotices(stderr: string): number {
  return stderr.split(ENV_FILE_NOTICE).length - 1;
}

// The variables a script reads, which a test removes from the environment
// of the child process to show that they came from the file.
export const SCRIPT_VARIABLES = [
  "PUBLIC_BASE_URL",
  "GOOGLE_CLOUD_PROJECT",
  "FIREBASE_WEB_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "STORAGE_BUCKET",
  "KOST_ADDRESS",
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
  "GOOGLE_APPLICATION_CREDENTIALS",
] as const;
