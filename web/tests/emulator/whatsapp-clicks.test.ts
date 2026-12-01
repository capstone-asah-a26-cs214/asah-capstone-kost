import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/whatsapp-clicks/route";
import { wibDate } from "@/lib/server/day";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FIRESTORE_READ_TIMEOUT_MS, FIRESTORE_WRITE_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { createRoom, deactivateRoom, updateRoom } from "@/lib/server/rooms";
import {
  MAX_CLICK_BODY_BYTES,
  recordWhatsappClick,
  WHATSAPP_CLICK_DAYS_COLLECTION,
} from "@/lib/server/whatsapp-clicks";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID, emulatorContents } from "./helpers";
import { authAt, deleteAuthApps, findClosedPort } from "./unreachable-auth";

// Task 42: POST /api/whatsapp-clicks and recordWhatsappClick (requirement
// 15) against the Firestore and Authentication emulators. Every room here is
// made up.

// Admin Auth uses are counted and can point at an Authentication that cannot
// be reached; Firestore can point at a closed port; the click write can be
// made to fail.
const fakes = vi.hoisted(() => ({
  authCalls: 0,
  auth: null as Auth | null,
  db: null as Firestore | null,
  recordError: null as Error | null,
}));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getAdminAuth: () => {
      fakes.authCalls += 1;
      return fakes.auth ?? actual.getAdminAuth();
    },
    getDb: () => fakes.db ?? actual.getDb(),
  };
});
vi.mock("@/lib/server/whatsapp-clicks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/whatsapp-clicks")>();
  return {
    ...actual,
    recordWhatsappClick: async (...args: Parameters<typeof actual.recordWhatsappClick>) => {
      if (fakes.recordError) throw fakes.recordError;
      return actual.recordWhatsappClick(...args);
    },
  };
});

const HOST = "kost.example.test";
const URL_OF_ROUTE = `https://${HOST}/api/whatsapp-clicks`;
const SAME_ORIGIN = `https://${HOST}`;

