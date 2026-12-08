import { randomUUID } from "node:crypto";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import { CHAT_ANSWERS_COLLECTION } from "@/lib/server/chat-answers";
import {
  CHAT_EVENTS_COLLECTION,
} from "@/lib/server/chat-events";
import {
  CHAT_DAILY_LIMIT,
  CHAT_DAILY_LIMIT_MESSAGE,
  CHAT_QUOTA_DAYS_COLLECTION,
  CHAT_VISITOR_DAILY_LIMIT,
  CHAT_VISITOR_QUOTAS_COLLECTION,
  RATE_LIMITED_MESSAGE,
} from "@/lib/server/chat-quota";
import { wibDate } from "@/lib/server/day";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb } from "@/lib/server/firebase";
import { FIRESTORE_WRITE_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { saveKostProfile } from "@/lib/server/kost-profile";
import { fallbackReply } from "@/lib/server/ml-client";
import { createRoom, updateRoom } from "@/lib/server/rooms";
import { KOST_NAME } from "@/lib/server/site";
import { timeResolved } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import {
  clearEmulatorBeforeEach,
  clearFirestore,
  EMULATOR_PROJECT_ID,
  emulatorContents,
  readRepoFile,
  TEST_ENV,
} from "./helpers";
import { findClosedPort } from "./unreachable-auth";

// Task 47: POST /api/chat end to end (requirement 13.5, 13.9 to 13.11, 13.13,
// 13.14, 14.4, 14.5; [turunan] T51) against the Firestore emulator and a
// stand-in kost-ml on 127.0.0.1. Every room here is made up.

const fakes = vi.hoisted(() => ({
  db: null as Firestore | null,
  transactions: [] as Promise<unknown>[],
  quotaError: null as unknown,
  roomsError: null as unknown,
  siteError: null as unknown,
  requestError: null as unknown,
  profileError: null as unknown,
}));
vi.mock("@/lib/server/kost-profile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/kost-profile")>();
  return {
    ...actual,
    getKostProfile: async () => {
      if (fakes.profileError) throw fakes.profileError;
      return actual.getKostProfile();
    },
  };
});
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getDb: () => fakes.db ?? actual.getDb() };
});
vi.mock("@/lib/server/chat-quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/chat-quota")>();
  return {
    ...actual,
    consumeChatQuota: async (...args: Parameters<typeof actual.consumeChatQuota>) => {
      if (fakes.quotaError) throw fakes.quotaError;
      return actual.consumeChatQuota(...args);
    },
  };
});
vi.mock("@/lib/server/site", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/site")>();
  return {
    ...actual,
    getSiteInfo: () => {
      if (fakes.siteError) throw fakes.siteError;
      return actual.getSiteInfo();
    },
  };
});
vi.mock("@/lib/server/chat-request", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/chat-request")>();
  return {
    ...actual,
    readChatRequest: async (...args: Parameters<typeof actual.readChatRequest>) => {
      if (fakes.requestError) throw fakes.requestError;
      return actual.readChatRequest(...args);
    },
  };
});
vi.mock("@/lib/server/rooms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/rooms")>();
  return {
    ...actual,
    listPublicRooms: async () => {
      if (fakes.roomsError) throw fakes.roomsError;
      return actual.listPublicRooms();
    },
  };
});

// Markers that must never reach kost-ml or a log.
const MARK_VISITOR = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const MARK_MESSAGE = "Penanda-pesan-7f3a apakah kamar masih ada?";
const VISITOR_COOKIE = /^visitor=([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}); Max-Age=86400; Path=\/api\/chat; HttpOnly; Secure; SameSite=Lax$/;

// ---------------------------------------------------------------------------
// The stand-in kost-ml

type Received = { method: string; url: string; headers: IncomingHttpHeaders; body: string; dayCount: number };
type Answer = { status: number; body: string };

const ANSWER = {
  reply: "Kamar C-01 masih tersedia.",
  reply_type: "answer",
  fallback_reason: null,
  intent: "availability",
  confidence: 0.92,
  is_confident: true,
  room_codes: ["C-01", "C-03"],
  generated_by: "generative",
  model: "model-uji",
  answer_path: "retrieval",
};

