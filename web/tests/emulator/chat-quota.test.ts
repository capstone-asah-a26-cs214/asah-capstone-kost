import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_DAILY_LIMIT,
  CHAT_DAILY_LIMIT_MESSAGE,
  CHAT_QUOTA_DAYS_COLLECTION,
  CHAT_VISITOR_DAILY_LIMIT,
  CHAT_VISITOR_QUOTAS_COLLECTION,
  consumeChatQuota,
  RATE_LIMITED_MESSAGE,
  VISITOR_COOKIE_MAX_AGE_SECONDS,
  visitorCookieHeader,
  visitorOf,
} from "@/lib/server/chat-quota";
import { wibDate } from "@/lib/server/day";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FIRESTORE_WRITE_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach, clearFirestore, EMULATOR_PROJECT_ID, emulatorContents } from "./helpers";
import { findClosedPort } from "./unreachable-auth";

// Task 45: the chat-quota module (requirement 13.4 to 13.12, 13.15, 13.17)
// against the Firestore emulator.

const fakes = vi.hoisted(() => ({ db: null as Firestore | null, transactions: [] as Promise<unknown>[] }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getDb: () => fakes.db ?? actual.getDb() };
});

// A visitor ID used as a marker: it must never show up in a log.
const MARK_VISITOR = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const OTHER_VISITOR = "1a2b3c4d-5e6f-4a7b-9c8d-0e1f2a3b4c5d";

const NOW = new Date("2026-11-21T05:00:00.000Z");
const DAY = "2026-11-21";

let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "chat-quota-unreachable");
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
});

clearEmulatorBeforeEach();

