import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ML_TIMEOUT_SECONDS } from "@/lib/server/config";
import {
  askKostMl,
  askKostMlWithMeta,
  cleanSuggestions,
  FALLBACK_REPLY_TEXT,
  fallbackReply,
  fetchKostMlSuggestions,
  mapLegacyReplyType,
  METADATA_IDENTITY_URL,
  METADATA_TIMEOUT_MS,
  metadataIdentityUrl,
  predictKostMlPrice,
  resetTokenCache,
  TEST_METADATA_URL_ENV,
  TOKEN_REFRESH_MARGIN_MS,
  toMlProfile,
  toMlRoom,
  type MlChatInput,
  type MlSettings,
} from "@/lib/server/ml-client";
import type { PublicRoom } from "@/lib/server/rooms";
import { isAirConditioningText, toPublicFacilities } from "@/lib/schemas/facilities";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";

// Task 46: the ml-client module (requirement 14.4 to 14.8, 14.16) against a
// stand-in kost-ml and a stand-in metadata server, both plain node:http
// servers on 127.0.0.1. No Google service is reached. Every room is made up.

type Seen = { method: string; url: string; headers: IncomingMessage["headers"]; body: string };
type Handler = (request: Seen, response: ServerResponse) => void | Promise<void>;

type StandIn = { url: string; seen: Seen[]; handle: (handler: Handler) => void; close: () => Promise<void> };