const kostMl = {
  received: [] as Received[],
  answer: { status: 200, body: JSON.stringify(ANSWER) } as Answer,
};
let server: Server;
let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      // The day count as kost-ml sees it: the message is already counted
      // before kost-ml is called (13.5).
      void counts(MARK_VISITOR)
        .then((count) => count.day)
        .catch(() => -1)
        .then((dayCount) => {
          kostMl.received.push({
            method: request.method ?? "",
            url: request.url ?? "",
            headers: request.headers,
            body: Buffer.concat(chunks).toString("utf8"),
            dayCount,
          });
          response.writeHead(kostMl.answer.status, { "Content-Type": "application/json" });
          response.end(kostMl.answer.body);
        });
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("No port.");
  process.env.ML_BASE_URL = `http://127.0.0.1:${address.port}`;

  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "chat-route-unreachable");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${port}`;
  try {
    unreachableDb = getFirestore(unreachableApp);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  delete process.env.ML_BASE_URL;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await deleteApp(unreachableApp);
});

clearEmulatorBeforeEach();

beforeEach(() => {
  fakes.db = null;
  fakes.quotaError = null;
  fakes.roomsError = null;
  fakes.siteError = null;
  fakes.requestError = null;
  fakes.profileError = null;
  kostMl.received = [];
  kostMl.answer = { status: 200, body: JSON.stringify(ANSWER) };
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------
// Helpers

function chat(body: unknown, cookie?: string): Promise<Response> {
  return POST(
    new Request("https://kost.example.test/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie === undefined ? {} : { cookie }) },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function counts(visitorId: string): Promise<{ day: number; visitor: number }> {
  const day = wibDate();
  const [daySnap, visitorSnap] = await Promise.all([
    getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(day).get(),
    getDb().collection(CHAT_VISITOR_QUOTAS_COLLECTION).doc(`${visitorId}_${day}`).get(),
  ]);
  return { day: daySnap.data()?.count ?? 0, visitor: visitorSnap.data()?.count ?? 0 };
}

async function setCounts(visitorId: string, dayCount: number, visitorCount: number): Promise<void> {
  const day = wibDate();
  await getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(day).set({ count: dayCount });
  await getDb()
    .collection(CHAT_VISITOR_QUOTAS_COLLECTION)
    .doc(`${visitorId}_${day}`)
    .set({ count: visitorCount, day });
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

async function dataOf(response: Response): Promise<unknown> {
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("no-store");
  const body = (await response.json()) as { data?: unknown; error?: unknown };
  return body.data ?? body.error;
}

function newVisitorCookie(response: Response): string {
  const value = response.headers.get("set-cookie") ?? "";
  const match = VISITOR_COOKIE.exec(value);
  expect(match, value).not.toBeNull();
  return match![1];
}

function logLines(spies: { mock: { calls: unknown[][] } }[]): string {
  return spies.flatMap((spy) => spy.mock.calls.map((call) => call.map(String).join(" "))).join("\n");
}

function spyLogs() {
  return [
    vi.spyOn(console, "error").mockImplementation(() => undefined),
    vi.spyOn(console, "warn").mockImplementation(() => undefined),
    vi.spyOn(console, "log").mockImplementation(() => undefined),
    vi.spyOn(console, "info").mockImplementation(() => undefined),
  ];
}

const HISTORY = [
  { role: "user", content: "Halo" },
  { role: "assistant", content: "Halo, ada yang bisa dibantu?" },
];

// ---------------------------------------------------------------------------

describe("a counted message goes to kost-ml (13.5, 13.14)", () => {
  it("sends only public rooms whose data is not simulated, and nothing about the visitor", async () => {
    await makeRoom("C-01");
    await makeRoom("C-02", { draft: true });
    await makeRoom("C-03", { simulated: true });

    const response = await chat({ message: `  ${MARK_MESSAGE}  `, history: HISTORY }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    // room_codes keeps only codes that were sent; C-03 was not.
    expect(await dataOf(response)).toEqual({
      reply: ANSWER.reply,
      reply_type: "answer",
      fallback_reason: null,
      intent: "availability",
      room_codes: ["C-01"],
      suggest_contact: false,
      // The stand-in answers as a kost-ml before contract 0.11: no suggestions.
      suggestions: [],
      // Contract 0.15: a map link only for a location reply.
      maps_url: null,
      // Contract 0.16: a kost-ml that does not send partial is read as false.
      partial: false,
    });

    expect(kostMl.received).toHaveLength(1);
    const [received] = kostMl.received;
    expect(received.method).toBe("POST");
    expect(received.url).toBe("/chat");
    // http: no ID token (14.6), and no cookie or visitor header of any kind.
    expect(received.headers.authorization).toBeUndefined();
    expect(received.headers.cookie).toBeUndefined();
    expect(JSON.stringify(received.headers)).not.toContain(MARK_VISITOR);

    const sent = JSON.parse(received.body) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["history", "message", "rooms", "site"]);
    expect(sent.message).toBe(MARK_MESSAGE);
    expect(sent.history).toEqual(HISTORY);
    expect(sent.site).toEqual({ name: KOST_NAME, address: TEST_ENV.KOST_ADDRESS });
    const rooms = sent.rooms as Record<string, unknown>[];
    expect(rooms.map((room) => room.code)).toEqual(["C-01"]);
    expect(Object.keys(rooms[0]).sort()).toEqual([
      // Contract 0.20 (catalog-reach R5.2): the date in effect, null otherwise.
      "available_from",
      "code",
      "facilities",
      "has_ac",
      "house_location",
      "is_status_simulated",
      // Contract 0.18: the room size, null when not recorded.
      "length_m",
      "monthly_price",
      "name",
      "room_type",
      "status",
      "status_updated_at",
      "width_m",
    ]);
    expect(received.body).not.toContain(MARK_VISITOR);
    expect(received.body).not.toContain("C-02");
    expect(received.body).not.toContain("C-03");

    // Spec 11 R7: metadata-only record written to chatEvents without message, reply, or visitor ID.
    const eventsSnap = await getDb().collection(CHAT_EVENTS_COLLECTION).get();
    expect(eventsSnap.size).toBe(1);
    const eventDoc = eventsSnap.docs[0].data();
    expect(Object.keys(eventDoc).sort()).toEqual([
      "answerPath",
      "createdAt",
      "day",
      "fallbackReason",
      "generatedBy",
      "intent",
      "isConfident",
      "nearestTopic",
      "partial",
      "replyType",
      "roomCodesCount",
    ]);
    expect(eventDoc).toMatchObject({
      day: wibDate(),
      intent: "availability",
      isConfident: true,
      generatedBy: "generative",
      fallbackReason: null,
      roomCodesCount: 1,
      answerPath: "retrieval",
      replyType: "answer",
      // Contract 0.16: a kost-ml that sends no partial is recorded as a full answer.
      partial: false,
    });
    const serializedEvent = JSON.stringify(eventDoc);
    expect(serializedEvent).not.toContain(MARK_MESSAGE);
    expect(serializedEvent).not.toContain(MARK_VISITOR);
    expect(serializedEvent).not.toContain(ANSWER.reply);
  });

  it("counts the message before kost-ml is called", async () => {
    const response = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    expect(kostMl.received).toHaveLength(1);
    expect(kostMl.received[0].dayCount).toBe(1);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
  });

  it("sends an empty room list when there is no public room", async () => {
    const response = await chat({ message: "Ada kamar kosong?" });
    expect(response.status).toBe(200);
    expect(JSON.parse(kostMl.received[0].body).rooms).toEqual([]);
  });
});

// chatbot-rag R1.3 and R4.2: the kost profile joins the knowledge base, and
// the answer path goes into chatEvents.
describe("kost profile and answer path (chatbot-rag)", () => {
  it("sends three profile fields as labels, never electricity or updatedAt", async () => {
    await saveKostProfile({
      gender: "putra",
      electricityIncluded: "termasuk",
      sharedFacilities: ["motorcycle_parking", "cctv"],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.5,
    });
    const response = await chat({ message: "Parkir motor ada?" });
    expect(response.status).toBe(200);
    const sent = JSON.parse(kostMl.received[0].body) as Record<string, unknown>;
    expect(Object.keys(sent).sort()).toEqual(["history", "message", "profile", "rooms", "site"]);
    expect(sent.profile).toEqual({
      gender: "putra",
      shared_facilities: ["Parkir motor", "CCTV"],
      nearest_campus: "UPN Veteran",
      distance_km: 1.5,
    });
    expect(kostMl.received[0].body).not.toMatch(/electricity|termasuk|updatedAt/);
  });

  it("goes on without the profile when it cannot be read, and logs only the kind", async () => {
    const spies = spyLogs();
    fakes.profileError = new Error(`rahasia ${MARK_MESSAGE}`);
    const response = await chat({ message: "Parkir motor ada?" });
    expect(response.status).toBe(200);
    expect(JSON.parse(kostMl.received[0].body)).not.toHaveProperty("profile");
    const logged = logLines(spies);
    expect(logged).toContain("Chat kost profile not read (unexpected).");
    expect(logged).not.toContain(MARK_MESSAGE);
  });

  it("records answerPath fallback when kost-ml cannot be reached, and null when kost-ml sends none", async () => {
    spyLogs();
    kostMl.answer = { status: 500, body: "{}" };
    await chat({ message: "Ada kamar kosong?" });
    const withoutPath: Record<string, unknown> = { ...ANSWER };
    delete withoutPath.answer_path;
    kostMl.answer = { status: 200, body: JSON.stringify(withoutPath) };
    await chat({ message: "Ada kamar kosong?" });
    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events.map((event) => [event.generatedBy, event.answerPath]).sort()).toEqual([
      ["generative", null],
      ["web_fallback", "fallback"],
    ]);
  });
});

// Spec chatbot-conversation (contract 0.11): suggestions go to the widget,
// only the reply type goes into chatEvents, and the history is never stored.
describe("contract 0.11 reply types and suggestions (chatbot-conversation R4, R5.2, R7.2)", () => {
  it("passes on the reply type and suggestions, and stores only replyType, never the history", async () => {
    const historyMark = "Penanda-riwayat-5c2e harga kamar berapa?";
    kostMl.answer = {
      status: 200,
      body: JSON.stringify({
        ...ANSWER,
        reply: "Halo kak! Aku asisten Kost Umik Susi.",
        reply_type: "greeting",
        intent: "ambiguous_or_general",
        confidence: null,
        is_confident: false,
        room_codes: [],
        generated_by: "static_faq",
        model: null,
        answer_path: "fallback",
        suggestions: ["Kamar yang tersedia", "Boleh bawa hewan?"],
      }),
    };
    const response = await chat({
      message: "halo",
      history: [
        { role: "user", content: historyMark },
        { role: "assistant", content: "Jawaban sebelumnya." },
      ],
    });
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toMatchObject({
      reply_type: "greeting",
      fallback_reason: null,
      suggest_contact: false,
      suggestions: ["Kamar yang tersedia", "Boleh bawa hewan?"],
    });
    expect(JSON.parse(kostMl.received[0].body).history).toHaveLength(2);
    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events).toHaveLength(1);
    expect(events[0].replyType).toBe("greeting");
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain(historyMark);
    expect(serialized).not.toContain("Jawaban sebelumnya.");
    expect(serialized).not.toContain("Kamar yang tersedia");
  });

  it("maps a kost-ml before 0.11 (rollback) and stores the mapped reply type", async () => {
    kostMl.answer = {
      status: 200,
      body: JSON.stringify({ ...ANSWER, reply_type: "fallback", fallback_reason: "out_of_scope", room_codes: [], generated_by: "static_faq", model: null }),
    };
    const response = await chat({ message: "resep nasi goreng dong" });
    expect(await dataOf(response)).toMatchObject({ reply_type: "out_of_scope", suggest_contact: false, suggestions: [] });
    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events[0].replyType).toBe("out_of_scope");
  });

  // Contract 0.15 (chatbot-conversation R14): kost-web writes the address from
  // its configuration; chatEvents and the log keep only the type.
  it("writes the location reply from the configuration and never stores or logs the address", async () => {
    const spies = spyLogs();
    await saveKostProfile({
      gender: "putra",
      electricityIncluded: "termasuk",
      sharedFacilities: [],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.5,
    });
    kostMl.answer = {
      status: 200,
      body: JSON.stringify({
        ...ANSWER,
        reply: "Alamat dan peta kost ada di bawah ini, kak.",
        reply_type: "location",
        fallback_reason: null,
        intent: "location_and_contact",
        confidence: null,
        is_confident: false,
        room_codes: [],
        generated_by: "static_faq",
        model: null,
        answer_path: "fallback",
        suggestions: ["Harga kamar AC"],
      }),
    };
    const response = await chat({ message: "kostnya dimana" });
    expect(response.status).toBe(200);
    // TEST_ENV sets no map link and no map point: the address without a map button (R14.5).
    expect(await dataOf(response)).toEqual({
      reply: `${KOST_NAME} beralamat di ${TEST_ENV.KOST_ADDRESS}. Kampus terdekat yang tercatat: UPN Veteran, sekitar 1,5 km. Ada lagi yang ingin kakak tanyakan?`,
      reply_type: "location",
      fallback_reason: null,
      intent: "location_and_contact",
      room_codes: [],
      suggest_contact: false,
      suggestions: ["Harga kamar AC"],
      maps_url: null,
      partial: false,
    });
    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events).toHaveLength(1);
    expect(events[0].replyType).toBe("location");
    expect(JSON.stringify(events)).not.toContain(TEST_ENV.KOST_ADDRESS);
    expect(logLines(spies)).not.toContain(TEST_ENV.KOST_ADDRESS);
    // owner-insights R4.3: the stored answer has the address masked.
    const answers = (await getDb().collection(CHAT_ANSWERS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(answers).toHaveLength(1);
    expect(answers[0].text).toBe(
      `${KOST_NAME} beralamat di [alamat]. Kampus terdekat yang tercatat: UPN Veteran, sekitar 1,5 km. Ada lagi yang ingin kakak tanyakan?`,
    );
    expect(answers[0].replyType).toBe("location");
  });

  // owner-insights R3.3, R4.1 to R4.6 (contract 0.22).
  it("stores the masked answer, never the question, and the nearest topic in chatEvents", async () => {
    kostMl.answer = {
      status: 200,
      body: JSON.stringify({
        ...ANSWER,
        reply: "Boleh, hubungi 0812-0000-1111 atau pengelola@contoh.test. Kamar C-01 Rp750.000.",
        nearest_topic: "faq:hewan",
        source_ids: ["C-01", "faq-01", "bad id"],
      }),
    };
    const response = await chat({ message: MARK_MESSAGE }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    const body = await dataOf(response);
    expect(body).not.toHaveProperty("nearest_topic");
    expect(body).not.toHaveProperty("source_ids");

    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events).toHaveLength(1);
    expect(events[0].nearestTopic).toBe("faq:hewan");

    const snap = await getDb().collection(CHAT_ANSWERS_COLLECTION).get();
    expect(snap.size).toBe(1);
    const doc = snap.docs[0].data();
    expect(Object.keys(doc).sort()).toEqual([
      "answerPath",
      "createdAt",
      "day",
      "expiresAt",
      "replyType",
      "sourceIds",
      "text",
    ]);
    expect(doc).toMatchObject({
      text: "Boleh, hubungi [disamarkan] atau [disamarkan]. Kamar C-01 Rp750.000.",
      replyType: "answer",
      answerPath: "retrieval",
      // No FAQ was sent in this test, so faq-01 has no document to point at.
      sourceIds: ["C-01"],
      day: wibDate(),
    });
    const created = doc.createdAt.toDate().getTime();
    const expires = doc.expiresAt.toDate().getTime();
    expect(Math.round((expires - created) / 86_400_000)).toBe(90);
    const serialized = JSON.stringify(doc);
    expect(serialized).not.toContain(MARK_MESSAGE);
    expect(serialized).not.toContain(MARK_VISITOR);
  });

  it("stores the fallback answer when kost-ml is down, without a nearest topic", async () => {
    kostMl.answer = { status: 500, body: "{}" };
    const response = await chat({ message: "Ada kamar kosong?" });
    expect(response.status).toBe(200);
    const answers = (await getDb().collection(CHAT_ANSWERS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(answers).toHaveLength(1);
    expect(answers[0]).toMatchObject({ answerPath: "fallback", sourceIds: [] });
    const events = (await getDb().collection(CHAT_EVENTS_COLLECTION).get()).docs.map((doc) => doc.data());
    expect(events[0].nearestTopic).toBeNull();
  });

  it("leaves every other reply without a map link", async () => {
    const response = await chat({ message: "Ada kamar kosong?" });
    expect(await dataOf(response)).toMatchObject({ reply_type: ANSWER.reply_type, maps_url: null });
  });

  it("refuses more than 6 history entries with 422, not counted and without kost-ml (R5.1)", async () => {
    const history = Array.from({ length: 7 }, (_, index) => ({ role: "user", content: `pertanyaan ${index}` }));
    const response = await chat({ message: "halo", history });
    expect(response.status).toBe(422);
    expect(kostMl.received).toHaveLength(0);
  });
});

describe("the visitor cookie (13.4, [turunan] T51)", () => {
  it("is set for a new visitor and kept afterwards", async () => {
    const first = await chat({ message: "Ada kamar kosong?" });
    expect(first.status).toBe(200);
    const id = newVisitorCookie(first);

    const second = await chat({ message: "Berapa harganya?" }, `visitor=${id}`);
    expect(second.status).toBe(200);
    expect(second.headers.get("set-cookie")).toBeNull();
    expect(await counts(id)).toEqual({ day: 2, visitor: 2 });
  });

  it.each([
    ["400", "{not json"],
    ["422", { message: "   " }],
  ])("is not set on a %s, and nothing is counted (13.10)", async (_status, body) => {
    const response = await chat(body);
    expect([400, 422]).toContain(response.status);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(kostMl.received).toHaveLength(0);
    expect((await emulatorContents()).documents).toEqual({});
  });
});

describe("a limit that is reached never reaches kost-ml (13.6 to 13.9)", () => {
  it("answers 429 RATE_LIMITED for a visitor at the limit", async () => {
    await setCounts(MARK_VISITOR, 5, CHAT_VISITOR_DAILY_LIMIT);
    const response = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(429);
    expect(await dataOf(response)).toEqual({ code: "RATE_LIMITED", message: RATE_LIMITED_MESSAGE });
    expect(kostMl.received).toHaveLength(0);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 5, visitor: CHAT_VISITOR_DAILY_LIMIT });
  });

  it("answers 429 CHAT_DAILY_LIMIT_REACHED for a full day, with the cookie of a new visitor", async () => {
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT, 0);
    const response = await chat({ message: "Ada kamar kosong?" });
    expect(response.status).toBe(429);
    expect(await dataOf(response)).toEqual({ code: "CHAT_DAILY_LIMIT_REACHED", message: CHAT_DAILY_LIMIT_MESSAGE });
    newVisitorCookie(response);
    expect(kostMl.received).toHaveLength(0);
    expect((await counts(MARK_VISITOR)).day).toBe(CHAT_DAILY_LIMIT);
  });

  it("answers the 100th message of a visitor and refuses the 101st", async () => {
    await setCounts(MARK_VISITOR, 5, CHAT_VISITOR_DAILY_LIMIT - 1);
    const last = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(last.status).toBe(200);
    expect(kostMl.received).toHaveLength(1);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 6, visitor: 100 });

    const next = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(next.status).toBe(429);
    expect(await dataOf(next)).toEqual({ code: "RATE_LIMITED", message: RATE_LIMITED_MESSAGE });
    expect(kostMl.received).toHaveLength(1);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 6, visitor: 100 });
  });

  it("answers the 2,000th message of the day and refuses the next", async () => {
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT - 1, 0);
    const last = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(last.status).toBe(200);
    expect(kostMl.received).toHaveLength(1);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 2000, visitor: 1 });

    const next = await chat({ message: "Ada kamar kosong?" });
    expect(next.status).toBe(429);
    expect(await dataOf(next)).toEqual({ code: "CHAT_DAILY_LIMIT_REACHED", message: CHAT_DAILY_LIMIT_MESSAGE });
    expect(kostMl.received).toHaveLength(1);
    expect((await counts(MARK_VISITOR)).day).toBe(2000);
  });
});

describe("a quota that cannot be checked gives the fallback without kost-ml (13.13)", () => {
  it.each([
    ["SERVICE_UNAVAILABLE", new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE)],
    ["a raw error", Object.assign(new Error("13 INTERNAL: stand-in"), { code: 13 })],
  ])("answers 200 no_data for %s, with the cookie of a new visitor", async (_name, error) => {
    const logs = spyLogs();
    fakes.quotaError = error;
    const response = await chat({ message: MARK_MESSAGE });
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    // The count may still commit after a deadline, so the visitor keeps the
    // ID it belongs to ([turunan] T51).
    const id = newVisitorCookie(response);
    expect(kostMl.received).toHaveLength(0);
    const lines = logLines(logs);
    expect(lines).toContain("Chat quota not checked");
    expect(lines).not.toContain(id);
    expect(lines).not.toContain(MARK_MESSAGE);
  });

  it("answers 200 no_data at the short write deadline when Firestore is out of reach", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fakes.db = unreachableDb;
    const { value: response, ms } = await timeResolved(() =>
      withShortDeadlines(() => chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`)),
    );
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    expect(kostMl.received).toHaveLength(0);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
  });

  it("answers 200 no_data when the rooms cannot be read, and the message stays counted", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    fakes.roomsError = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    const response = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    expect(kostMl.received).toHaveLength(0);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
  });
});

