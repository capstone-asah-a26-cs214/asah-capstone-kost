import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, STORAGE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";

// Requirement 5.9: deadlines for Cloud Storage calls, without emulators. The
// bucket is a stand-in whose calls the test settles by hand. The emulator test
// storage-unreachable.test.ts runs the real client against a server that
// never answers.

const fake = vi.hoisted(() => ({
  getMetadata: (() => Promise.resolve([{}])) as () => Promise<unknown>,
  save: (() => Promise.resolve()) as () => Promise<unknown>,
  delete: (() => Promise.resolve()) as () => Promise<unknown>,
}));

vi.mock("@/lib/server/firebase", () => ({
  getAdminStorage: () => ({
    bucket: () => ({
      file: () => ({
        getMetadata: () => fake.getMetadata(),
        save: () => fake.save(),
        delete: () => fake.delete(),
        createReadStream: () => "stream",
      }),
    }),
  }),
}));

const { deleteObject, openObjectStream, saveObject, STORAGE_READ_TIMEOUT_MS, STORAGE_WRITE_TIMEOUT_MS } =
  await import("@/lib/server/storage");

const env = {
  PUBLIC_BASE_URL: "https://kost.example.test",
  GOOGLE_CLOUD_PROJECT: "demo-kost-storage",
  FIREBASE_WEB_API_KEY: "fake-web-key",
  FIREBASE_AUTH_DOMAIN: "demo-kost-storage.example.test",
  STORAGE_BUCKET: "demo-kost-storage-photos",
  KOST_ADDRESS: "Jalan Contoh Nomor 1",
};

const never = () => new Promise<never>(() => {});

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

beforeEach(() => {
  vi.useFakeTimers();
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.stubEnv("K_SERVICE", undefined);
  fake.getMetadata = () => Promise.resolve([{ contentType: "image/webp", size: "5" }]);
  fake.save = () => Promise.resolve();
  fake.delete = () => Promise.resolve();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

function expectUnavailable(reason: unknown) {
  expect(reason).toBeInstanceOf(AppError);
  expect(reason).toMatchObject({ code: "UPSTREAM_ERROR", message: STORAGE_UNAVAILABLE_MESSAGE });
}

describe("deadline values [turunan] T21", () => {
  it("are 10 seconds for reads and 30 seconds for writes", () => {
    expect(STORAGE_READ_TIMEOUT_MS).toBe(10_000);
    expect(STORAGE_WRITE_TIMEOUT_MS).toBe(30_000);
  });
});

describe("opening an object (read deadline)", () => {
  it("fails with UPSTREAM_ERROR when the deadline passes, not before", async () => {
    fake.getMetadata = never;
    const state = track(openObjectStream("rooms/A/p/thumb.webp"));
    await vi.advanceTimersByTimeAsync(STORAGE_READ_TIMEOUT_MS - 1);
    expect(state.status).toBe("pending");
    await vi.advanceTimersByTimeAsync(1);
    expect(state.status).toBe("rejected");
    expectUnavailable(state.reason);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives null for a missing object and clears its timer", async () => {
    fake.getMetadata = () => Promise.reject(Object.assign(new Error("No such object"), { code: 404 }));
    await expect(openObjectStream("rooms/A/p/thumb.webp")).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("turns any other failure into UPSTREAM_ERROR", async () => {
    fake.getMetadata = () => Promise.reject(Object.assign(new Error("forbidden"), { code: 403 }));
    const state = track(openObjectStream("rooms/A/p/thumb.webp"));
    await vi.advanceTimersByTimeAsync(0);
    expectUnavailable(state.reason);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("returns the stream, type, and size when the object exists", async () => {
    await expect(openObjectStream("rooms/A/p/thumb.webp")).resolves.toEqual({
      stream: "stream",
      contentType: "image/webp",
      size: 5,
    });
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("saving and deleting (write deadline)", () => {
  for (const [name, run, set] of [
    ["saveObject", () => saveObject("rooms/A/p/og.jpg", Buffer.from("x"), "image/jpeg"), (f: () => Promise<unknown>) => (fake.save = f)],
    ["deleteObject", () => deleteObject("rooms/A/p/og.jpg"), (f: () => Promise<unknown>) => (fake.delete = f)],
  ] as const) {
    it(`${name} fails with UPSTREAM_ERROR when the deadline passes, not before`, async () => {
      set(never);
      const state = track(run());
      await vi.advanceTimersByTimeAsync(STORAGE_WRITE_TIMEOUT_MS - 1);
      expect(state.status).toBe("pending");
      await vi.advanceTimersByTimeAsync(1);
      expect(state.status).toBe("rejected");
      expectUnavailable(state.reason);
      expect(vi.getTimerCount()).toBe(0);
    });

    it(`${name} turns a failure into UPSTREAM_ERROR`, async () => {
      set(() => Promise.reject(new Error("ECONNRESET")));
      const state = track(run());
      await vi.advanceTimersByTimeAsync(0);
      expectUnavailable(state.reason);
      expect(vi.getTimerCount()).toBe(0);
    });

    it(`${name} succeeds and clears its timer`, async () => {
      await expect(run()).resolves.toBeUndefined();
      expect(vi.getTimerCount()).toBe(0);
    });
  }
});
