import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Must match .firebaserc and the --project flag of `npm run test:emulator`.
// The "demo-" prefix makes the emulators refuse to reach real Google services.
export const EMULATOR_PROJECT_ID = "demo-kost-umik-susi";

export const EMULATOR_HOST_VARIABLES = [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
] as const;

export const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);

export function readRepoFile(name: string): string {
  return readFileSync(path.join(repoRoot, name), "utf8");
}

export function parseHost(value: string): { host: string; port: number } {
  const index = value.lastIndexOf(":");
  const host = value.slice(0, index);
  const port = Number(value.slice(index + 1));
  if (index <= 0 || !Number.isInteger(port)) {
    throw new Error(`Emulator host is not in host:port form: ${value}`);
  }
  return { host, port };
}