// Errors whose message holds the markers, so a log that printed the error
// itself would show them.
const markedError = () => Object.assign(new Error(`13 INTERNAL: ${MARK_VISITOR} ${MARK_MESSAGE}`), { code: 13 });

function expectCleanLog(lines: string): void {
  expect(lines).not.toContain(MARK_VISITOR);
  expect(lines).not.toContain(MARK_MESSAGE);
  expect(lines).not.toContain("visitor=");
  expect(lines).not.toContain("13 INTERNAL");
}

describe("an unexpected failure is the fallback, logged as unexpected (T51)", () => {
  it("logs SERVICE_UNAVAILABLE of the quota with its code", async () => {
    const logs = spyLogs();
    fakes.quotaError = new AppError("SERVICE_UNAVAILABLE", `${FIRESTORE_UNAVAILABLE_MESSAGE} ${MARK_VISITOR}`);
    await chat({ message: MARK_MESSAGE });
    const lines = logLines(logs);
    expect(lines).toBe("Chat quota not checked (SERVICE_UNAVAILABLE).");
    expectCleanLog(lines);
  });

  it.each([
    ["a raw error", markedError],
    ["an AppError of another code", () => new AppError("NOT_FOUND", `${MARK_VISITOR} ${MARK_MESSAGE}`)],
    ["a thrown string", () => `${MARK_VISITOR} ${MARK_MESSAGE}`],
  ])("logs %s of the quota as unexpected, and answers no_data with the cookie", async (_name, error) => {
    const logs = spyLogs();
    fakes.quotaError = error();
    const response = await chat({ message: MARK_MESSAGE });
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    newVisitorCookie(response);
    expect(kostMl.received).toHaveLength(0);
    const lines = logLines(logs);
    expect(lines).toBe("Chat quota not checked (unexpected).");
    expectCleanLog(lines);
  });

  it("logs rooms that cannot be read for an unexpected reason as unexpected", async () => {
    const logs = spyLogs();
    fakes.roomsError = markedError();
    const response = await chat({ message: MARK_MESSAGE }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    expect(kostMl.received).toHaveLength(0);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
    const lines = logLines(logs);
    expect(lines).toBe("Chat rooms not read (unexpected).");
    expectCleanLog(lines);
  });

  it("answers ml_unavailable when the step before kost-ml fails, without calling kost-ml", async () => {
    const logs = spyLogs();
    fakes.siteError = markedError();
    const response = await chat({ message: MARK_MESSAGE });
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("ml_unavailable"));
    const id = newVisitorCookie(response);
    expect(kostMl.received).toHaveLength(0);
    expect(await counts(id)).toEqual({ day: 1, visitor: 1 });
    const lines = logLines(logs);
    expect(lines).toBe("Chat reply not asked (unexpected).");
    expectCleanLog(lines);
  });

  it("answers no_data without counting or a cookie when reading the request fails unexpectedly", async () => {
    const logs = spyLogs();
    fakes.requestError = markedError();
    const response = await chat({ message: MARK_MESSAGE });
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("no_data"));
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(kostMl.received).toHaveLength(0);
    expect((await emulatorContents()).documents).toEqual({});
    const lines = logLines(logs);
    expect(lines).toBe("Chat request not read (unexpected).");
    expectCleanLog(lines);
  });
});