beforeEach(() => {
  fakes.db = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function requestWith(cookie?: string): Request {
  return new Request("https://kost.example.test/api/chat", {
    method: "POST",
    headers: cookie === undefined ? {} : { cookie },
  });
}

async function counts(visitorId: string, day = DAY): Promise<{ day: number; visitor: number }> {
  const [daySnap, visitorSnap] = await Promise.all([
    getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(day).get(),
    getDb().collection(CHAT_VISITOR_QUOTAS_COLLECTION).doc(`${visitorId}_${day}`).get(),
  ]);
  return { day: daySnap.data()?.count ?? 0, visitor: visitorSnap.data()?.count ?? 0 };
}

async function setCounts(visitorId: string, dayCount: number, visitorCount: number): Promise<void> {
  await getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(DAY).set({ count: dayCount });
  await getDb()
    .collection(CHAT_VISITOR_QUOTAS_COLLECTION)
    .doc(`${visitorId}_${DAY}`)
    .set({ count: visitorCount, day: DAY });
}

// The write deadline only stops waiting: a transaction answered with
// SERVICE_UNAVAILABLE after 15 seconds goes on, and can still commit seconds
// later (design.md Risks, measured in the notes of task 46). The tests of
// requests at the same time use this database, which keeps every
// transaction of the Firestore client, so they can wait until all of them
// have ended before they check the counts and before the next test clears
// the emulator.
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

// The Firestore client rolls a refused transaction back without waiting for
// the emulator, which answers a clear with 409 while locks are still held.
// Only 409 is tried again, for up to 10 seconds.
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

async function refusal(call: Promise<unknown>): Promise<AppError> {
  const result = await call.then(
    () => null,
    (error: unknown) => error,
  );
  expect(result).toBeInstanceOf(AppError);
  return result as AppError;
}

describe("the visitor cookie (13.4)", () => {
  it("makes a new lowercase UUID version 4 when there is no cookie", () => {
    const visitor = visitorOf(requestWith());
    expect(visitor.isNew).toBe(true);
    expect(visitor.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(visitorOf(requestWith()).id).not.toBe(visitor.id);
  });

  it("keeps a valid cookie", () => {
    expect(visitorOf(requestWith(`visitor=${MARK_VISITOR}`))).toEqual({ id: MARK_VISITOR, isNew: false });
    expect(visitorOf(requestWith(`a=1; visitor=${MARK_VISITOR}; b=2`))).toEqual({
      id: MARK_VISITOR,
      isNew: false,
    });
  });

  it.each([
    ["upper case", MARK_VISITOR.toUpperCase()],
    ["version 1", "0b1c2d3e-4f50-1a6b-8c7d-9e0f1a2b3c4d"],
    ["a foreign variant", "0b1c2d3e-4f50-4a6b-cc7d-9e0f1a2b3c4d"],
    ["no hyphens", MARK_VISITOR.replaceAll("-", "")],
    ["a space inside", `${MARK_VISITOR.slice(0, 10)} ${MARK_VISITOR.slice(11)}`],
    ["one character more", `${MARK_VISITOR}0`],
    ["empty", ""],
    ["encoded", encodeURIComponent(`<${MARK_VISITOR}>`)],
  ])("makes a new ID for a cookie that is %s", (_name, value) => {
    const visitor = visitorOf(requestWith(`visitor=${value}`));
    expect(visitor.isNew).toBe(true);
    expect(visitor.id).not.toBe(value);
  });

  it("uses the first visitor cookie when there are two", () => {
    expect(visitorOf(requestWith(`visitor=${MARK_VISITOR}; visitor=${OTHER_VISITOR}`)).id).toBe(MARK_VISITOR);
    expect(visitorOf(requestWith(`visitor=bad; visitor=${OTHER_VISITOR}`)).isNew).toBe(true);
  });

  it("ignores a cookie of another name", () => {
    expect(visitorOf(requestWith(`xvisitor=${MARK_VISITOR}`)).isNew).toBe(true);
  });

  it("sets HttpOnly, Secure, SameSite=Lax, Path=/api/chat, and 24 hours", () => {
    expect(VISITOR_COOKIE_MAX_AGE_SECONDS).toBe(86_400);
    expect(visitorCookieHeader(MARK_VISITOR)).toBe(
      `visitor=${MARK_VISITOR}; Max-Age=86400; Path=/api/chat; HttpOnly; Secure; SameSite=Lax`,
    );
  });
});

describe("the limits (13.5 to 13.9, 13.17)", () => {
  it("keeps 100 per visitor and 2,000 for everyone", () => {
    expect(CHAT_VISITOR_DAILY_LIMIT).toBe(100);
    expect(CHAT_DAILY_LIMIT).toBe(2000);
  });

  it("adds one to both counts", async () => {
    await consumeChatQuota(MARK_VISITOR, NOW);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 1, visitor: 1 });
    await consumeChatQuota(MARK_VISITOR, NOW);
    await consumeChatQuota(OTHER_VISITOR, NOW);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 3, visitor: 2 });
    expect((await counts(OTHER_VISITOR)).visitor).toBe(1);
  });

  it("allows the 100th message of one visitor and refuses the 101st with RATE_LIMITED", async () => {
    const last = CHAT_VISITOR_DAILY_LIMIT;
    await setCounts(MARK_VISITOR, last - 1, last - 1);
    await consumeChatQuota(MARK_VISITOR, NOW);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 100, visitor: 100 });
    const error = await refusal(consumeChatQuota(MARK_VISITOR, NOW));
    expect(error.code).toBe("RATE_LIMITED");
    expect(error.message).toBe(RATE_LIMITED_MESSAGE);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 100, visitor: 100 });
    // Another visitor still gets through.
    await consumeChatQuota(OTHER_VISITOR, NOW);
    expect(await counts(OTHER_VISITOR)).toEqual({ day: 101, visitor: 1 });
  });

  it("refuses with CHAT_DAILY_LIMIT_REACHED once all visitors sent 2,000", async () => {
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT, 0);
    const error = await refusal(consumeChatQuota(MARK_VISITOR, NOW));
    expect(error.code).toBe("CHAT_DAILY_LIMIT_REACHED");
    expect(error.message).toBe(CHAT_DAILY_LIMIT_MESSAGE);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 2000, visitor: 0 });
  });

  it("allows the 2,000th message of the day and refuses the 2,001st", async () => {
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT - 1, 0);
    await consumeChatQuota(MARK_VISITOR, NOW);
    expect(await counts(MARK_VISITOR)).toEqual({ day: 2000, visitor: 1 });
    expect((await refusal(consumeChatQuota(OTHER_VISITOR, NOW))).code).toBe("CHAT_DAILY_LIMIT_REACHED");
    expect(await counts(OTHER_VISITOR)).toEqual({ day: 2000, visitor: 0 });
  });

  it("reports the daily limit when both are reached (13.17)", async () => {
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT, CHAT_VISITOR_DAILY_LIMIT);
    expect((await refusal(consumeChatQuota(MARK_VISITOR, NOW))).code).toBe("CHAT_DAILY_LIMIT_REACHED");
    expect(await counts(MARK_VISITOR)).toEqual({ day: CHAT_DAILY_LIMIT, visitor: CHAT_VISITOR_DAILY_LIMIT });
  });

  it("changes nothing when it refuses (13.9)", async () => {
    await setCounts(MARK_VISITOR, 30, CHAT_VISITOR_DAILY_LIMIT);
    const before = await emulatorContents();
    await refusal(consumeChatQuota(MARK_VISITOR, NOW));
    expect(await emulatorContents()).toEqual(before);
  });

  it("refuses an ID that is not a visitor ID before reaching Firestore", async () => {
    await expect(consumeChatQuota("not-an-id", NOW)).rejects.toThrow(RangeError);
    expect((await emulatorContents()).documents).toEqual({});
  });

  it("says which limit, when to try again, and the WhatsApp button (13.8)", () => {
    // The number comes from the constant, not from the text.
    expect(RATE_LIMITED_MESSAGE).toContain(`${CHAT_VISITOR_DAILY_LIMIT} pesan`);
    expect(RATE_LIMITED_MESSAGE).toMatch(/\b100 pesan/);
    expect(RATE_LIMITED_MESSAGE).toMatch(/setiap pengunjung/);
    expect(CHAT_DAILY_LIMIT_MESSAGE).toMatch(/semua pengunjung/);
    for (const message of [RATE_LIMITED_MESSAGE, CHAT_DAILY_LIMIT_MESSAGE]) {
      expect(message).toMatch(/00\.00 WIB/);
      expect(message).toMatch(/tombol WhatsApp/);
      expect(message).toMatch(/pengelola/);
    }
  });
});

