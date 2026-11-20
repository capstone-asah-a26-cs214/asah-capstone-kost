import { afterEach, describe, expect, it, vi } from "vitest";
import { effectiveTimeoutMs, TEST_DEADLINE_SCALE_ENV, withDeadline } from "@/lib/server/deadline";
import { AppError } from "@/lib/server/errors";

// The test-only deadline scale (21.9, T32). Production deadlines are used
// unless NODE_ENV is "test", an emulator host variable is set, and the scale
// is given. The production values themselves are checked in
// firestore-call.test.ts, storage-deadline.test.ts, and auth.test.ts.

const emulator = { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" };
const scaled = { NODE_ENV: "test", ...emulator, [TEST_DEADLINE_SCALE_ENV]: "0.02" };

describe("effectiveTimeoutMs", () => {
  it("is the production deadline without the scale", () => {
    expect(effectiveTimeoutMs(15_000, { NODE_ENV: "test", ...emulator })).toBe(15_000);
    expect(effectiveTimeoutMs(15_000, { NODE_ENV: "test", ...emulator, [TEST_DEADLINE_SCALE_ENV]: "" })).toBe(15_000);
  });

  it.each(["production", "development", undefined])("ignores the scale when NODE_ENV is %s", (nodeEnv) => {
    expect(effectiveTimeoutMs(15_000, { ...scaled, NODE_ENV: nodeEnv })).toBe(15_000);
  });

  it("ignores the scale without an emulator host variable", () => {
    expect(effectiveTimeoutMs(15_000, { NODE_ENV: "test", [TEST_DEADLINE_SCALE_ENV]: "0.02" })).toBe(15_000);
  });

  it.each(["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST", "FIREBASE_STORAGE_EMULATOR_HOST"])(
    "applies the scale in a test with %s set",
    (name) => {
      const env = { NODE_ENV: "test", [name]: "127.0.0.1:9", [TEST_DEADLINE_SCALE_ENV]: "0.02" };
      expect(effectiveTimeoutMs(10_000, env)).toBe(200);
      expect(effectiveTimeoutMs(15_000, env)).toBe(300);
      expect(effectiveTimeoutMs(30_000, env)).toBe(600);
    },
  );

  it("rounds up to whole milliseconds", () => {
    expect(effectiveTimeoutMs(10_001, scaled)).toBe(201);
  });

  it.each(["abc", "0", "-1", "Infinity", "NaN"])("throws for the scale %s instead of falling back quietly", (raw) => {
    expect(() => effectiveTimeoutMs(10_000, { ...scaled, [TEST_DEADLINE_SCALE_ENV]: raw })).toThrow(
      `${TEST_DEADLINE_SCALE_ENV} must be a positive number.`,
    );
  });
});

describe("withDeadline with the scale", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const unavailable = () => new AppError("SERVICE_UNAVAILABLE", "coba lagi");
  const never = () => new Promise<never>(() => {});

  it("waits for the scaled deadline, read on each call", async () => {
    vi.useFakeTimers();
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    vi.stubEnv(TEST_DEADLINE_SCALE_ENV, "0.02");
    const call = withDeadline(never, 15_000, unavailable, () => null);
    const outcome = call.then(
      () => "resolved",
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(299);
    await expect(Promise.race([outcome, Promise.resolve("waiting")])).resolves.toBe("waiting");
    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("keeps the production deadline once the scale is gone", async () => {
    vi.useFakeTimers();
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    const call = withDeadline(never, 15_000, unavailable, () => null);
    const outcome = call.then(
      () => "resolved",
      (error: unknown) => error,
    );
    await vi.advanceTimersByTimeAsync(14_999);
    await expect(Promise.race([outcome, Promise.resolve("waiting")])).resolves.toBe("waiting");
    await vi.advanceTimersByTimeAsync(1);
    await expect(outcome).resolves.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});
