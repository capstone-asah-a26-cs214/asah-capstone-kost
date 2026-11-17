import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach } from "vitest";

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

// Values for lib/server/config.ts in emulator tests. None of them is a real
// project, key, or bucket.
export const TEST_ENV = {
  PUBLIC_BASE_URL: "http://localhost:3000",
  GOOGLE_CLOUD_PROJECT: EMULATOR_PROJECT_ID,
  FIREBASE_WEB_API_KEY: "demo-api-key",
  FIREBASE_AUTH_DOMAIN: `${EMULATOR_PROJECT_ID}.firebaseapp.com`,
  STORAGE_BUCKET: `${EMULATOR_PROJECT_ID}-photos`,
  KOST_ADDRESS: "Alamat uji emulator",
} as const;

async function emulatorDelete(hostVariable: string, pathname: string): Promise<void> {
  const host = process.env[hostVariable];
  if (!host) throw new Error(`${hostVariable} is not set.`);
  const response = await fetch(`http://${host}${pathname}`, { method: "DELETE" });
  if (!response.ok) {
    throw new Error(`Clearing ${hostVariable} failed with HTTP ${response.status}.`);
  }
}

// Deletes every document in the emulator's default database.
export function clearFirestore(): Promise<void> {
  return emulatorDelete(
    "FIRESTORE_EMULATOR_HOST",
    `/emulator/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents`,
  );
}

// Deletes every account in the Authentication emulator.
export function clearAuth(): Promise<void> {
  return emulatorDelete(
    "FIREBASE_AUTH_EMULATOR_HOST",
    `/emulator/v1/projects/${EMULATOR_PROJECT_ID}/accounts`,
  );
}

// Starts every test in the calling file with empty Firestore and Auth
// emulators. Emulator test files run one at a time (fileParallelism: false),
// so this never clears data another file is using.
export function clearEmulatorBeforeEach(): void {
  beforeEach(async () => {
    await Promise.all([clearFirestore(), clearAuth()]);
  });
}
