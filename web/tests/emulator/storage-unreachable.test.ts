import { createServer, type Server, type Socket } from "node:net";
import { Storage } from "@google-cloud/storage";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { STORAGE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import {
  deleteObject,
  openObjectStream,
  saveObject,
  STORAGE_READ_TIMEOUT_MS,
  STORAGE_WRITE_TIMEOUT_MS,
} from "@/lib/server/storage";
import { EMULATOR_PROJECT_ID } from "./helpers";

// Requirement 5.9: when Cloud Storage cannot be reached or does not answer,
// the storage adapter fails with UPSTREAM_ERROR within its deadline.
//
// The adapter gets its Storage client from lib/server/firebase.ts. Here that
// module returns a real @google-cloud/storage client whose endpoint is a local
// server: either one that accepts connections and never answers, or a port
// with nothing listening. A custom endpoint is used without credentials, so
// what is tested is the deadline, not a missing login.

const target = vi.hoisted(() => ({ storage: undefined as unknown }));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getAdminStorage: () => target.storage };
});

let silent: Server;
const sockets: Socket[] = [];
let silentPort: number;
let closedPort: number;

function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(typeof address === "object" && address ? address.port : 0);
    });
  });
}

// A port that was free a moment ago and has nothing listening on it now.
async function findClosedPort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

// The client takes the base URL of its JSON API from STORAGE_EMULATOR_HOST
// when that variable is set, ahead of apiEndpoint (storage.js in
// @google-cloud/storage). The variable is removed only while the client is
// created, so the client talks to the given port for every call.
function clientFor(port: number): Storage {
  const saved = process.env.STORAGE_EMULATOR_HOST;
  delete process.env.STORAGE_EMULATOR_HOST;
  try {
    return new Storage({ apiEndpoint: `http://127.0.0.1:${port}`, projectId: EMULATOR_PROJECT_ID });
  } finally {
    if (saved !== undefined) process.env.STORAGE_EMULATOR_HOST = saved;
  }
}

beforeAll(async () => {
  // Accepts every connection, reads nothing, and never answers.
  silent = createServer((socket) => {
    sockets.push(socket);
  });
  silentPort = await listen(silent);
  closedPort = await findClosedPort();
});

afterAll(async () => {
  for (const socket of sockets) socket.destroy();
  await new Promise<void>((resolve) => silent.close(() => resolve()));
});

async function timed(promise: Promise<unknown>) {
  const started = Date.now();
  const [result] = await Promise.allSettled([promise]);
  return { result, seconds: (Date.now() - started) / 1000 };
}

function expectUnavailable(result: PromiseSettledResult<unknown>) {
  expect(result.status).toBe("rejected");
  expect((result as PromiseRejectedResult).reason).toMatchObject({
    code: "UPSTREAM_ERROR",
    message: STORAGE_UNAVAILABLE_MESSAGE,
  });
}

const objectPath = "rooms/U-01/p1/thumb.webp";

describe("Cloud Storage that accepts connections but never answers (5.9)", () => {
  it("fails openObjectStream with UPSTREAM_ERROR at the read deadline", async () => {
    target.storage = clientFor(silentPort);
    const { result, seconds } = await timed(openObjectStream(objectPath));
    console.info(`openObjectStream against a silent server failed after ${seconds.toFixed(1)} s`);
    expectUnavailable(result);
    expect(seconds).toBeGreaterThanOrEqual(STORAGE_READ_TIMEOUT_MS / 1000 - 0.1);
    expect(seconds).toBeLessThan(STORAGE_READ_TIMEOUT_MS / 1000 + 5);
  });

  it("fails saveObject with UPSTREAM_ERROR at the write deadline", { timeout: 45_000 }, async () => {
    target.storage = clientFor(silentPort);
    const { result, seconds } = await timed(saveObject(objectPath, Buffer.from("x"), "image/webp"));
    console.info(`saveObject against a silent server failed after ${seconds.toFixed(1)} s`);
    expectUnavailable(result);
    expect(seconds).toBeGreaterThanOrEqual(STORAGE_WRITE_TIMEOUT_MS / 1000 - 0.1);
    expect(seconds).toBeLessThan(STORAGE_WRITE_TIMEOUT_MS / 1000 + 5);
  });

  it("fails deleteObject with UPSTREAM_ERROR at the write deadline", { timeout: 45_000 }, async () => {
    target.storage = clientFor(silentPort);
    const { result, seconds } = await timed(deleteObject(objectPath));
    console.info(`deleteObject against a silent server failed after ${seconds.toFixed(1)} s`);
    expectUnavailable(result);
    expect(seconds).toBeGreaterThanOrEqual(STORAGE_WRITE_TIMEOUT_MS / 1000 - 0.1);
    expect(seconds).toBeLessThan(STORAGE_WRITE_TIMEOUT_MS / 1000 + 5);
  });
});

describe("Cloud Storage on a port with nothing listening (5.9)", () => {
  it("fails openObjectStream with UPSTREAM_ERROR, never with null", async () => {
    target.storage = clientFor(closedPort);
    const { result, seconds } = await timed(openObjectStream(objectPath));
    console.info(`openObjectStream against a closed port failed after ${seconds.toFixed(1)} s`);
    expectUnavailable(result);
    expect(seconds).toBeLessThan(STORAGE_READ_TIMEOUT_MS / 1000 + 5);
  });
});
