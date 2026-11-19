import { expect } from "vitest";

// Measuring how long a call took to fail at its deadline.
//
// The clock starts before the call is made. Everything the call does before
// its first await then counts, including starting its deadline timer and any
// synchronous work after that. The old pattern, timed(openObjectStream(...)),
// started the clock only after that work and so measured too little: once it
// read 9.9 s for a 10 s deadline (task 24). A script on 19 November 2026 showed
// the same with a 1,000 ms timer followed by 150 ms of synchronous work: the
// old pattern measured about 853 ms, this one at least 1,000 ms.

// The lower bound may be this much under the deadline, and the upper bounds
// get no tolerance at all. Node keeps timers in whole milliseconds while
// performance.now() has fractions, so rounding alone could make a timer look
// up to 1 ms early. Nothing else can make it early: a busy machine only makes
// timers late. In the same script none of 2,000 timers of 20 ms fired early.
export const EARLY_TIMER_TOLERANCE_MS = 5;

export async function timeCall<T>(call: () => Promise<T>): Promise<{ result: PromiseSettledResult<T>; ms: number }> {
  const started = performance.now();
  const [result] = await Promise.allSettled([call()]);
  return { result, ms: performance.now() - started };
}

// The same for a call that answers with a result instead of failing.
export async function timeResolved<T>(call: () => Promise<T>): Promise<{ value: T; ms: number }> {
  const started = performance.now();
  const value = await call();
  return { value, ms: performance.now() - started };
}

// The call must not have failed before its deadline.
export function expectNotBeforeDeadline(ms: number, deadlineMs: number): void {
  expect(ms).toBeGreaterThanOrEqual(deadlineMs - EARLY_TIMER_TOLERANCE_MS);
}
