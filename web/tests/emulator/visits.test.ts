import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/visits/route";
import { wibDate } from "@/lib/server/day";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FIRESTORE_WRITE_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { createRoom, deactivateRoom, updateRoom } from "@/lib/server/rooms";
import {
  listVisitDaysWindow,
  MAX_VISIT_BODY_BYTES,
  recordVisit,
  VISIT_DAYS_COLLECTION,
} from "@/lib/server/visits";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID, emulatorContents } from "./helpers";
import { authAt, deleteAuthApps, findClosedPort } from "./unreachable-auth";

// business-indicators Task 3 (R2.5; docs/api-contract.md 2.6): POST /api/visits
// and visitDays daily WIB counters against the Firestore and Auth emulators.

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
vi.mock("@/lib/server/visits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/visits")>();
  return {
    ...actual,
    recordVisit: async (...args: Parameters<typeof actual.recordVisit>) => {
      if (fakes.recordError) throw fakes.recordError;
      return actual.recordVisit(...args);
    },
  };
});

const HOST = "kost.example.test";
const URL_OF_ROUTE = `https://${HOST}/api/visits`;
const SAME_ORIGIN = `https://${HOST}`;

let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "visits-unreachable-firestore");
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
    monthlyPrice: 750_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: true,
    statusSource: "manager",
    dataSource: "manager",
  });
  if (state !== "draft") await updateRoom(code, { verificationStatus: "verified" });
  if (state === "inactive") await deactivateRoom(code);
}

type VisitOptions = { headers?: Record<string, string>; body?: string };

function sendVisit(payload: unknown, options: VisitOptions = {}): Promise<Response> {
  const body = options.body ?? JSON.stringify(payload);
  return POST(
    new Request(URL_OF_ROUTE, {
      method: "POST",
      headers: { host: HOST, origin: SAME_ORIGIN, "content-type": "text/plain;charset=UTF-8", ...options.headers },
      body,
    }),
  );
}

async function todayDoc(): Promise<Record<string, unknown> | undefined> {
  const snap = await getDb().collection(VISIT_DAYS_COLLECTION).doc(wibDate()).get();
  return snap.data();
}

async function visitDays(): Promise<string[]> {
  const snap = await getDb().collection(VISIT_DAYS_COLLECTION).get();
  return snap.docs.map((doc) => doc.id).sort();
}

async function answerOf(response: Response) {
  return {
    status: response.status,
    headers: [...response.headers.entries()].sort(),
    body: await response.text(),
  };
}

const EXPECTED_204 = {
  status: 204,
  headers: [["cache-control", "no-store"]],
  body: "",
};

describe("POST /api/visits valid counts (R2.5)", () => {
  it("increments sources, pages, filters, and rooms atomically in today's WIB document", async () => {
    await makeRoom("V-01");
    expect(
      await answerOf(
        await sendVisit({
          page: "katalog",
          source: "poster",
          filters: { ac: true, kmd: false, rumah: true, tersedia: true },
        }),
      ),
    ).toEqual(EXPECTED_204);
    expect(
      await answerOf(
        await sendVisit({ page: "kamar", room_code: " v-01 ", source: "bagikan" }),
      ),
    ).toEqual(EXPECTED_204);
    expect(
      await answerOf(
        await sendVisit({ page: "kamar", room_code: "V-01", source: "tautan" }),
      ),
    ).toEqual(EXPECTED_204);

    const data = await todayDoc();
    expect(Object.keys(data ?? {}).sort()).toEqual(["filters", "pages", "rooms", "sources", "updatedAt"]);
    expect(data?.sources).toEqual({ poster: 1, bagikan: 1, tautan: 1 });
    expect(data?.pages).toEqual({ katalog: 1, kamar: 2 });
    expect(data?.rooms).toEqual({ "V-01": 2 });
    expect(data?.filters).toEqual({ ac: 1, rumah: 1, tersedia: 1 });
    expect(data?.updatedAt).toBeInstanceOf(Timestamp);

    const { records } = await listVisitDaysWindow();
    expect(records).toHaveLength(1);
    expect(records[0].sources).toEqual({ poster: 1, bagikan: 1, tautan: 1 });
    expect(records[0].filters).toEqual({ ac: 1, rumah: 1, tersedia: 1 });
  });

  it("counts non-admin cookie or broken cookie as ordinary visitors", async () => {
    await sendVisit(
      { page: "katalog", source: "bagikan" },
      { headers: { cookie: `__session=${notAdminCookie}` } },
    );
    await sendVisit(
      { page: "katalog", source: "langsung" },
      { headers: { cookie: "__session=rusak" } },
    );
    expect((await todayDoc())?.sources).toEqual({ bagikan: 1, langsung: 1 });
  });

  it("handles 20 concurrent visits atomically", async () => {
    await Promise.all(
      Array.from({ length: 20 }, () =>
        sendVisit({
          page: "katalog",
          source: "poster",
          filters: { ac: false, kmd: true, rumah: false, tersedia: true },
        }),
      ),
    );
    const data = await todayDoc();
    expect(data?.sources).toEqual({ poster: 20 });
    expect(data?.pages).toEqual({ katalog: 20 });
    expect(data?.filters).toEqual({ kmd: 20, tersedia: 20 });
  });
});