// Codes of the refused calls, and how many were allowed.
function outcomes(results: PromiseSettledResult<void>[]): { allowed: number; codes: string[] } {
  const codes: string[] = [];
  for (const result of results) {
    if (result.status === "rejected") {
      expect(result.reason).toBeInstanceOf(AppError);
      codes.push((result.reason as AppError).code);
    }
  }
  return { allowed: results.length - codes.length, codes };
}

describe("requests at the same time (13.11)", () => {
  beforeEach(() => {
    fakes.db = trackingDb();
  });

  // No transaction of this test may still run when the next one starts.
  afterEach(async () => {
    await settleTransactions();
    await clearWhenUnlocked();
  });

  // A call past the 15-second write deadline is SERVICE_UNAVAILABLE, and its
  // transaction may still have counted the message; the limit holds anyway.
  // The visitor starts 20 messages below the limit, so 25 calls at the same
  // time meet the limit with as much contention as before the limits rose.
  it("lets at most the last 20 of 25 messages of one visitor through, and never counts past the limit", { timeout: 90_000 }, async () => {
    const start = CHAT_VISITOR_DAILY_LIMIT - 20;
    await setCounts(MARK_VISITOR, start, start);
    const results = await Promise.allSettled(
      Array.from({ length: 25 }, () => consumeChatQuota(MARK_VISITOR, NOW)),
    );
    const { allowed, codes } = outcomes(results);
    await settleTransactions();
    expect(allowed).toBeGreaterThan(0);
    expect(allowed).toBeLessThanOrEqual(20);
    for (const code of codes) expect(["RATE_LIMITED", "SERVICE_UNAVAILABLE"]).toContain(code);
    const { day, visitor } = await counts(MARK_VISITOR);
    expect(day).toBe(visitor);
    expect(visitor).toBeLessThanOrEqual(CHAT_VISITOR_DAILY_LIMIT);
    expect(visitor - start).toBeGreaterThanOrEqual(allowed);
    // Only a call without a sure answer may have counted without being allowed.
    expect(visitor - start - allowed).toBeLessThanOrEqual(codes.filter((code) => code === "SERVICE_UNAVAILABLE").length);
  });

  it("lets at most one of 10 visitors through when one message of the day is left", { timeout: 90_000 }, async () => {
    const start = CHAT_DAILY_LIMIT - 1;
    await getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(DAY).set({ count: start });
    const visitors = Array.from({ length: 10 }, (_, i) => `0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c${String(i).padStart(2, "0")}`);
    const results = await Promise.allSettled(visitors.map((id) => consumeChatQuota(id, NOW)));
    const { allowed, codes } = outcomes(results);
    await settleTransactions();
    expect(allowed).toBeLessThanOrEqual(1);
    for (const code of codes) expect(["CHAT_DAILY_LIMIT_REACHED", "SERVICE_UNAVAILABLE"]).toContain(code);
    const day = (await getDb().collection(CHAT_QUOTA_DAYS_COLLECTION).doc(DAY).get()).data()?.count as number;
    expect(day).toBeLessThanOrEqual(CHAT_DAILY_LIMIT);
    expect(day).toBeGreaterThanOrEqual(start + allowed);
    expect(day - start - allowed).toBeLessThanOrEqual(codes.filter((code) => code === "SERVICE_UNAVAILABLE").length);
    // Every message counted for the day is also counted for its visitor.
    const visitorCounts = await Promise.all(visitors.map((id) => counts(id).then((count) => count.visitor)));
    expect(visitorCounts.reduce((sum, count) => sum + count, 0)).toBe(day - start);
  });
});

