import { randomUUID } from "node:crypto";
import { createServer, type IncomingHttpHeaders, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/warmup/route";
import { CHAT_QUOTA_DAYS_COLLECTION } from "@/lib/server/chat-quota";
import { wibDate } from "@/lib/server/day";
import { createFaqEntry, setFaqVerification } from "@/lib/server/faq";
import { saveKostProfile } from "@/lib/server/kost-profile";
import { resetTokenCache, TEST_METADATA_URL_ENV } from "@/lib/server/ml-client";
import { createRoom, updateRoom } from "@/lib/server/rooms";
import { expectNotBeforeDeadline, timeResolved } from "../helpers/deadline-timing";
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";
import { findClosedPort, startSilentServer, type SilentServer } from "./unreachable-auth";

// POST /api/chat/warmup, contract 0.11 (project-foundation 14.1 to 14.3 and
// 14.6, updated by spec chatbot-conversation R6) with a stand-in kost-ml and
// a stand-in metadata server on 127.0.0.1 and the Firestore emulator. Every
// room, FAQ entry, and profile here is made up.

// Every use of Firestore by the code under test is counted, and so is every
// document a read returns (the report of reads per widget open, R6.2).
const fakes = vi.hoisted(() => ({ dbCalls: 0, docsRead: 0 }));

function countReads<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  return new Proxy(value as object, {
    get(target, property) {
      const member = Reflect.get(target, property, target) as unknown;
      if (typeof member !== "function") return member;
      return (...args: unknown[]) => {
        const out = (member as (...a: unknown[]) => unknown).apply(target, args);
        if (property === "get" && out instanceof Promise) {
          return out.then((snapshot: { size?: unknown }) => {
            fakes.docsRead += typeof snapshot.size === "number" ? snapshot.size : 1;
            return snapshot;
          });
        }
        return out !== null && typeof out === "object" && !(out instanceof Promise) ? countReads(out) : out;
      };
    },
  }) as T;
}

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getDb: () => {
      fakes.dbCalls += 1;
      return countReads(actual.getDb());
    },
  };
});

type Seen = { method: string; url: string; headers: IncomingHttpHeaders; body: string };
type StandIn = {
  url: string;
  seen: Seen[];
  answer: (response: ServerResponse) => void;
  close: () => Promise<void>;
};

async function startStandIn(answer: (response: ServerResponse) => void): Promise<StandIn> {
  const standIn: StandIn = { url: "", seen: [], answer, close: async () => undefined };
  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      standIn.seen.push({
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      });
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

const SUGGESTIONS = ["Kamar yang tersedia", "Harga kamar non-AC", "Boleh bawa hewan?"];

function answerSuggestions(response: ServerResponse): void {
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ suggestions: SUGGESTIONS }));
}

let kostMl: StandIn;
let metadata: StandIn;
let silent: SilentServer;

