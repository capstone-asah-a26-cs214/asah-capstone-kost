import { expect } from "vitest";
import { TEST_DEADLINE_SCALE_ENV } from "@/lib/server/deadline";
import { expectNotBeforeDeadline } from "./deadline-timing";

// Short deadlines for tests of a service that cannot be reached (21.9, T32).
// lib/server/deadline.ts multiplies every production deadline by the scale in
// KOST_TEST_DEADLINE_SCALE while NODE_ENV is "test" and an emulator host
// variable is set. With 0.02: Firestore read 200 ms and write 300 ms, Cloud
// Storage 200 and 600 ms, Authentication 200 ms.
//
// The expectations here use this constant, not the variable, so a scale that
// is not applied, or one that never runs out, makes the timed tests fail.
export const SHORT_DEADLINE_SCALE = 0.02;

// Time a short deadline may take beyond its end: the call itself, the
// handling of its failure, and a busy machine. Kept well under every
// production deadline, so a call that waits for the production deadline
// fails the upper bound.
export const SHORT_DEADLINE_SLACK_MS = 3_000;

export function shortDeadline(productionMs: number): number {
  return Math.ceil(productionMs * SHORT_DEADLINE_SCALE);
}

// The variable for a child process, such as a script run with tsx.
export function shortDeadlineEnv(): Record<string, string> {
  return { [TEST_DEADLINE_SCALE_ENV]: String(SHORT_DEADLINE_SCALE) };
}

// Runs one call with the short deadlines and puts the variable back after
// it, so other calls in the same file, to emulators that do answer, keep the
// production deadlines. Test files run one at a time, and so do the tests in
// a file.
export async function withShortDeadlines<T>(call: () => Promise<T>): Promise<T> {
  const saved = process.env[TEST_DEADLINE_SCALE_ENV];
  process.env[TEST_DEADLINE_SCALE_ENV] = String(SHORT_DEADLINE_SCALE);
  try {
    return await call();
  } finally {
    if (saved === undefined) delete process.env[TEST_DEADLINE_SCALE_ENV];
    else process.env[TEST_DEADLINE_SCALE_ENV] = saved;
  }
}

// The call ended at its short deadline: not before it, and long before the
// production deadline.
export function expectShortDeadline(ms: number, productionMs: number): void {
  const short = shortDeadline(productionMs);
  expect(short + SHORT_DEADLINE_SLACK_MS).toBeLessThan(productionMs);
  expectNotBeforeDeadline(ms, short);
  expect(ms).toBeLessThan(short + SHORT_DEADLINE_SLACK_MS);
}