describe("the WIB day (13.12)", () => {
  it("starts again from zero at 17.00 UTC", async () => {
    const before = new Date("2026-11-21T16:59:59.999Z");
    const after = new Date("2026-11-21T17:00:00.000Z");
    // setCounts writes DAY, which is also the WIB day of `before`.
    await setCounts(MARK_VISITOR, CHAT_VISITOR_DAILY_LIMIT - 1, CHAT_VISITOR_DAILY_LIMIT - 1);
    await consumeChatQuota(MARK_VISITOR, before);
    expect((await refusal(consumeChatQuota(MARK_VISITOR, before))).code).toBe("RATE_LIMITED");
    await consumeChatQuota(MARK_VISITOR, after);
    expect(await counts(MARK_VISITOR, "2026-11-21")).toEqual({
      day: CHAT_VISITOR_DAILY_LIMIT,
      visitor: CHAT_VISITOR_DAILY_LIMIT,
    });
    expect(await counts(MARK_VISITOR, "2026-11-22")).toEqual({ day: 1, visitor: 1 });
  });

  it("uses the WIB date of now by default", async () => {
    await consumeChatQuota(MARK_VISITOR);
    expect((await counts(MARK_VISITOR, wibDate())).visitor).toBe(1);
  });
});

describe("what is stored (13.15)", () => {
  it("keeps only count, day, expiresAt, and updatedAt for a visitor, and count and updatedAt for the day", async () => {
    await consumeChatQuota(MARK_VISITOR, NOW);
    const { documents } = await emulatorContents();
    expect(Object.keys(documents).sort()).toEqual([
      `${CHAT_QUOTA_DAYS_COLLECTION}/${DAY}`,
      `${CHAT_VISITOR_QUOTAS_COLLECTION}/${MARK_VISITOR}_${DAY}`,
    ]);
    const dayDoc = documents[`${CHAT_QUOTA_DAYS_COLLECTION}/${DAY}`] as Record<string, unknown>;
    const visitorDoc = documents[`${CHAT_VISITOR_QUOTAS_COLLECTION}/${MARK_VISITOR}_${DAY}`] as Record<
      string,
      unknown
    >;
    expect(Object.keys(dayDoc).sort()).toEqual(["count", "updatedAt"]);
    expect(Object.keys(visitorDoc).sort()).toEqual(["count", "day", "expiresAt", "updatedAt"]);
    expect(visitorDoc.day).toBe(DAY);
    expect(visitorDoc.updatedAt).toBeInstanceOf(Timestamp);
    expect(dayDoc.updatedAt).toBeInstanceOf(Timestamp);
  });

  it("sets expiresAt to the start of the next WIB day (T49)", async () => {
    for (const [now, day, expires] of [
      ["2026-11-21T05:00:00.000Z", "2026-11-21", "2026-11-21T17:00:00.000Z"],
      ["2026-11-21T16:59:59.999Z", "2026-11-21", "2026-11-21T17:00:00.000Z"],
      ["2026-11-21T17:00:00.000Z", "2026-11-22", "2026-11-22T17:00:00.000Z"],
      ["2026-12-31T20:00:00.000Z", "2027-01-01", "2027-01-01T17:00:00.000Z"],
    ] as const) {
      await consumeChatQuota(MARK_VISITOR, new Date(now));
      const doc = await getDb().collection(CHAT_VISITOR_QUOTAS_COLLECTION).doc(`${MARK_VISITOR}_${day}`).get();
      expect((doc.data()?.expiresAt as Timestamp).toDate().toISOString(), now).toBe(expires);
    }
  });

  it("stores no address, user agent, or message text", async () => {
    await consumeChatQuota(MARK_VISITOR, NOW);
    const text = JSON.stringify(await emulatorContents());
    for (const word of ["ip", "address", "agent", "message", "content", "cookie", "visitor"]) {
      expect(text.toLowerCase()).not.toContain(`"${word}"`);
    }
  });
});

