import "server-only";

import { AppError } from "./errors";

// Tests of a service that cannot be reached would otherwise wait for the
// production deadlines (10 to 30 seconds each). They may shorten every
// deadline by one scale (21.9, T32). The production values in
// firestore-call.ts, storage.ts, and auth-call.ts never change.
//
// The scale only counts when NODE_ENV is "test" and an emulator host
// variable is set. `next start` and the image run with NODE_ENV=production
// (web/Dockerfile), and kost-web refuses to start on Cloud Run with an
// emulator variable (requirement 3), so neither can ever use it.
export const TEST_DEADLINE_SCALE_ENV = "KOST_TEST_DEADLINE_SCALE";

const EMULATOR_HOST_VARIABLES = [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
] as const;

type Env = Readonly<Record<string, string | undefined>>;

// The guard for every test-only override: NODE_ENV is "test" and an emulator
// host variable is set. Shared with the metadata address of ml-client.ts
// ([turunan] T50).
export function testOverridesAllowed(env: Env = process.env): boolean {
  return env.NODE_ENV === "test" && EMULATOR_HOST_VARIABLES.some((name) => env[name]);
}

export function effectiveTimeoutMs(productionMs: number, env: Env = process.env): number {
  const raw = env[TEST_DEADLINE_SCALE_ENV];
  if (raw === undefined || raw === "") return productionMs;
  if (!testOverridesAllowed(env)) return productionMs;
  const scale = Number(raw);
  // A typo in a test must show, not fall back to the long deadline quietly.
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new Error(`${TEST_DEADLINE_SCALE_ENV} must be a positive number.`);
  }
  return Math.ceil(productionMs * scale);
}

// Runs one call to an outside service with a deadline of its own. Used by
// firestore-call.ts (6.21) and storage.ts (5.9), whose client libraries retry
// some failures for minutes on their own.
//
// Stopping the wait does not stop the call: the library may still finish it
// in the background. Writes that can be cut off this way must be safe to
// repeat.
//
// - `timeoutMs` is the production deadline; see effectiveTimeoutMs.
// - `onTimeout` builds the error thrown when the deadline passes.
// - `mapError` turns a library error into an AppError, or returns null to
//   let the error through unchanged for the caller to handle.
// - An AppError thrown by the operation itself always passes through.
export async function withDeadline<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
  onTimeout: () => AppError,
  mapError: (error: unknown) => AppError | null,
): Promise<T> {
  const effectiveMs = effectiveTimeoutMs(timeoutMs);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), effectiveMs);
  });
  try {
    return await Promise.race([operation(), deadline]);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw mapError(error) ?? error;
  } finally {
    clearTimeout(timer);
  }
}