beforeAll(async () => {
  kostMl = await startStandIn(answerSuggestions);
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
  fakes.docsRead = 0;
  kostMl.seen.length = 0;
  kostMl.answer = answerSuggestions;
  metadata.seen.length = 0;
  resetTokenCache();
  vi.stubEnv("ML_BASE_URL", kostMl.url);
  vi.stubEnv(TEST_METADATA_URL_ENV, `${metadata.url}/identity`);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const WARMUP_COOKIE = "chat_warmup=1; Max-Age=30; Path=/api/chat/warmup; HttpOnly; Secure; SameSite=Lax";

function warmup(cookie?: string): Promise<Response> {
  const headers: Record<string, string> = {};
  if (cookie) headers.cookie = cookie;
  return POST(new Request("http://localhost/api/chat/warmup", { method: "POST", headers }));
}

async function answerOf(response: Response) {
  return {
    status: response.status,
    cacheControl: response.headers.get("cache-control"),
    setCookie: response.headers.get("set-cookie"),
    body: await response.json(),
  };
}

// Nothing was written to Firestore or Cloud Storage, and the chat count is
// unchanged: no quota is taken (R6.7).
async function expectNothingWritten(): Promise<void> {
  expect(await emulatorContents()).toEqual(before);
}

function resetCounts(): void {
  fakes.dbCalls = 0;
  fakes.docsRead = 0;
}

async function makeRoom(code: string, options: { draft?: boolean; simulated?: boolean } = {}): Promise<void> {
  await createRoom({
    code,
    requestId: randomUUID(),
    name: `Kamar ${code}`,
    roomType: "Standar",
    monthlyPrice: 700_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: "manager",
    dataSource: options.simulated ? "simulated" : "manager",
  });
  if (!options.draft) await updateRoom(code, { verificationStatus: "verified" });
}

describe("a working kost-ml gives the first pills (R6.2)", () => {
  it("reads rooms, FAQ, and profile without a cache, posts them to /chat/suggestions, and sets the cookie", async () => {
    await makeRoom("W-01");
    await makeRoom("W-02", { draft: true });
    await makeRoom("W-03", { simulated: true });
    const { id } = await createFaqEntry({
      topic: "hewan",
      question: "Boleh bawa kucing?",
      answer: "Boleh, kecuali anjing.",
      sourceNote: "Data uji",
    });
    await setFaqVerification({ id, status: "verified" });
    await createFaqEntry({ topic: "tamu", question: "Boleh ada tamu?", answer: "Draf.", sourceNote: "Data uji" });
    await saveKostProfile({
      gender: "putra",
      electricityIncluded: "termasuk",
      sharedFacilities: ["motorcycle_parking"],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.5,
    });
    before = await emulatorContents();
    resetCounts();

    const answer = await answerOf(await warmup());
    expect(answer).toEqual({
      status: 200,
      cacheControl: "no-store",
      setCookie: WARMUP_COOKIE,
      body: { data: { suggestions: SUGGESTIONS } },
    });
    expect(kostMl.seen.map((entry) => `${entry.method} ${entry.url}`)).toEqual(["POST /chat/suggestions"]);
    const sent = JSON.parse(kostMl.seen[0].body) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["faq", "profile", "rooms"]);
    expect((sent.rooms as Array<{ code: string }>).map((room) => room.code)).toEqual(["W-01"]);
    expect(sent.faq).toEqual([{ topic: "hewan", question: "Boleh bawa kucing?", answer: "Boleh, kecuali anjing." }]);
    // The same profile allow list as POST /api/chat: never electricity or updatedAt.
    expect(Object.keys(sent.profile as object).sort()).toEqual([
      "distance_km",
      "gender",
      "nearest_campus",
      "shared_facilities",
    ]);
    expect(kostMl.seen[0].headers.authorization).toBeUndefined();
    expect(metadata.seen).toHaveLength(0);
    // Reads per widget open (R6.2): every room document (3), every FAQ
    // document (2), and the profile (1), with no cache.
    expect(fakes.docsRead).toBe(3 + 2 + 1);
    await expectNothingWritten();

    // No cache: a second warm-up without the cookie reads everything again.
    resetCounts();
    await warmup();
    expect(fakes.docsRead).toBe(6);
  });

  it("with the chat_warmup cookie: [] without reading Firestore or calling kost-ml (R6.3)", async () => {
    const answer = await answerOf(await warmup("visitor=x; chat_warmup=1"));
    expect(answer).toEqual({
      status: 200,
      cacheControl: "no-store",
      setCookie: null,
      body: { data: { suggestions: [] } },
    });
    expect(fakes.dbCalls).toBe(0);
    expect(kostMl.seen).toHaveLength(0);
    await expectNothingWritten();
  });

  it("asks the metadata stand-in for a token when ML_BASE_URL uses https", async () => {
    const httpsBase = "https://kost-ml-abc123-et.a.run.app";
    vi.stubEnv("ML_BASE_URL", httpsBase);
    const realFetch = globalThis.fetch;
    const calls: { url: string; authorization: string | null }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (new URL(url).origin !== httpsBase) return realFetch(input, init);
      calls.push({ url, authorization: new Headers(init?.headers).get("authorization") });
      return Response.json({ suggestions: ["Kamar yang tersedia"] });
    });
    expect((await answerOf(await warmup())).body).toEqual({ data: { suggestions: ["Kamar yang tersedia"] } });
    expect(metadata.seen).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`${httpsBase}/chat/suggestions`);
    expect(calls[0].authorization).toMatch(/^Bearer /);
    await expectNothingWritten();
  });
});

describe("trouble still gives 200 with no pills (R6.5)", () => {
  it("kost-ml out of reach", async () => {
    vi.stubEnv("ML_BASE_URL", `http://127.0.0.1:${await findClosedPort()}`);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const answer = await answerOf(await warmup());
    expect(answer.status).toBe(200);
    expect(answer.body).toEqual({ data: { suggestions: [] } });
    expect(answer.setCookie).toBe(WARMUP_COOKIE);
    expect(metadata.seen).toHaveLength(0);
    await expectNothingWritten();
  });

  it.each([
    ["404 of a kost-ml before contract 0.11", 404],
    ["500", 500],
  ])("kost-ml answering %s", async (_name, status) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    kostMl.answer = (response) => {
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ detail: "Not Found" }));
    };
    expect((await answerOf(await warmup())).body).toEqual({ data: { suggestions: [] } });
    expect(kostMl.seen).toHaveLength(1);
    await expectNothingWritten();
  });

  it("too slow: the answer comes at ML_TIMEOUT_SECONDS, not later", async () => {
    vi.stubEnv("ML_BASE_URL", `http://127.0.0.1:${silent.port}`);
    vi.stubEnv("ML_TIMEOUT_SECONDS", "1");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { value: response, ms } = await timeResolved(() => warmup());
    expect((await answerOf(response)).body).toEqual({ data: { suggestions: [] } });
    expectNotBeforeDeadline(ms, 1_000);
    expect(ms).toBeLessThan(1_000 + 2_000);
    await expectNothingWritten();
  });

  it("ML_BASE_URL empty: no Firestore read and no connection at all", async () => {
    vi.stubEnv("ML_BASE_URL", "");
    expect((await answerOf(await warmup())).body).toEqual({ data: { suggestions: [] } });
    expect(fakes.dbCalls).toBe(0);
    expect(kostMl.seen).toHaveLength(0);
    expect(metadata.seen).toHaveLength(0);
    await expectNothingWritten();
  });

  it("a configuration that cannot be read: logged as unexpected, without the value", async () => {
    vi.stubEnv("ML_BASE_URL", "bukan-url-penanda");
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await answerOf(await warmup())).body).toEqual({ data: { suggestions: [] } });
    expect(kostMl.seen).toHaveLength(0);
    expect(fakes.dbCalls).toBe(0);
    const lines = errors.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
    expect(lines).toBe("Chat warm-up failed (unexpected).");
    await expectNothingWritten();
  });
});