describe("kost-ml in trouble gives the fallback, and the message is counted (13.10, 14.4)", () => {
  it.each([
    ["a 500", { status: 500, body: "{}" }],
    ["an unknown shape", { status: 200, body: JSON.stringify({ reply: "hai" }) }],
  ])("answers 200 ml_unavailable for %s", async (_name, answer) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    kostMl.answer = answer;
    const response = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
    expect(response.status).toBe(200);
    expect(await dataOf(response)).toEqual(fallbackReply("ml_unavailable"));
    expect(kostMl.received).toHaveLength(1);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
  });

  it("answers 200 ml_unavailable when kost-ml cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const saved = process.env.ML_BASE_URL;
    process.env.ML_BASE_URL = `http://127.0.0.1:${await findClosedPort()}`;
    try {
      const response = await chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`);
      expect(response.status).toBe(200);
      expect(await dataOf(response)).toEqual(fallbackReply("ml_unavailable"));
    } finally {
      process.env.ML_BASE_URL = saved;
    }
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
  });
});

describe("the route never answers 501 (task 47 removes the answer of task 44)", () => {
  it("has no 501 in its source", () => {
    expect(readRepoFile("web/app/api/chat/route.ts")).not.toMatch(/\b501\b/);
  });

  it("answers every kind of request with something other than 501", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await makeRoom("C-01");
    const statuses: number[] = [];
    const record = async (call: () => Promise<Response>) => {
      const response = await call();
      statuses.push(response.status);
      await response.body?.cancel();
    };
    await record(() => chat({ message: "Ada kamar kosong?" }));
    await record(() => chat({ message: "Ada kamar kosong?", history: HISTORY }, `visitor=${MARK_VISITOR}`));
    await record(() => chat("{not json"));
    await record(() => chat({ message: "" }));
    await record(() => chat({ message: "a".repeat(501) }));
    await record(() => chat({ message: "hai", extra: true }));
    kostMl.answer = { status: 503, body: "" };
    await record(() => chat({ message: "Ada kamar kosong?" }));
    kostMl.answer = { status: 200, body: JSON.stringify(ANSWER) };
    fakes.quotaError = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    await record(() => chat({ message: "Ada kamar kosong?" }));
    fakes.quotaError = null;
    fakes.roomsError = new Error("stand-in");
    await record(() => chat({ message: "Ada kamar kosong?" }));
    fakes.roomsError = null;
    fakes.siteError = new Error("stand-in");
    await record(() => chat({ message: "Ada kamar kosong?" }));
    fakes.siteError = null;
    fakes.requestError = new Error("stand-in");
    await record(() => chat({ message: "Ada kamar kosong?" }));
    fakes.requestError = null;
    await setCounts(MARK_VISITOR, 10, CHAT_VISITOR_DAILY_LIMIT);
    await record(() => chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`));

    expect(statuses).toEqual([200, 200, 400, 422, 422, 422, 200, 200, 200, 200, 200, 429]);
    expect(statuses).not.toContain(501);
  });
});