let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "clicks-unreachable-firestore");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${port}`;
  try {
    unreachableDb = getFirestore(unreachableApp);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  await deleteApp(unreachableApp);
  await deleteAuthApps();
});

clearEmulatorBeforeEach();

let adminCookie = "";
let notAdminCookie = "";

beforeEach(async () => {
  fakes.auth = null;
  fakes.db = null;
  fakes.recordError = null;
  adminCookie = await sessionCookieFor(await createTestAccount({ admin: true }));
  notAdminCookie = await sessionCookieFor(await createTestAccount({ admin: false }));
  fakes.authCalls = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function makeRoom(code: string, state: "public" | "draft" | "inactive" = "public"): Promise<void> {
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
  if (state !== "draft") await updateRoom(code, { verificationStatus: "verified" });
  if (state === "inactive") await deactivateRoom(code);
}

type ClickOptions = { headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer> };

// A click as navigator.sendBeacon sends it: a string body, so the
// Content-Type is text/plain;charset=UTF-8.
function click(roomCode: unknown, options: ClickOptions = {}): Promise<Response> {
  const body = options.body ?? JSON.stringify({ room_code: roomCode });
  return POST(
    new Request(URL_OF_ROUTE, {
      method: "POST",
      headers: { host: HOST, origin: SAME_ORIGIN, "content-type": "text/plain;charset=UTF-8", ...options.headers },
      body,
    }),
  );
}

async function today(): Promise<Record<string, unknown> | undefined> {
  const snapshot = await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(wibDate()).get();
  return snapshot.data();
}

async function countOf(code: string, day = wibDate()): Promise<number> {
  const snapshot = await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(day).get();
  const counts = (snapshot.data()?.counts ?? {}) as Record<string, number>;
  return counts[code] ?? 0;
}

async function clickDays(): Promise<string[]> {
  const snapshot = await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).get();
  return snapshot.docs.map((doc) => doc.id).sort();
}

// Every answer is the same 204: status, headers, and an empty body (15.2).
async function answerOf(response: Response) {
  return {
    status: response.status,
    headers: [...response.headers.entries()].sort(),
    body: await response.text(),
  };
}

const EXPECTED_ANSWER = {
  status: 204,
  headers: [["cache-control", "no-store"]],
  body: "",
};

describe("a valid click is counted (15.1)", () => {
  it("adds one to counts.{code} of today's document, with updatedAt, and nothing else", async () => {
    await makeRoom("W-01");
    const before = Date.now();
    expect(await answerOf(await click("W-01"))).toEqual(EXPECTED_ANSWER);

    const data = await today();
    expect(Object.keys(data ?? {}).sort()).toEqual(["counts", "updatedAt"]);
    expect(data?.counts).toEqual({ "W-01": 1 });
    expect(data?.updatedAt).toBeInstanceOf(Timestamp);
    expect((data?.updatedAt as Timestamp).toMillis()).toBeGreaterThanOrEqual(before - 5_000);
    expect(await clickDays()).toEqual([wibDate()]);
  });

  it("tidies the code the way the repository does", async () => {
    await makeRoom("W-02");
    await click(" w-02 ");
    expect(await countOf("W-02")).toBe(1);
    expect(Object.keys((await today())?.counts as object)).toEqual(["W-02"]);
  });

  it("accepts application/json as well as the text/plain of sendBeacon", async () => {
    await makeRoom("W-03");
    await click("W-03", { headers: { "content-type": "application/json" } });
    await click("W-03", { headers: { "content-type": "text/plain;charset=UTF-8" } });
    expect(await countOf("W-03")).toBe(2);
  });

  it("counts a request without an Origin header and one whose Origin is the host", async () => {
    await makeRoom("W-04");
    const request = new Request(URL_OF_ROUTE, {
      method: "POST",
      headers: { host: HOST, "content-type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ room_code: "W-04" }),
    });
    expect(request.headers.has("origin")).toBe(false);
    await POST(request);
    await click("W-04", { headers: { origin: SAME_ORIGIN.toUpperCase() } });
    expect(await countOf("W-04")).toBe(2);
  });

  it("checks no session and calls no Authentication without a cookie, or with an empty one", async () => {
    await makeRoom("W-05");
    await click("W-05");
    await click("W-05", { headers: { cookie: "__session=" } });
    await click("W-05", { headers: { cookie: "other=1" } });
    expect(fakes.authCalls).toBe(0);
    expect(await countOf("W-05")).toBe(3);
  });

  it("counts a visitor whose cookie is not a manager session: an account without the claim, or a broken cookie", async () => {
    await makeRoom("W-06");
    await click("W-06", { headers: { cookie: `__session=${notAdminCookie}` } });
    await click("W-06", { headers: { cookie: "__session=rusak" } });
    expect(await countOf("W-06")).toBe(2);
  });
});

describe("clicks that are not counted, all with the same 204 (15.2 to 15.6, 15.15)", () => {
  const notCounted: Array<[string, () => Promise<Response>]> = [
    ["a body that is not JSON (15.3)", () => click(null, { body: "room_code=W-10" })],
    ["an empty body", () => click(null, { body: "" })],
    ["a body without room_code", () => click(null, { body: "{}" })],
    ["a body with a field the contract does not know", () => click(null, { body: '{"room_code":"W-10","ip":"1"}' })],
    ["a room_code that is a number", () => click(null, { body: '{"room_code":10}' })],
    ["a room_code that cannot be a code", () => click("W 10 !")],
    ["an array", () => click(null, { body: '["W-10"]' })],
    [
      "bytes that are not UTF-8",
      () => click(null, { body: new Uint8Array([0x7b, 0x22, 0xff, 0xfe, 0x22, 0x7d]) }),
    ],
    [
      `a body over ${MAX_CLICK_BODY_BYTES} bytes`,
      () => click(null, { body: JSON.stringify({ room_code: "W-10" }).padEnd(MAX_CLICK_BODY_BYTES + 1, " ") }),
    ],
    ["a room code nobody knows (15.4)", () => click("W-99")],
    ["a draft room (15.4)", () => click("W-11")],
    ["an inactive room (15.4)", () => click("W-12")],
    ["a valid manager session (15.5)", () => click("W-10", { headers: { cookie: `__session=${adminCookie}` } })],
    ["an Origin of another site (15.6)", () => click("W-10", { headers: { origin: "https://situs-lain.example.test" } })],
    ["Origin: null (15.6)", () => click("W-10", { headers: { origin: "null" } })],
    ["an Origin of the same name on another port", () => click("W-10", { headers: { origin: `${SAME_ORIGIN}:8443` } })],
    ["an Origin that is not a URL", () => click("W-10", { headers: { origin: "bukan url" } })],
  ];

  beforeEach(async () => {
    await makeRoom("W-10");
    await makeRoom("W-11", "draft");
    await makeRoom("W-12", "inactive");
    fakes.authCalls = 0;
  });

  it.each(notCounted)("does not count %s", async (_name, send) => {
    const before = await emulatorContents();
    expect(await answerOf(await send())).toEqual(EXPECTED_ANSWER);
    expect(await clickDays()).toEqual([]);
    expect(await emulatorContents()).toEqual(before);
  });

  it("does not count a click whose session cannot be checked (15.15), and keeps the cookie", async () => {
    fakes.auth = authAt(await findClosedPort());
    const response = await withShortDeadlines(() =>
      click("W-10", { headers: { cookie: `__session=${adminCookie}` } }),
    );
    expect(await answerOf(response)).toEqual(EXPECTED_ANSWER);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(fakes.authCalls).toBeGreaterThan(0);
    expect(await clickDays()).toEqual([]);
  });

  it("never removes a cookie, even one shown not to be valid", async () => {
    const response = await click("W-10", { headers: { cookie: "__session=rusak" } });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("does not look at the session of a click it would not count anyway", async () => {
    await click("W-11", { headers: { cookie: `__session=${adminCookie}` } });
    await click("W-10", { headers: { cookie: `__session=${adminCookie}`, origin: "null" } });
    await click(null, { body: "{}", headers: { cookie: `__session=${adminCookie}` } });
    expect(fakes.authCalls).toBe(0);
  });

  it("answers a counted click exactly as one that is not counted", async () => {
    const counted = await answerOf(await click("W-10"));
    const notCountedAnswers = await Promise.all(notCounted.map(async ([, send]) => answerOf(await send())));
    for (const answer of notCountedAnswers) expect(answer).toEqual(counted);
    expect(await countOf("W-10")).toBe(1);
  });
});

describe("Firestore out of reach (15.7)", () => {
  it("still answers 204 when the room cannot be read, at the read deadline", async () => {
    await makeRoom("W-20");
    fakes.db = unreachableDb;
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result, ms } = await timeCall(() => withShortDeadlines(() => click("W-20")));
    expect(result.status).toBe("fulfilled");
    expect(await answerOf((result as PromiseFulfilledResult<Response>).value)).toEqual(EXPECTED_ANSWER);
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
    expect(errors).toHaveBeenCalledWith("WhatsApp click not counted (SERVICE_UNAVAILABLE).");
    fakes.db = null;
    expect(await clickDays()).toEqual([]);
  });

  it("still answers 204 when the count cannot be written", async () => {
    await makeRoom("W-21");
    fakes.recordError = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await answerOf(await click("W-21"))).toEqual(EXPECTED_ANSWER);
    expect(errors).toHaveBeenCalledWith("WhatsApp click not counted (SERVICE_UNAVAILABLE).");
    expect(await clickDays()).toEqual([]);
  });

  it("lets recordWhatsappClick fail with SERVICE_UNAVAILABLE at the write deadline", async () => {
    fakes.db = unreachableDb;
    const { result, ms } = await timeCall(() => withShortDeadlines(() => recordWhatsappClick("W-22")));
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
  });
});

describe("every click counts once, atomically (15.8)", () => {
  it("counts 25 clicks sent together as exactly 25", async () => {
    await makeRoom("W-30");
    const answers = await Promise.all(Array.from({ length: 25 }, () => click("W-30")));
    expect(answers.map((answer) => answer.status)).toEqual(Array(25).fill(204));
    expect(await countOf("W-30")).toBe(25);
  });

  it("counts 10 clicks in a row from the same visitor as exactly 10", async () => {
    await makeRoom("W-31");
    const sameVisitor = {
      headers: { cookie: "visitor=11111111-2222-4333-8444-555555555555", "user-agent": "Pengunjung yang sama" },
    };
    for (let index = 0; index < 10; index += 1) await click("W-31", sameVisitor);
    expect(await countOf("W-31")).toBe(10);
  });

  it("keeps the counts of two rooms apart when their clicks arrive together", async () => {
    await makeRoom("W-32");
    await makeRoom("W-33");
    await Promise.all([
      ...Array.from({ length: 12 }, () => click("W-32")),
      ...Array.from({ length: 7 }, () => click("W-33")),
    ]);
    expect((await today())?.counts).toEqual({ "W-32": 12, "W-33": 7 });
  });
});

describe("nothing about the visitor is stored or logged (15.9)", () => {
  const MARK = "jejak-pengunjung-7f3a";
  const visitorHeaders = {
    "x-forwarded-for": `203.0.113.7, ${MARK}-ip`,
    "x-real-ip": `${MARK}-real-ip`,
    "user-agent": `Mozilla/5.0 ${MARK}-ua`,
    cookie: `visitor=${MARK}-cookie; __session=${MARK}-session`,
    referer: `https://${HOST}/kamar/W-40?${MARK}-ref`,
  };

  function spyOnLogs() {
    return (["log", "info", "warn", "error", "debug"] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => undefined),
    );
  }

  function logged(spies: ReturnType<typeof spyOnLogs>): string {
    return JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
  }

  it("stores only the code and the count of a click with visitor headers, and logs none of them", async () => {
    await makeRoom("W-40");
    const spies = spyOnLogs();
    await click("W-40", { headers: visitorHeaders });
    expect(await countOf("W-40")).toBe(1);
    const stored = JSON.stringify(await emulatorContents());
    expect(stored).not.toContain(MARK);
    expect(stored).not.toContain("203.0.113.7");
    expect(logged(spies)).not.toContain(MARK);
  });

  it("logs none of them when Firestore or Authentication fails", async () => {
    await makeRoom("W-41");
    const spies = spyOnLogs();

    fakes.recordError = new Error(`failure ${MARK}-message`);
    await click("W-41", { headers: visitorHeaders });
    fakes.recordError = null;

    fakes.auth = authAt(await findClosedPort());
    await withShortDeadlines(() => click("W-41", { headers: visitorHeaders }));
    fakes.auth = null;

    fakes.db = unreachableDb;
    await withShortDeadlines(() => click("W-41", { headers: visitorHeaders }));
    fakes.db = null;

    const text = logged(spies);
    expect(text).toContain("WhatsApp click not counted");
    expect(text).not.toContain(MARK);
    expect(text).not.toContain("203.0.113.7");
    expect(text).not.toContain("W-41");
    expect(JSON.stringify(await emulatorContents())).not.toContain(MARK);
  });
});