describe("Firestore out of reach", () => {
  it("is SERVICE_UNAVAILABLE within the short write deadline", async () => {
    fakes.db = unreachableDb;
    const { result, ms } = await timeCall(() => withShortDeadlines(() => consumeChatQuota(MARK_VISITOR, NOW)));
    expect(result.status).toBe("rejected");
    const reason = (result as PromiseRejectedResult).reason;
    expect(reason).toBeInstanceOf(AppError);
    expect((reason as AppError).code).toBe("SERVICE_UNAVAILABLE");
    expect((reason as AppError).message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
  });
});

describe("the visitor ID never reaches a log or an error", () => {
  it("on success, on refusal, and with Firestore out of reach", async () => {
    const lines: string[] = [];
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map((arg) => (arg instanceof Error ? `${arg.message} ${arg.stack}` : String(arg))).join(" "));
      });
    }
    const errors: unknown[] = [];
    await consumeChatQuota(MARK_VISITOR, NOW);
    await setCounts(MARK_VISITOR, 10, CHAT_VISITOR_DAILY_LIMIT);
    errors.push(await refusal(consumeChatQuota(MARK_VISITOR, NOW)));
    await setCounts(MARK_VISITOR, CHAT_DAILY_LIMIT, 0);
    errors.push(await refusal(consumeChatQuota(MARK_VISITOR, NOW)));
    fakes.db = unreachableDb;
    errors.push(await refusal(withShortDeadlines(() => consumeChatQuota(MARK_VISITOR, NOW))));
    visitorOf(requestWith(`visitor=${MARK_VISITOR}`));
    for (const error of errors) {
      expect(JSON.stringify(error)).not.toContain(MARK_VISITOR);
      expect((error as Error).message).not.toContain(MARK_VISITOR);
    }
    expect(lines.join("\n")).not.toContain(MARK_VISITOR);
  });
});
