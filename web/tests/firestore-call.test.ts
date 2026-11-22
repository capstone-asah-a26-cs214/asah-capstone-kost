import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import {
  firestoreRead,
  firestoreWrite,
  FIRESTORE_READ_TIMEOUT_MS,
  FIRESTORE_WRITE_TIMEOUT_MS,
} from "@/lib/server/firestore-call";
import { webRoot } from "./helpers/repo-files";

// Requirement 6.21 and 6.18: deadlines for Firestore calls, without emulators.
// The emulator test rooms-unreachable.test.ts runs the same wrappers against a
// real Firestore client that cannot reach its server.

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

const never = () => new Promise<never>(() => {});

// Settles the promise into a plain record, so a pending promise can be told
// apart from a rejected one after advancing the timers.
function track<T>(promise: Promise<T>) {
  const state: { status: "pending" | "fulfilled" | "rejected"; value?: T; reason?: unknown } = {
    status: "pending",
  };
  promise.then(
    (value) => Object.assign(state, { status: "fulfilled", value }),
    (reason) => Object.assign(state, { status: "rejected", reason }),
  );
  return state;
}

describe("deadline values [turunan] T20", () => {
  it("are 10 seconds for reads and 15 seconds for writes", () => {
    expect(FIRESTORE_READ_TIMEOUT_MS).toBe(10_000);
    expect(FIRESTORE_WRITE_TIMEOUT_MS).toBe(15_000);
  });
});

describe.each([
  ["firestoreRead", firestoreRead, 10_000],
  ["firestoreWrite", firestoreWrite, 15_000],
] as const)("%s", (_name, wrap, timeoutMs) => {
  it(`is still waiting 1 ms before ${timeoutMs} ms`, async () => {
    const state = track(wrap(never));
    await vi.advanceTimersByTimeAsync(timeoutMs - 1);
    expect(state.status).toBe("pending");
  });

  it(`fails with SERVICE_UNAVAILABLE at ${timeoutMs} ms`, async () => {
    const state = track(wrap(never));
    await vi.advanceTimersByTimeAsync(timeoutMs);
    expect(state.status).toBe("rejected");
    expect(state.reason).toBeInstanceOf(AppError);
    expect(state.reason).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: FIRESTORE_UNAVAILABLE_MESSAGE,
    });
    expect((state.reason as AppError).details).toBeUndefined();
  });

  it("passes the result through and leaves no timer behind", async () => {
    await expect(wrap(async () => "ok")).resolves.toBe("ok");
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    [14, "UNAVAILABLE"],
    [4, "DEADLINE_EXCEEDED"],
    [8, "RESOURCE_EXHAUSTED"],
  ])("turns gRPC %i (%s) into SERVICE_UNAVAILABLE", async (code) => {
    const failure = Object.assign(new Error("grpc"), { code });
    await expect(wrap(() => Promise.reject(failure))).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: FIRESTORE_UNAVAILABLE_MESSAGE,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    [6, "ALREADY_EXISTS"],
    [5, "NOT_FOUND"],
    [9, "FAILED_PRECONDITION"],
    [13, "INTERNAL"],
    [2, "UNKNOWN"],
  ])("passes gRPC %i (%s) through unchanged", async (code) => {
    const failure = Object.assign(new Error("grpc"), { code });
    await expect(wrap(() => Promise.reject(failure))).rejects.toBe(failure);
  });

  it("passes other errors through unchanged, such as ALREADY_EXISTS", async () => {
    const alreadyExists = Object.assign(new Error("exists"), { code: 6 });
    await expect(wrap(() => Promise.reject(alreadyExists))).rejects.toBe(alreadyExists);
    const thrown = new TypeError("bad");
    await expect(
      wrap(() => {
        throw thrown;
      }),
    ).rejects.toBe(thrown);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("does not report a late result after the deadline", async () => {
    let finish: (value: string) => void = () => {};
    const state = track(wrap(() => new Promise<string>((resolve) => (finish = resolve))));
    await vi.advanceTimersByTimeAsync(timeoutMs);
    finish("late");
    await vi.advanceTimersByTimeAsync(0);
    expect(state.status).toBe("rejected");
  });
});

// [turunan] T54: a transaction that lost against others is ABORTED after the
// client's last retry (seen in the emulator, task 46 notes). For a write it
// becomes SERVICE_UNAVAILABLE. A plain read takes no part in a transaction,
// and ABORTED is mapped only for writes, as the owner decided.
describe("gRPC 10 (ABORTED)", () => {
  const aborted = () => Object.assign(new Error("10 ABORTED: Transaction lock timeout."), { code: 10 });

  it("is SERVICE_UNAVAILABLE for a write or transaction", async () => {
    await expect(firestoreWrite(() => Promise.reject(aborted()))).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: FIRESTORE_UNAVAILABLE_MESSAGE,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("passes through unchanged for a read", async () => {
    const failure = aborted();
    await expect(firestoreRead(() => Promise.reject(failure))).rejects.toBe(failure);
  });
});

describe("rooms.ts calls Firestore only through the deadline wrappers (6.21)", () => {
  const source = readFileSync(path.join(webRoot, "lib", "server", "rooms.ts"), "utf8");

  it("wraps each Firestore operation", () => {
    const operations = [
      ...source.matchAll(/\.(create|get|set|update|delete|runTransaction|getAll)\(/g),
    ];
    expect(operations.length).toBeGreaterThan(0);
    for (const match of operations) {
      // Calls on the transaction object run inside runTransaction(), which is
      // itself one of the checked operations. They only have to sit inside
      // that callback: after a runTransaction( and before the function that
      // holds it ends.
      if (source.slice(match.index - "transaction".length, match.index) === "transaction") {
        const start = source.lastIndexOf(".runTransaction(", match.index);
        expect(start, `${match[0]} at offset ${match.index} outside runTransaction`).toBeGreaterThan(-1);
        expect(source.slice(start, match.index), `${match[0]} at offset ${match.index}`).not.toMatch(
          /\n\}\n/,
        );
        continue;
      }
      // Any other call has to sit inside a firestoreRead(() => ...) or
      // firestoreWrite(() => ...) that starts shortly before it.
      const before = source.slice(Math.max(0, match.index - 80), match.index);
      expect(before, `${match[0]} at offset ${match.index}`).toMatch(
        /firestore(Read|Write)\(\s*(async\s*)?\(\)\s*=>[\s\S]*$/,
      );
    }
  });

  it("never uses set(), which would overwrite an existing room", () => {
    expect(source).not.toMatch(/\.set\(/);
  });
});