describe("days that have passed are never changed (15.10)", () => {
  it("leaves yesterday's document as it was", async () => {
    await makeRoom("W-50");
    const yesterday = wibDate(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const stored = { counts: { "W-50": 4 }, updatedAt: Timestamp.fromMillis(Date.parse(`${yesterday}T05:00:00Z`)) };
    await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(yesterday).set(stored);
    const before = (await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(yesterday).get()).data();

    await click("W-50");
    await click("W-50");

    const after = (await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc(yesterday).get()).data();
    expect(after).toEqual(before);
    expect(await countOf("W-50")).toBe(2);
  });

  it("puts a click at 16.59.59.999 UTC and one at 17.00.00 UTC into two days", async () => {
    await recordWhatsappClick("W-51", new Date("2026-11-21T16:59:59.999Z"));
    await recordWhatsappClick("W-51", new Date("2026-11-21T17:00:00.000Z"));
    expect(await clickDays()).toEqual(["2026-11-21", "2026-11-22"]);
    expect(await countOf("W-51", "2026-11-21")).toBe(1);
    expect(await countOf("W-51", "2026-11-22")).toBe(1);
  });
});

describe("optional source attribution on WhatsApp clicks (business-indicators R2.6; BI5)", () => {
  it("increments bySource.{source} in the same day document alongside counts.{code}", async () => {
    await makeRoom("W-60");
    await click(null, { body: JSON.stringify({ room_code: "W-60", source: "poster" }) });
    await click(null, { body: JSON.stringify({ room_code: "W-60", source: "poster" }) });
    await click(null, { body: JSON.stringify({ room_code: "W-60", source: "bagikan" }) });
    await click(null, { body: JSON.stringify({ room_code: "W-60", source: "tautan" }) });
    await click(null, { body: JSON.stringify({ room_code: "W-60", source: "langsung" }) });

    const data = await today();
    expect(data?.counts).toEqual({ "W-60": 5 });
    expect(data?.bySource).toEqual({ poster: 2, bagikan: 1, tautan: 1, langsung: 1 });
  });

  it("rejects unknown or retired source values without counting either counts or bySource", async () => {
    await makeRoom("W-61");
    for (const retired of ["instagram", "label"]) {
      const response = await click(null, {
        body: JSON.stringify({ room_code: "W-61", source: retired }),
      });
      expect(await answerOf(response)).toEqual(EXPECTED_ANSWER);
    }
    expect(await clickDays()).toEqual([]);
  });
});
