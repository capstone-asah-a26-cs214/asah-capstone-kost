import { createServer, type IncomingHttpHeaders, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/warmup/route";
import { CHAT_QUOTA_DAYS_COLLECTION } from "@/lib/server/chat-quota";
import { wibDate } from "@/lib/server/day";
import { resetTokenCache, TEST_METADATA_URL_ENV, WARMUP_TIMEOUT_MS } from "@/lib/server/ml-client";
import { expectNotBeforeDeadline, timeResolved } from "../helpers/deadline-timing";
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";
import { findClosedPort, startSilentServer, type SilentServer } from "./unreachable-auth";

// Task 48: POST /api/chat/warmup (requirement 14.1 to 14.3, 14.6;
// [turunan] T52) with a stand-in kost-ml and a stand-in metadata server on
// 127.0.0.1, and the Firestore emulator to show that nothing is read or
// written.

// Every use of Firestore by the code under test is counted.
const fakes = vi.hoisted(() => ({ dbCalls: 0 }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getDb: () => {
      fakes.dbCalls += 1;
      return actual.getDb();
    },
  };
});

type Seen = { method: string; url: string; headers: IncomingHttpHeaders };
type StandIn = {
  url: string;
  seen: Seen[];
  answer: (response: ServerResponse) => void;
  close: () => Promise<void>;
};

async function startStandIn(answer: (response: ServerResponse) => void): Promise<StandIn> {
  const standIn: StandIn = { url: "", seen: [], answer, close: async () => undefined };
  const server: Server = createServer((request, response) => {
    request.resume();
    request.on("end", () => {
      standIn.seen.push({ method: request.method ?? "", url: request.url ?? "", headers: request.headers });
      standIn.answer(response);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  standIn.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  standIn.close = () =>
    new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
  return standIn;
}

// A made-up ID token: three base64url parts, with an exp an hour away.
function token(): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256" })}.${part({ exp: Math.floor(Date.now() / 1000) + 3600 })}.c2lnbmF0dXJl`;
}

let kostMl: StandIn;
let metadata: StandIn;
let silent: SilentServer;

beforeAll(async () => {
  kostMl = await startStandIn((response) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
  });
  metadata = await startStandIn((response) => {
    response.writeHead(200, { "Content-Type": "text/plain" });
    response.end(token());
  });
  silent = await startSilentServer();
});

afterAll(async () => {
  await kostMl.close();
  await metadata.close();
  await silent.close();
});

clearEmulatorBeforeEach();

let before: Awaited<ReturnType<typeof emulatorContents>>;

beforeEach(async () => {
  // Something to compare against: a chat count that must stay as it is.
  const { getDb } = await import("@/lib/server/firebase");
  await getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(wibDate()).set({ count: 7 });
  before = await emulatorContents();
  fakes.dbCalls = 0;
  kostMl.seen.length = 0;
  metadata.seen.length = 0;
  resetTokenCache();
  vi.stubEnv("ML_BASE_URL", kostMl.url);
  vi.stubEnv(TEST_METADATA_URL_ENV, `${metadata.url}/identity`);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// Every answer is the same 204 (14.2): status, headers, and an empty body.
const EXPECTED_ANSWER = { status: 204, headers: [["cache-control", "no-store"]], body: "" };

async function answerOf(response: Response) {
  return {
    status: response.status,
    headers: [...response.headers.entries()].sort(),
    body: await response.text(),
  };
}

// Neither Firestore nor Cloud Storage was touched (14.3).
async function expectNothingStored(): Promise<void> {
  expect(fakes.dbCalls).toBe(0);
  expect(await emulatorContents()).toEqual(before);
}

describe("a working kost-ml (14.1)", () => {
  it("is called with GET /health before the answer, which is 204 without a body", async () => {
    expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
    expect(kostMl.seen).toHaveLength(1);
    expect(kostMl.seen[0].method).toBe("GET");
    expect(kostMl.seen[0].url).toBe("/health");
    await expectNothingStored();
  });

  it("never asks for an ID token or sends one when ML_BASE_URL uses http (14.6)", async () => {
    await POST();
    await POST();
    expect(kostMl.seen).toHaveLength(2);
    for (const seen of kostMl.seen) expect(seen.headers.authorization).toBeUndefined();
    expect(metadata.seen).toHaveLength(0);
    await expectNothingStored();
  });

  it("asks the metadata stand-in for a token when ML_BASE_URL uses https, so the 0 above means something", async () => {
    const httpsBase = "https://kost-ml-abc123-et.a.run.app";
    vi.stubEnv("ML_BASE_URL", httpsBase);
    const realFetch = globalThis.fetch;
    const authorization: (string | null)[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url).origin !== httpsBase) return realFetch(input, init);
      authorization.push(new Headers(init?.headers).get("authorization"));
      return new Response(null, { status: 200 });
    });
    expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
    expect(metadata.seen).toHaveLength(1);
    expect(authorization).toHaveLength(1);
    expect(authorization[0]).toMatch(/^Bearer /);
    await expectNothingStored();
  });
});

describe("kost-ml in trouble still gives the same 204 (14.2)", () => {
  it("out of reach", async () => {
    vi.stubEnv("ML_BASE_URL", `http://127.0.0.1:${await findClosedPort()}`);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
    expect(metadata.seen).toHaveLength(0);
    await expectNothingStored();
  });

  it("answering 500", async () => {
    kostMl.answer = (response) => {
      response.writeHead(500);
      response.end();
    };
    try {
      expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
      expect(kostMl.seen).toHaveLength(1);
    } finally {
      kostMl.answer = (response) => {
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
      };
    }
    await expectNothingStored();
  });

  it("too slow: the answer comes at WARMUP_TIMEOUT_MS, not later", async () => {
    vi.stubEnv("ML_BASE_URL", `http://127.0.0.1:${silent.port}`);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { value: response, ms } = await timeResolved(() => POST());
    expect(await answerOf(response)).toEqual(EXPECTED_ANSWER);
    expect(WARMUP_TIMEOUT_MS).toBe(3_000);
    expectNotBeforeDeadline(ms, WARMUP_TIMEOUT_MS);
    expect(ms).toBeLessThan(WARMUP_TIMEOUT_MS + 2_000);
    await expectNothingStored();
  });

  it("ML_BASE_URL empty: no connection at all", async () => {
    vi.stubEnv("ML_BASE_URL", "");
    expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
    expect(kostMl.seen).toHaveLength(0);
    expect(metadata.seen).toHaveLength(0);
    await expectNothingStored();
  });

  it("a configuration that cannot be read: logged as unexpected, without the value", async () => {
    vi.stubEnv("ML_BASE_URL", "bukan-url-penanda");
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await answerOf(await POST())).toEqual(EXPECTED_ANSWER);
    expect(kostMl.seen).toHaveLength(0);
    const lines = errors.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
    expect(lines).toBe("Chat warm-up failed (unexpected).");
    await expectNothingStored();
  });
});
