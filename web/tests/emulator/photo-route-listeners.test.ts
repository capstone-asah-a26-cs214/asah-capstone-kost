import { randomUUID } from "node:crypto";
import type { EventEmitter } from "node:events";
import http from "node:http";
import https from "node:https";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/foto/[...path]/route";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { photoObjectPath } from "@/lib/server/photo-files";
import { createRoom, updateRoom } from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 60: on Cloud Run every photo request was followed by
// "MaxListenersExceededWarning: ... 11 close listeners added to
// [PassThrough]" (and the same for error listeners). The emitter is the
// response body that node-fetch creates for one download. node-fetch,
// teeny-request and @google-cloud/storage each attach error and close
// listeners to that one stream, 11 in total for an object of tens of KB or
// more, and they go away with the stream. So the warning comes back on every
// request and is left visible here: it is library behaviour per request.
// What would hurt is listeners that stay behind on objects that live as long
// as the process. This test counts those before the first request and after
// many requests, and fails when any of them grew. The stored bytes are made
// up; they are not a real photo.

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

// Deterministic bytes, so a failure can be repeated exactly.
function madeUpBytes(length: number): Buffer {
  const bytes = Buffer.alloc(length);
  let state = 60;
  for (let i = 0; i < length; i += 1) {
    state = (state * 1103515245 + 12345) % 2147483648;
    bytes[i] = state & 0xff;
  }
  return bytes;
}

function get(path: string[]): Promise<Response> {
  const url = `http://localhost/foto/${path.map(encodeURIComponent).join("/")}`;
  return GET(new Request(url), { params: Promise.resolve({ path }) });
}

function listenerTotal(emitter: EventEmitter): number {
  return emitter.eventNames().reduce((sum, name) => sum + emitter.listenerCount(name), 0);
}

// teeny-request (used by @google-cloud/storage inside firebase-admin) keeps
// its keep-alive agents in this module-level pool for the life of the process.
const teenyPool = (
  createRequire(import.meta.url)("teeny-request/build/src/agents.js") as {
    pool: Map<string, http.Agent>;
  }
).pool;

function freeSockets(agent: http.Agent): EventEmitter[] {
  return Object.values(agent.freeSockets ?? {}).flatMap((list) => list ?? []);
}

type LongLivedListeners = {
  process: number;
  httpGlobalAgent: number;
  httpsGlobalAgent: number;
  teenyAgents: number;
  teenyAgentCount: number;
  mostOnOneFreeSocket: number;
};

function longLivedListeners(): LongLivedListeners {
  const agents = [http.globalAgent, https.globalAgent as unknown as http.Agent, ...teenyPool.values()];
  return {
    process: listenerTotal(process),
    httpGlobalAgent: listenerTotal(http.globalAgent),
    httpsGlobalAgent: listenerTotal(https.globalAgent),
    teenyAgents: [...teenyPool.values()].reduce((sum, agent) => sum + listenerTotal(agent), 0),
    teenyAgentCount: teenyPool.size,
    mostOnOneFreeSocket: Math.max(0, ...agents.flatMap(freeSockets).map(listenerTotal)),
  };
}

// Lets sockets go back to their agent's free list before counting.
const settle = () => new Promise((resolve) => setImmediate(resolve));

clearEmulatorBeforeEach();

describe("serving a photo leaves no listener behind (task 60)", () => {
  it("adds no listener to process, agents or free sockets over 20 photo requests", async () => {
    const code = "L-01";
    await createRoom({
      code,
      requestId: randomUUID(),
      roomType: "Standar",
      monthlyPrice: 700_000,
      facilities: [],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      statusSource: "manager",
      dataSource: "manager",
    });
    await updateRoom(code, { verificationStatus: "verified" });
    const photoId = randomUUID();
    await roomDoc(code).update({
      photos: [{ id: photoId, altText: null, width: 1280, height: 960, createdAt: Timestamp.now() }],
    });
    const bytes = madeUpBytes(512 * 1024);
    await saveObject(photoObjectPath(code, photoId, "large.webp"), bytes, "image/webp");
    await settle();

    const before = longLivedListeners();
    for (let request = 0; request < 20; request += 1) {
      const response = await get([code, photoId, "large.webp"]);
      expect(response.status).toBe(200);
      expect(Buffer.from(await response.arrayBuffer()).equals(bytes)).toBe(true);
    }
    await settle();
    const after = longLivedListeners();

    // Every count may stay the same or drop (a socket can close), never grow.
    // A failure lists each count that grew with its value before and after.
    const grown = Object.fromEntries(
      (Object.keys(before) as (keyof LongLivedListeners)[])
        .filter((key) => after[key] > before[key])
        .map((key) => [key, { before: before[key], after: after[key] }]),
    );
    expect(grown).toEqual({});
  });
});