async function startStandIn(): Promise<StandIn> {
  const seen: Seen[] = [];
  let handler: Handler = (_request, response) => {
    response.statusCode = 500;
    response.end();
  };
  const server: Server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const entry = {
        method: request.method ?? "",
        url: request.url ?? "",
        headers: request.headers,
        body: Buffer.concat(chunks).toString("utf8"),
      };
      seen.push(entry);
      void handler(entry, response);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    seen,
    handle: (next) => {
      handler = next;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

async function closedPortUrl(): Promise<string> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return `http://127.0.0.1:${port}`;
}

// A JWT-shaped token; only the payload matters to ml-client.
function tokenWith(exp: number | undefined, mark = "token-mark"): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "RS256" })}.${part({ exp, sub: mark })}.c2lnbmF0dXJl`;
}

const TOKEN_MARK = "TOKEN-MARK-7f3a";
const MESSAGE_MARK = "PESAN-MARK-91b2";

function room(code: string, overrides: Partial<PublicRoom> = {}): PublicRoom {
  return {
    code,
    name: `Kamar ${code}`,
    roomType: "Standar",
    monthlyPrice: 750_000,
    facilities: ["Kasur", "Lemari"],
    houseLocation: "back",
    hasAc: false,
    status: "available",
    statusUpdatedAt: "2026-11-20T03:00:00.000Z",
    roomLengthM: null,
    roomWidthM: null,
    availableFrom: null,
    photos: [{ id: "p1", altText: null, width: 1280, height: 960 }],
    isDataSimulated: false,
    isStatusSimulated: false,
    ...overrides,
  };
}

const INPUT: MlChatInput = {
  message: `Ada kamar AC? ${MESSAGE_MARK}`,
  history: [
    { role: "user", content: "Halo" },
    { role: "assistant", content: "Halo, ada yang bisa dibantu?" },
  ],
  rooms: [room("A-01"), room("B-02", { hasAc: true, isStatusSimulated: true })],
  site: { name: "Kost Umik Susi", address: "Jalan Contoh 1, Surabaya" },
};

function goodAnswer(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    reply: "Kamar B-02 punya AC.",
    reply_type: "answer",
    fallback_reason: null,
    intent: "facility",
    confidence: 0.91,
    is_confident: true,
    room_codes: ["B-02"],
    generated_by: "generative",
    model: "gemini-test",
    ...overrides,
  };
}

function json(response: ServerResponse, status: number, body: unknown): void {
  response.statusCode = status;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(body));
}

const ML_UNAVAILABLE = fallbackReply("ml_unavailable");

let kostMl: StandIn;
let metadata: StandIn;
let logLines: string[];

beforeAll(async () => {
  kostMl = await startStandIn();
  metadata = await startStandIn();
});

afterAll(async () => {
  await kostMl.close();
  await metadata.close();
});

beforeEach(() => {
  resetTokenCache();
  kostMl.seen.length = 0;
  metadata.seen.length = 0;
  kostMl.handle((_request, response) => json(response, 200, goodAnswer()));
  metadata.handle((_request, response) => {
    response.statusCode = 200;
    response.end(tokenWith(Math.floor(Date.now() / 1000) + 3600, TOKEN_MARK));
  });
  // The metadata stand-in may only be used under the guard of T32.
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:1");
  vi.stubEnv(TEST_METADATA_URL_ENV, `${metadata.url}/identity`);
  logLines = [];
  for (const method of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      logLines.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const local = (overrides: Partial<MlSettings> = {}): MlSettings => ({
  baseUrl: kostMl.url,
  timeoutMs: 2_000,
  ...overrides,
});

// kost-ml behind https: requests to this host are answered in the test; the
// metadata stand-in is reached for real.
const HTTPS_BASE = "https://kost-ml-abc123-et.a.run.app";

function interceptHttps(answer: () => Response | Promise<Response>): Seen[] {
  const seen: Seen[] = [];
  const realFetch = globalThis.fetch;
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (new URL(url).origin !== HTTPS_BASE) return realFetch(input, init);
    const headers = new Headers(init?.headers);
    seen.push({
      method: init?.method ?? "GET",
      url,
      headers: Object.fromEntries([...headers].map(([key, value]) => [key, value])),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return answer();
  });
  return seen;
}

describe("a working kost-ml (14.7)", () => {
  it("sends the contract body and passes on the answer", async () => {
    const reply = await askKostMl(INPUT, local());
    expect(reply).toEqual({
      reply: "Kamar B-02 punya AC.",
      reply_type: "answer",
      fallback_reason: null,
      intent: "facility",
      room_codes: ["B-02"],
      suggest_contact: false,
      suggestions: [],
      maps_url: null,
      partial: false,
    });
    expect(kostMl.seen).toHaveLength(1);
    const [request] = kostMl.seen;
    expect(request.method).toBe("POST");
    expect(request.url).toBe("/chat");
    expect(request.headers["content-type"]).toBe("application/json; charset=utf-8");
    const body = JSON.parse(request.body);
    expect(Object.keys(body).sort()).toEqual(["history", "message", "rooms", "site"]);
    expect(body.message).toBe(INPUT.message);
    expect(body.history).toEqual(INPUT.history);
    expect(body.site).toEqual(INPUT.site);
  });

  it("maps room facts to snake_case from an allow list", async () => {
    await askKostMl(INPUT, local());
    const { rooms } = JSON.parse(kostMl.seen[0].body);
    expect(rooms).toEqual([
      {
        code: "A-01",
        name: "Kamar A-01",
        room_type: "Standar",
        monthly_price: 750_000,
        facilities: ["Kasur", "Lemari"],
        house_location: "back",
        has_ac: false,
        status: "available",
        status_updated_at: "2026-11-20T03:00:00.000Z",
        is_status_simulated: false,
        length_m: null,
        width_m: null,
        available_from: null,
      },
      expect.objectContaining({ code: "B-02", has_ac: true, is_status_simulated: true }),
    ]);
    for (const entry of rooms) {
      expect(Object.keys(entry).sort()).toEqual([
        "available_from",
        "code",
        "facilities",
        "has_ac",
        "house_location",
        "is_status_simulated",
        "length_m",
        "monthly_price",
        "name",
        "room_type",
        "status",
        "status_updated_at",
        "width_m",
      ]);
    }
    expect(kostMl.seen[0].body).not.toMatch(/photos|isDataSimulated|roomType|is_data_simulated/);
  });

  // Contract 0.18 (public-catalog R2.12, chatbot-conversation R22.1): length and
  // width in meters, or null; a value kost-ml would refuse is sent as null.
  it.each([
    [3, 4, 3, 4],
    [2.5, 3.25, 2.5, 3.25],
    [null, 4, null, 4],
    [0, 4, null, 4],
    [25, 4, null, 4],
    [-1, Number.NaN, null, null],
  ])("sends the size %s x %s as %s x %s", (length, width, sentLength, sentWidth) => {
    const sent = toMlRoom(room("S-01", { roomLengthM: length, roomWidthM: width }));
    expect(sent.length_m).toBe(sentLength);
    expect(sent.width_m).toBe(sentWidth);
  });

  // Contract 0.20 (catalog-reach R5.2): the date PublicRoom holds, which is
  // only ever a date in effect, or null.
  it("sends available_from as the public room holds it", () => {
    expect(toMlRoom(room("T-01", { status: "occupied", availableFrom: "2027-01-12" })).available_from).toBe(
      "2027-01-12",
    );
    expect(toMlRoom(room("T-02")).available_from).toBeNull();
  });

  it("does not let a field added to a room object through", () => {
    const extra = { ...room("C-03"), createRequestId: "x", dataSource: "manager" } as PublicRoom;
    expect(Object.keys(toMlRoom(extra))).not.toContain("createRequestId");
    expect(Object.keys(toMlRoom(extra))).not.toContain("dataSource");
  });

  // room-management R11.9: AC reaches kost-ml only as has_ac, never also as a
  // facility, for new documents and for old ones that wrote "AC" as text.
  it.each([
    ["a new document", ["bed", "desk"], ["Rak buku"]],
    ["an old document with AC as text", ["Kasur", "AC", " ac "], undefined],
    ["AC written as another facility", ["bed"], ["Ac"]],
  ])("sends AC only as has_ac for %s", (_name, facilities, otherFacilities) => {
    for (const hasAc of [true, false]) {
      const sent = toMlRoom(room("D-04", { hasAc, facilities: toPublicFacilities(facilities, otherFacilities) }));
      expect(sent.has_ac).toBe(hasAc);
      expect(sent.facilities.filter((text) => isAirConditioningText(text))).toEqual([]);
      expect(JSON.stringify(sent.facilities)).not.toMatch(/\bac\b/i);
    }
  });

  it("sends only role and content of each history entry", async () => {
    const history = [{ role: "user", content: "Halo", uid: "u-1" }] as unknown as MlChatInput["history"];
    await askKostMl({ ...INPUT, history }, local());
    expect(JSON.parse(kostMl.seen[0].body).history).toEqual([{ role: "user", content: "Halo" }]);
  });

  it("drops room codes kost-ml names that were not sent", async () => {
    kostMl.handle((_request, response) => json(response, 200, goodAnswer({ room_codes: ["B-02", "DRAF-9", "A-01"] })));
    expect((await askKostMl(INPUT, local())).room_codes).toEqual(["B-02", "A-01"]);
  });

  it("passes on a fallback of kost-ml with suggest_contact", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "fallback", fallback_reason: "timeout", room_codes: [], model: null, generated_by: "static_faq" })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({
      reply_type: "fallback",
      fallback_reason: "timeout",
      suggest_contact: true,
    });
  });

  it("allows extra fields in the answer and drops them", async () => {
    kostMl.handle((_request, response) => json(response, 200, goodAnswer({ debug: "x" })));
    const reply = await askKostMl(INPUT, local());
    expect(reply).not.toHaveProperty("debug");
    expect(reply).not.toHaveProperty("confidence");
    expect(reply.reply_type).toBe("answer");
  });
});

// chatbot-rag R1.3 and R4.2 (contract 0.10): the kost profile from an allow
// list, and answer_path passed on as meta only.
describe("kost profile and answer path (chatbot-rag)", () => {
  const PROFILE: StoredKostProfile = {
    gender: "putra",
    electricityIncluded: "termasuk",
    sharedFacilities: ["motorcycle_parking", "shared_wifi", "cctv"],
    nearestCampus: "UPN_Veteran",
    distNearestCampusKm: 1.25,
    officialDataFrom: null,
    updatedAt: "2026-12-02T03:00:00.000Z",
  };

  it("sends the profile as labels from an allow list, without electricity or updatedAt", async () => {
    await askKostMl({ ...INPUT, profile: PROFILE }, local());
    const body = JSON.parse(kostMl.seen[0].body);
    expect(Object.keys(body).sort()).toEqual(["history", "message", "profile", "rooms", "site"]);
    expect(body.profile).toEqual({
      gender: "putra",
      shared_facilities: ["Parkir motor", "Wi-Fi bersama", "CCTV"],
      nearest_campus: "UPN Veteran",
      distance_km: 1.25,
    });
    expect(kostMl.seen[0].body).not.toMatch(/electricity|termasuk|updatedAt|motorcycle_parking/);
  });

  it("leaves the profile out when there is none, and drops an unknown facility key", async () => {
    await askKostMl({ ...INPUT, profile: null }, local());
    expect(JSON.parse(kostMl.seen[0].body)).not.toHaveProperty("profile");
    const odd = { ...PROFILE, sharedFacilities: ["cctv", "kolam_renang"], nearestCampus: null, distNearestCampusKm: null };
    expect(toMlProfile(odd as StoredKostProfile)).toEqual({
      gender: "putra",
      shared_facilities: ["CCTV"],
      nearest_campus: null,
      distance_km: null,
    });
  });

  it("passes answer_path on as meta, and tolerates a kost-ml that does not send it", async () => {
    kostMl.handle((_request, response) => json(response, 200, goodAnswer({ answer_path: "retrieval" })));
    const withPath = await askKostMlWithMeta(INPUT, local());
    expect(withPath.meta.answerPath).toBe("retrieval");
    expect(withPath.reply).not.toHaveProperty("answer_path");

    kostMl.handle((_request, response) => json(response, 200, goodAnswer()));
    expect((await askKostMlWithMeta(INPUT, local())).meta.answerPath).toBeNull();

    kostMl.handle((_request, response) => json(response, 200, goodAnswer({ answer_path: "lain" })));
    const odd = await askKostMlWithMeta(INPUT, local());
    expect(odd.reply).toEqual(ML_UNAVAILABLE);
    expect(odd.meta).toEqual({
      isConfident: null,
      generatedBy: "web_fallback",
      answerPath: null,
      nearestTopic: null,
      sourceIds: [],
    });
  });

  // owner-insights R3.2, R4.4 (contract 0.22): nearest_topic and source_ids are
  // read loosely; an older kost-ml without them, or odd values, still answer.
  it("passes nearest_topic and source_ids on as meta, and tolerates old or odd values", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ nearest_topic: "faq:hewan", source_ids: ["faq-01", "A1", "faq-01", "bad id!"] })),
    );
    const withTopic = await askKostMlWithMeta(INPUT, local());
    expect(withTopic.meta.nearestTopic).toBe("faq:hewan");
    expect(withTopic.meta.sourceIds).toEqual(["faq-01", "A1"]);
    expect(withTopic.reply).not.toHaveProperty("nearest_topic");
    expect(withTopic.reply).not.toHaveProperty("source_ids");

    kostMl.handle((_request, response) => json(response, 200, goodAnswer()));
    const old = await askKostMlWithMeta(INPUT, local());
    expect(old.reply).not.toEqual(ML_UNAVAILABLE);
    expect(old.meta.nearestTopic).toBeNull();
    expect(old.meta.sourceIds).toEqual([]);

    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ nearest_topic: "harga_rahasia", source_ids: "faq-01" })),
    );
    const odd = await askKostMlWithMeta(INPUT, local());
    expect(odd.reply).not.toEqual(ML_UNAVAILABLE);
    expect(odd.meta.nearestTopic).toBeNull();
    expect(odd.meta.sourceIds).toEqual([]);
  });
});

describe("kost-ml with trouble gives the fallback (14.4)", () => {
  it("the fallback says to ask the manager through WhatsApp", () => {
    expect(ML_UNAVAILABLE).toEqual({
      reply: FALLBACK_REPLY_TEXT,
      reply_type: "fallback",
      fallback_reason: "ml_unavailable",
      intent: null,
      room_codes: [],
      suggest_contact: true,
      suggestions: [],
      maps_url: null,
      partial: false,
    });
    expect(FALLBACK_REPLY_TEXT).toMatch(/pengelola/);
    expect(FALLBACK_REPLY_TEXT).toMatch(/tombol WhatsApp/);
    expect(fallbackReply("no_data").fallback_reason).toBe("no_data");
  });

  it("out of reach", async () => {
    expect(await askKostMl(INPUT, local({ baseUrl: await closedPortUrl() }))).toEqual(ML_UNAVAILABLE);
  });

  it.each([[401], [403], [404], [422], [500], [502], [503], [504], [302]])("status %i", async (status) => {
    kostMl.handle((_request, response) => {
      if (status === 302) response.setHeader("location", "/elsewhere");
      json(response, status, goodAnswer());
    });
    expect(await askKostMl(INPUT, local())).toEqual(ML_UNAVAILABLE);
  });

  it.each([
    ["not JSON", "<html>Forbidden</html>"],
    ["empty", ""],
    ["an array", "[]"],
    ["no reply", JSON.stringify(goodAnswer({ reply: undefined }))],
    ["an empty reply", JSON.stringify(goodAnswer({ reply: "" }))],
    ["a foreign reply_type", JSON.stringify(goodAnswer({ reply_type: "joke" }))],
    ["a foreign fallback_reason", JSON.stringify(goodAnswer({ reply_type: "fallback", fallback_reason: "tired" }))],
    ["fallback without a reason", JSON.stringify(goodAnswer({ reply_type: "fallback", fallback_reason: null }))],
    ["an answer with a reason", JSON.stringify(goodAnswer({ fallback_reason: "timeout" }))],
    // Contract 0.11 shapes (a suggestions field means a kost-ml of 0.11).
    ["0.11: no_data without a reason", JSON.stringify(goodAnswer({ reply_type: "no_data", suggestions: [] }))],
    ["0.11: greeting with a reason", JSON.stringify(goodAnswer({ reply_type: "greeting", fallback_reason: "no_data", suggestions: [] }))],
    ["0.11: the old clarification", JSON.stringify(goodAnswer({ reply_type: "clarification", suggestions: [] }))],
    ["0.11: suggestions not a list", JSON.stringify(goodAnswer({ suggestions: "Harga kamar AC" }))],
    ["before 0.11: a new reply_type", JSON.stringify(goodAnswer({ reply_type: "greeting" }))],
    ["room_codes not a list", JSON.stringify(goodAnswer({ room_codes: "B-02" }))],
    ["no is_confident", JSON.stringify(goodAnswer({ is_confident: undefined }))],
  ])("a 2xx answer of a foreign shape: %s", async (_name, text) => {
    kostMl.handle((_request, response) => {
      response.statusCode = 200;
      response.end(text);
    });
    expect(await askKostMl(INPUT, local())).toEqual(ML_UNAVAILABLE);
  });

  it("too slow: the fallback comes at the deadline, not later", async () => {
    kostMl.handle(() => undefined); // never answers
    const started = Date.now();
    expect(await askKostMl(INPUT, local({ timeoutMs: 300 }))).toEqual(ML_UNAVAILABLE);
    const ms = Date.now() - started;
    expect(ms).toBeGreaterThanOrEqual(290);
    expect(ms).toBeLessThan(2_000);
  });

  it("an answer whose body stops part-way: the deadline still holds", async () => {
    kostMl.handle((_request, response) => {
      response.statusCode = 200;
      response.write('{"reply":"');
    });
    const started = Date.now();
    expect(await askKostMl(INPUT, local({ timeoutMs: 300 }))).toEqual(ML_UNAVAILABLE);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("ML_BASE_URL empty: the fallback without any connection (14.5)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    expect(await askKostMl(INPUT, local({ baseUrl: null }))).toEqual(ML_UNAVAILABLE);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(kostMl.seen).toHaveLength(0);
    expect(metadata.seen).toHaveLength(0);
  });
});

describe("the ID token (14.6, T50)", () => {
  it("http: no token is asked for and none is sent", async () => {
    await askKostMl(INPUT, local());
    expect(kostMl.seen[0].headers.authorization).toBeUndefined();
    expect(metadata.seen).toHaveLength(0);
  });

  it("https: a token from the metadata server, with the origin as audience", async () => {
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    const reply = await askKostMl(INPUT, { baseUrl: `${HTTPS_BASE}`, timeoutMs: 2_000 });
    expect(reply.reply_type).toBe("answer");
    expect(metadata.seen).toHaveLength(1);
    const asked = new URL(metadata.seen[0].url, metadata.url);
    expect(asked.pathname).toBe("/identity");
    expect(asked.searchParams.get("audience")).toBe(HTTPS_BASE);
    expect(metadata.seen[0].headers["metadata-flavor"]).toBe("Google");
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe(`${HTTPS_BASE}/chat`);
    expect(seen[0].headers.authorization).toMatch(/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/);
    expect(Buffer.from(String(seen[0].headers.authorization).split(".")[1], "base64url").toString()).toContain(TOKEN_MARK);
  });

  it("the audience is the origin, without a path or a trailing slash", async () => {
    // The base URL from config has no trailing slash; a path is still cut.
    interceptHttps(() => Response.json(goodAnswer()));
    await askKostMl(INPUT, { baseUrl: `${HTTPS_BASE}/v1`, timeoutMs: 2_000 });
    expect(new URL(metadata.seen[0].url, metadata.url).searchParams.get("audience")).toBe(HTTPS_BASE);
  });

  it("reuses the token until five minutes before exp", async () => {
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    await askKostMl(INPUT, settings);
    await askKostMl(INPUT, settings);
    await fetchKostMlSuggestions(INPUT, settings);
    expect(metadata.seen).toHaveLength(1);
    expect(seen).toHaveLength(3);
    expect(TOKEN_REFRESH_MARGIN_MS).toBe(5 * 60 * 1000);
  });

  it("asks for a new token when less than five minutes are left", async () => {
    interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle((_request, response) => {
      response.statusCode = 200;
      response.end(tokenWith(Math.floor((Date.now() + TOKEN_REFRESH_MARGIN_MS - 10_000) / 1000), TOKEN_MARK));
    });
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    await askKostMl(INPUT, settings);
    await askKostMl(INPUT, settings);
    expect(metadata.seen).toHaveLength(2);
  });

  it("does not keep a token without a readable exp", async () => {
    interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle((_request, response) => {
      response.statusCode = 200;
      response.end(tokenWith(undefined, TOKEN_MARK));
    });
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    await askKostMl(INPUT, settings);
    await askKostMl(INPUT, settings);
    expect(metadata.seen).toHaveLength(2);
  });

  it("calls at the same time share one token request", async () => {
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    await Promise.all(Array.from({ length: 5 }, () => askKostMl(INPUT, settings)));
    expect(metadata.seen).toHaveLength(1);
    expect(seen).toHaveLength(5);
  });

  it.each([
    ["answers 500", (response: ServerResponse) => { response.statusCode = 500; response.end(); }],
    ["answers 404", (response: ServerResponse) => { response.statusCode = 404; response.end("not found"); }],
    ["answers something that is not a token", (response: ServerResponse) => { response.statusCode = 200; response.end("<html>"); }],
    ["answers an empty body", (response: ServerResponse) => { response.statusCode = 200; response.end(); }],
  ])("a metadata server that %s: the fallback, and kost-ml is not called", async (_name, answer) => {
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle((_request, response) => answer(response));
    expect(await askKostMl(INPUT, { baseUrl: HTTPS_BASE, timeoutMs: 2_000 })).toEqual(ML_UNAVAILABLE);
    expect(seen).toHaveLength(0);
  });

  it("a metadata server out of reach: the fallback, and kost-ml is not called", async () => {
    vi.stubEnv(TEST_METADATA_URL_ENV, `${await closedPortUrl()}/identity`);
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    expect(await askKostMl(INPUT, { baseUrl: HTTPS_BASE, timeoutMs: 2_000 })).toEqual(ML_UNAVAILABLE);
    expect(seen).toHaveLength(0);
  });

  it("a slow metadata server ends at its own short deadline", async () => {
    const seen = interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle(() => undefined);
    const started = Date.now();
    expect(await askKostMl(INPUT, { baseUrl: HTTPS_BASE, timeoutMs: 10_000 })).toEqual(ML_UNAVAILABLE);
    const ms = Date.now() - started;
    expect(METADATA_TIMEOUT_MS).toBe(2_000);
    expect(ms).toBeGreaterThanOrEqual(METADATA_TIMEOUT_MS - 10);
    expect(ms).toBeLessThan(METADATA_TIMEOUT_MS + 2_000);
    expect(seen).toHaveLength(0);
  });

  it("a slow metadata server stays inside the deadline of the whole call", async () => {
    interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle(() => undefined);
    const started = Date.now();
    expect(await askKostMl(INPUT, { baseUrl: HTTPS_BASE, timeoutMs: 300 })).toEqual(ML_UNAVAILABLE);
    expect(Date.now() - started).toBeLessThan(METADATA_TIMEOUT_MS);
  });

  it("a failed token request is not cached: the next call asks again", async () => {
    interceptHttps(() => Response.json(goodAnswer()));
    metadata.handle((_request, response) => {
      response.statusCode = 500;
      response.end();
    });
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    await askKostMl(INPUT, settings);
    metadata.handle((_request, response) => {
      response.statusCode = 200;
      response.end(tokenWith(Math.floor(Date.now() / 1000) + 3600, TOKEN_MARK));
    });
    expect((await askKostMl(INPUT, settings)).reply_type).toBe("answer");
    expect(metadata.seen).toHaveLength(2);
  });
});

describe("the metadata address can only be replaced in tests (T50, guard of T32)", () => {
  const stand = "http://127.0.0.1:9/identity";

  it("is the real metadata server by default", () => {
    expect(METADATA_IDENTITY_URL).toBe(
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity",
    );
    expect(metadataIdentityUrl({})).toBe(METADATA_IDENTITY_URL);
  });

  it("takes the override with NODE_ENV test and an emulator variable", () => {
    expect(
      metadataIdentityUrl({ NODE_ENV: "test", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", [TEST_METADATA_URL_ENV]: stand }),
    ).toBe(stand);
  });

  it.each([
    ["NODE_ENV production", { NODE_ENV: "production", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" }],
    ["NODE_ENV development", { NODE_ENV: "development", FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" }],
    ["no NODE_ENV", { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" }],
    ["no emulator variable", { NODE_ENV: "test" }],
    ["an empty emulator variable", { NODE_ENV: "test", FIRESTORE_EMULATOR_HOST: "" }],
  ])("ignores the override with %s", (_name, env) => {
    expect(metadataIdentityUrl({ ...env, [TEST_METADATA_URL_ENV]: stand })).toBe(METADATA_IDENTITY_URL);
  });
});

describe("tokens, messages, and answers never reach a log or the result", () => {
  it("on every failure path", async () => {
    const results: unknown[] = [];
    // A token is fetched, then kost-ml fails in several ways.
    let mode = "500";
    interceptHttps(() => {
      if (mode === "500") return new Response(`{"error":"${MESSAGE_MARK}"}`, { status: 500 });
      if (mode === "shape") return new Response(`not json ${MESSAGE_MARK}`, { status: 200 });
      throw new TypeError(`fetch failed ${MESSAGE_MARK}`);
    });
    const settings = { baseUrl: HTTPS_BASE, timeoutMs: 2_000 };
    results.push(await askKostMl(INPUT, settings));
    mode = "shape";
    results.push(await askKostMl(INPUT, settings));
    mode = "throw";
    results.push(await askKostMl(INPUT, settings));
    results.push(await fetchKostMlSuggestions(INPUT, settings));
    results.push(await askKostMl(INPUT, local({ baseUrl: await closedPortUrl() })));
    const text = logLines.join("\n") + JSON.stringify(results);
    expect(logLines.length).toBeGreaterThan(0);
    expect(text).not.toContain(TOKEN_MARK);
    expect(text).not.toContain(Buffer.from(JSON.stringify({ sub: TOKEN_MARK })).toString("base64url").slice(0, 12));
    expect(text).not.toContain(MESSAGE_MARK);
    expect(text).not.toMatch(/Bearer/i);
    for (const line of logLines) expect(line).toMatch(/^kost-ml call failed \([a-z ]+\)\.$/);
  });
});

describe("deadlines (14.8, 14.16)", () => {
  it("kost-web waits longer for kost-ml than kost-ml waits for Gemini", () => {
    // The kost-ml default (GEMINI_TIMEOUT_SECONDS, 10 seconds, T14) is
    // checked in kost-ml itself in task 50.
    const GEMINI_DEFAULT_TIMEOUT_SECONDS = 10;
    expect(DEFAULT_ML_TIMEOUT_SECONDS).toBe(15);
    expect(DEFAULT_ML_TIMEOUT_SECONDS).toBeGreaterThan(GEMINI_DEFAULT_TIMEOUT_SECONDS);
  });

  it("the metadata deadline is well inside the default deadline", () => {
    expect(METADATA_TIMEOUT_MS).toBeLessThan(DEFAULT_ML_TIMEOUT_SECONDS * 1000);
  });
});

// Spec chatbot-conversation (contract 0.11): reply types, suggestions, and a
// kost-ml from before 0.11 (rollback) mapped to the new values.
describe("contract 0.11 reply types and suggestions (chatbot-conversation)", () => {
  it.each([
    ["greeting", null, false],
    ["thanks", null, false],
    ["smalltalk", null, false],
    ["answer", null, false],
    ["clarify", null, false],
    ["no_data", "no_data", true],
    ["out_of_scope", "out_of_scope", false],
    ["handoff", null, true],
    ["handoff", "out_of_scope", true],
    ["fallback", "timeout", true],
    // Contract 0.15 (chatbot-conversation R14): no WhatsApp, no reason.
    ["location", null, false],
  ])("passes on %s (reason %s) with suggest_contact %s", async (replyType, reason, contact) => {
    kostMl.handle((_request, response) =>
      json(
        response,
        200,
        goodAnswer({ reply_type: replyType, fallback_reason: reason, suggestions: ["Harga kamar AC", "Boleh bawa hewan?"] }),
      ),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({
      reply_type: replyType,
      fallback_reason: reason,
      suggest_contact: contact,
      suggestions: ["Harga kamar AC", "Boleh bawa hewan?"],
      // The route fills the map link of a location reply; ml-client never does.
      maps_url: null,
      partial: false,
    });
  });

  // Contract 0.16 (chatbot-conversation R18): a partial answer offers WhatsApp.
  it("passes a partial answer on with suggest_contact true (contract 0.16)", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "answer", fallback_reason: null, suggestions: [], partial: true })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "answer", partial: true, suggest_contact: true });
  });

  it("drops partial on any reply type other than answer (contract 0.16)", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "greeting", fallback_reason: null, suggestions: [], partial: true })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "greeting", partial: false, suggest_contact: false });
  });

  it("rejects a partial flag that is not a boolean (contract 0.16)", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "answer", fallback_reason: null, suggestions: [], partial: "yes" })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "fallback", fallback_reason: "ml_unavailable" });
  });

  it("passes the computed answer path on as meta (contract 0.16)", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ suggestions: [], answer_path: "computed" })),
    );
    expect((await askKostMlWithMeta(INPUT, local())).meta.answerPath).toBe("computed");
  });

  it("rejects a location reply that carries a reason (contract 0.15)", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "location", fallback_reason: "no_data", suggestions: [] })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "fallback", fallback_reason: "ml_unavailable" });
  });

  it("maps the reply types of a kost-ml before 0.11", () => {
    expect(mapLegacyReplyType("answer", null)).toBe("answer");
    expect(mapLegacyReplyType("clarification", null)).toBe("clarify");
    expect(mapLegacyReplyType("fallback", "no_data")).toBe("no_data");
    expect(mapLegacyReplyType("fallback", "low_confidence")).toBe("no_data");
    expect(mapLegacyReplyType("fallback", "out_of_scope")).toBe("out_of_scope");
    expect(mapLegacyReplyType("fallback", "timeout")).toBe("fallback");
    expect(mapLegacyReplyType("fallback", "quota_exhausted")).toBe("fallback");
    expect(mapLegacyReplyType("fallback", "provider_error")).toBe("fallback");
  });

  it("an answer of a kost-ml before 0.11 goes through the mapping, without suggestions", async () => {
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "clarification", room_codes: [] })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "clarify", suggest_contact: false, suggestions: [] });
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "fallback", fallback_reason: "no_data", room_codes: [] })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "no_data", suggest_contact: true });
    kostMl.handle((_request, response) =>
      json(response, 200, goodAnswer({ reply_type: "fallback", fallback_reason: "out_of_scope", room_codes: [] })),
    );
    expect(await askKostMl(INPUT, local())).toMatchObject({ reply_type: "out_of_scope", suggest_contact: false });
  });

  it("keeps at most 4 short distinct suggestions and drops the rest", () => {
    expect(cleanSuggestions(undefined)).toEqual([]);
    expect(cleanSuggestions("Harga")).toEqual([]);
    expect(
      cleanSuggestions([" Harga kamar AC ", "", 7, "x".repeat(41), "Harga kamar AC", "a", "b", "c", "d"]),
    ).toEqual(["Harga kamar AC", "a", "b", "c"]);
  });
});

describe("fetchKostMlSuggestions (contract 4.4a, chatbot-conversation R6)", () => {
  it("posts the same knowledge base as /chat and passes on the suggestions", async () => {
    kostMl.handle((_request, response) => json(response, 200, { suggestions: ["Kamar yang tersedia", "Harga kamar AC"] }));
    await expect(fetchKostMlSuggestions(INPUT, local())).resolves.toEqual(["Kamar yang tersedia", "Harga kamar AC"]);
    expect(kostMl.seen.map((entry) => `${entry.method} ${entry.url}`)).toEqual(["POST /chat/suggestions"]);
    const body = JSON.parse(kostMl.seen[0].body);
    expect(Object.keys(body)).toEqual(["rooms"]);
    expect(body.rooms).toEqual(INPUT.rooms.map(toMlRoom));
    expect(kostMl.seen[0].headers.authorization).toBeUndefined();
  });

  it("gives [] and never throws: 404 of a kost-ml before 0.11, a foreign shape, out of reach, slow, or no base URL", async () => {
    kostMl.handle((_request, response) => json(response, 404, { detail: "Not Found" }));
    await expect(fetchKostMlSuggestions(INPUT, local())).resolves.toEqual([]);
    kostMl.handle((_request, response) => json(response, 200, { suggestions: "Harga" }));
    await expect(fetchKostMlSuggestions(INPUT, local())).resolves.toEqual([]);
    await expect(fetchKostMlSuggestions(INPUT, local({ baseUrl: await closedPortUrl() }))).resolves.toEqual([]);
    kostMl.handle(() => undefined);
    const started = Date.now();
    await expect(fetchKostMlSuggestions(INPUT, local({ timeoutMs: 300 }))).resolves.toEqual([]);
    expect(Date.now() - started).toBeLessThan(2_000);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(fetchKostMlSuggestions(INPUT, local({ baseUrl: null }))).resolves.toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("https: sends the token", async () => {
    const seen = interceptHttps(() => Response.json({ suggestions: [] }));
    await fetchKostMlSuggestions(INPUT, { baseUrl: HTTPS_BASE, timeoutMs: 2_000 });
    expect(seen[0].url).toBe(`${HTTPS_BASE}/chat/suggestions`);
    expect(seen[0].headers.authorization).toMatch(/^Bearer /);
  });
});

describe("predictKostMlPrice (contract 4.5, price-prediction Tahap 2)", () => {
  const SAMPLE_PAYLOAD = {
    size_m2: 12,
    gender: "putri" as const,
    electricity_included: "tidak" as const,
    latitude: -7.31,
    longitude: 112.78,
    nearest_campus: "UPN_Veteran" as const,
    dist_nearest_campus_km: 1.5,
    facilities: {
      fac_room_ac: 1 as const,
      fac_room_kasur: 1 as const,
      fac_bath_k_mandi_dalam: 1 as const,
      fac_bath_k_mandi_luar: 0 as const,
      fac_share_k_mandi_luar: 0 as const,
    },
    facility_total: 3,
  };

  const VALID_ANSWER = {
    predicted_price: 1_250_000,
    lower_bound: 1_036_000,
    upper_bound: 1_464_000,
    cv_mape_pct: 17.1,
    model_version: "4.0.0",
    resolved_subdistrict: "Rungkut",
    assumed_absent_features: ["fac_bath_air_panas"],
  };

  it("posts the payload and maps a valid 200 response", async () => {
    kostMl.handle((_request, response) => json(response, 200, VALID_ANSWER));
    const result = await predictKostMlPrice(SAMPLE_PAYLOAD, local());
    expect(result).toEqual({
      predictedPrice: 1_250_000,
      lowerBound: 1_036_000,
      upperBound: 1_464_000,
      cvMapePct: 17.1,
      modelVersion: "4.0.0",
      resolvedSubdistrict: "Rungkut",
      assumedAbsentFeatures: ["fac_bath_air_panas"],
    });
    expect(kostMl.seen[0].method).toBe("POST");
    expect(kostMl.seen[0].url).toBe("/predict-price");
    expect(kostMl.seen[0].headers.authorization).toBeUndefined();
    expect(JSON.parse(kostMl.seen[0].body)).toEqual(SAMPLE_PAYLOAD);
  });

  it("returns null without calling fetch when ML_BASE_URL is empty", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(predictKostMlPrice(SAMPLE_PAYLOAD, local({ baseUrl: null }))).resolves.toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns null on 503, invalid shape, or lower_bound > upper_bound and logs no feature values", async () => {
    const logs: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => logs.push(args.join(" ")));

    kostMl.handle((_request, response) => json(response, 503, { error: { code: "SERVICE_UNAVAILABLE" } }));
    await expect(predictKostMlPrice(SAMPLE_PAYLOAD, local())).resolves.toBeNull();

    kostMl.handle((_request, response) => json(response, 200, { ...VALID_ANSWER, lower_bound: 2_000_000 }));
    await expect(predictKostMlPrice(SAMPLE_PAYLOAD, local())).resolves.toBeNull();

    kostMl.handle((_request, response) => json(response, 200, { bad: true }));
    await expect(predictKostMlPrice(SAMPLE_PAYLOAD, local())).resolves.toBeNull();

    expect(logs.length).toBe(3);
    for (const line of logs) {
      expect(line).toMatch(/^kost-ml call failed \([a-z ]+\)\.$/);
      expect(line).not.toContain("-7.31");
      expect(line).not.toContain("112.78");
      expect(line).not.toContain("UPN_Veteran");
    }
  });

  it("sends an ID token over https", async () => {
    const seen = interceptHttps(
      () =>
        new Response(JSON.stringify(VALID_ANSWER), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const result = await predictKostMlPrice(SAMPLE_PAYLOAD, { baseUrl: HTTPS_BASE, timeoutMs: 2_000 });
    expect(result?.predictedPrice).toBe(1_250_000);
    expect(seen[0].url).toBe(`${HTTPS_BASE}/predict-price`);
    expect(seen[0].headers.authorization).toMatch(/^Bearer /);
  });
});

describe("askKostMl FAQ allowlist forwarding (kost-faq R4.1)", () => {
  it("forwards only allowlisted {topic, question, answer} capped at 30 entries and omits faq when empty", async () => {
    const tooMany = Array.from({ length: 35 }, (_, i) => ({
      id: `id-${i}`,
      topic: "lainnya" as const,
      question: `Pertanyaan ${i}?`,
      answer: `Jawaban ${i}.`,
    }));

    await askKostMl({ ...INPUT, faq: tooMany }, local());
    const sent = JSON.parse(kostMl.seen[0].body);
    expect(sent.faq).toHaveLength(30);
    expect(Object.keys(sent.faq[0]).sort()).toEqual(["answer", "question", "topic"]);
    expect("id" in sent.faq[0]).toBe(false);

    kostMl.seen.length = 0;
    await askKostMl({ ...INPUT, faq: [] }, local());
    const sentEmpty = JSON.parse(kostMl.seen[0].body);
    expect("faq" in sentEmpty).toBe(false);
  });
});