describe("POST /api/visits ignored requests (all 204 no-store, zero writes)", () => {
  beforeEach(async () => {
    await makeRoom("V-10");
    await makeRoom("V-11", "draft");
    await makeRoom("V-12", "inactive");
    fakes.authCalls = 0;
  });

  const ignored: Array<[string, () => Promise<Response>]> = [
    ["not JSON", () => sendVisit(null, { body: "page=katalog" })],
    ["unknown source", () => sendVisit({ page: "katalog", source: "tiktok" })],
    ["unknown field (ip)", () => sendVisit({ page: "katalog", source: "poster", ip: "1.2.3.4" })],
    ["kamar without room_code", () => sendVisit({ page: "kamar", source: "label" })],
    ["katalog with room_code", () => sendVisit({ page: "katalog", room_code: "V-10", source: "poster" })],
    ["kamar with filters", () => sendVisit({ page: "kamar", room_code: "V-10", source: "label", filters: { ac: true, kmd: false, rumah: false, tersedia: false } })],
    ["draft room", () => sendVisit({ page: "kamar", room_code: "V-11", source: "label" })],
    ["inactive room", () => sendVisit({ page: "kamar", room_code: "V-12", source: "label" })],
    ["unknown room", () => sendVisit({ page: "kamar", room_code: "V-99", source: "label" })],
    ["body over 1 KiB", () => sendVisit(null, { body: JSON.stringify({ page: "katalog", source: "poster" }).padEnd(MAX_VISIT_BODY_BYTES + 1, " ") })],
    ["foreign Origin", () => sendVisit({ page: "katalog", source: "poster" }, { headers: { origin: "https://lain.example.test" } })],
    ["Origin: null", () => sendVisit({ page: "katalog", source: "poster" }, { headers: { origin: "null" } })],
    ["valid manager session", () => sendVisit({ page: "katalog", source: "poster" }, { headers: { cookie: `__session=${adminCookie}` } })],
  ];

  it.each(ignored)("ignores %s with 204 and writes nothing", async (_label, run) => {
    const before = await emulatorContents();
    expect(await answerOf(await run())).toEqual(EXPECTED_204);
    expect(await visitDays()).toEqual([]);
    expect(await emulatorContents()).toEqual(before);
  });

  it("ignores visits when Authentication is down and leaves cookie intact", async () => {
    fakes.auth = authAt(await findClosedPort());
    const res = await withShortDeadlines(() =>
      sendVisit({ page: "katalog", source: "poster" }, { headers: { cookie: `__session=${adminCookie}` } }),
    );
    expect(await answerOf(res)).toEqual(EXPECTED_204);
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(await visitDays()).toEqual([]);
  });
});

describe("privacy, error handling, and WIB day boundaries (R2.5)", () => {
  it("stores and logs no IP, user agent, referrer, or cookie", async () => {
    await makeRoom("V-40");
    const MARK = "jejak-kunjungan-9b1c";
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((name) =>
      vi.spyOn(console, name).mockImplementation(() => undefined),
    );
    const headers = {
      "x-forwarded-for": `203.0.113.9, ${MARK}-ip`,
      "user-agent": `Mozilla/5.0 ${MARK}-ua`,
      referer: `https://${HOST}/?${MARK}-ref`,
      cookie: `visitor=${MARK}-cookie`,
    };

    await sendVisit({ page: "kamar", room_code: "V-40", source: "poster" }, { headers });
    fakes.recordError = new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    await sendVisit({ page: "kamar", room_code: "V-40", source: "poster" }, { headers });
    fakes.recordError = null;

    const stored = JSON.stringify(await emulatorContents());
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    expect(stored).not.toContain(MARK);
    expect(stored).not.toContain("203.0.113.9");
    expect(logged).toContain("Visit not counted (SERVICE_UNAVAILABLE).");
    expect(logged).not.toContain(MARK);
    expect(logged).not.toContain("V-40");
  });

  it("fails recordVisit at write deadline when Firestore is unreachable", async () => {
    fakes.db = unreachableDb;
    const { result, ms } = await timeCall(() =>
      withShortDeadlines(() => recordVisit({ page: "katalog", source: "langsung" })),
    );
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
  });

  it("splits visits at 16:59:59.999 UTC and 17:00:00.000 UTC into separate WIB days", async () => {
    await recordVisit({ page: "katalog", source: "poster" }, new Date("2026-12-01T16:59:59.999Z"));
    await recordVisit({ page: "katalog", source: "poster" }, new Date("2026-12-01T17:00:00.000Z"));
    expect(await visitDays()).toEqual(["2026-12-01", "2026-12-02"]);
  });
});