describe("no visitor ID or message in a log", () => {
  it("logs only the kind of failure", async () => {
    const logs = spyLogs();
    await chat({ message: MARK_MESSAGE }, `visitor=${MARK_VISITOR}`);
    kostMl.answer = { status: 500, body: MARK_MESSAGE };
    await chat({ message: MARK_MESSAGE }, `visitor=${MARK_VISITOR}`);
    fakes.roomsError = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    await chat({ message: MARK_MESSAGE }, `visitor=${MARK_VISITOR}`);
    const lines = logLines(logs);
    expect(lines).toContain("kost-ml call failed (status).");
    expect(lines).toContain("Chat rooms not read (SERVICE_UNAVAILABLE).");
    expect(lines).not.toContain(MARK_VISITOR);
    expect(lines).not.toContain(MARK_MESSAGE);
  });
});

// The write deadline does not cancel a transaction (design.md Risks), so
// these tests keep every transaction and wait for all of them before they
// check, and before the next test clears the emulator, as in
// chat-quota.test.ts.
function trackingDb(): Firestore {
  const real = getDb();
  return new Proxy(real, {
    get(target, property) {
      if (property === "runTransaction") {
        return (...args: Parameters<Firestore["runTransaction"]>) => {
          const transaction = target.runTransaction(...args);
          fakes.transactions.push(transaction);
          return transaction;
        };
      }
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

async function settleTransactions(): Promise<void> {
  while (fakes.transactions.length > 0) {
    await Promise.allSettled(fakes.transactions.splice(0));
  }
}

async function clearWhenUnlocked(): Promise<void> {
  const started = Date.now();
  for (;;) {
    try {
      await clearFirestore();
      return;
    } catch (error) {
      if (!String(error).includes("HTTP 409") || Date.now() - started > 10_000) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

describe("requests at the same time (13.11)", () => {
  beforeEach(() => {
    fakes.db = trackingDb();
  });

  afterEach(async () => {
    await settleTransactions();
    fakes.db = null;
    await clearWhenUnlocked();
  });

  it(
    "calls kost-ml at most 20 times for 25 messages of one visitor",
    async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      // 20 messages left for the visitor, as many as before the limits rose.
      const start = CHAT_VISITOR_DAILY_LIMIT - 20;
      await setCounts(MARK_VISITOR, start, start);
      const responses = await Promise.all(
        Array.from({ length: 25 }, () => chat({ message: "Ada kamar kosong?" }, `visitor=${MARK_VISITOR}`)),
      );
      const answers = await Promise.all(
        responses.map(async (response) => ({ status: response.status, data: await dataOf(response) })),
      );
      await settleTransactions();

      const answered = answers.filter((answer) => (answer.data as { reply_type?: string }).reply_type === "answer");
      const noData = answers.filter((answer) => (answer.data as { fallback_reason?: string }).fallback_reason === "no_data");
      const limited = answers.filter((answer) => answer.status === 429);
      expect(answered.length + noData.length + limited.length).toBe(25);
      expect(answered.length).toBeGreaterThan(0);
      expect(kostMl.received).toHaveLength(answered.length);
      expect(kostMl.received.length).toBeLessThanOrEqual(20);
      for (const answer of limited) expect((answer.data as { code: string }).code).toBe("RATE_LIMITED");

      const count = await counts(MARK_VISITOR);
      expect(count.day).toBe(count.visitor);
      expect(count.visitor).toBeLessThanOrEqual(CHAT_VISITOR_DAILY_LIMIT);
      expect(count.visitor - start).toBeGreaterThanOrEqual(answered.length);
      // A no_data answer after a deadline may still have been counted.
      expect(count.visitor - start - answered.length).toBeLessThanOrEqual(noData.length);
    },
    90_000,
  );
});
