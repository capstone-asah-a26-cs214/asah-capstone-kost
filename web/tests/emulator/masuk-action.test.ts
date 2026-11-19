import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { exchangeIdToken } from "@/app/pengelola/masuk/actions";
import {
  AUTH_TIMEOUT_MS,
  ID_TOKEN_MAX_LENGTH,
  INVALID_LOGIN_MESSAGE,
  LOGIN_TOO_OLD_MESSAGE,
  NOT_ADMIN_MESSAGE,
  RECENT_LOGIN_SECONDS,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";
import { AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { TestCookieStore } from "../helpers/cookie-store";
import { expectNotBeforeDeadline, timeResolved } from "../helpers/deadline-timing";
import { createTestAccount, forOtherProject, signIn, tokenPayload } from "./auth-accounts";
import { clearEmulatorBeforeEach } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 28: the token exchange of the sign-in page. A recent sign-in of an
// account with the admin claim becomes a __session cookie and a redirect to
// /pengelola (8.1). Every rejection returns a failure and sets no cookie
// (8.2 to 8.4), including when Firebase Authentication cannot be reached or
// does not answer within its deadline (8.16, T22). Input that is not a usable
// token is refused without asking Authentication (T27).

const target = vi.hoisted(() => ({
  auth: undefined as Auth | undefined,
  calls: 0,
  store: undefined as TestCookieStore | undefined,
}));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getAdminAuth: () => {
      target.calls += 1;
      return target.auth ?? actual.getAdminAuth();
    },
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => {
    if (!target.store) throw new Error("No cookie store for this test.");
    return target.store;
  },
}));

const { getAdminAuth } = await vi.importActual<typeof import("@/lib/server/firebase")>("@/lib/server/firebase");

let silent: SilentServer;
let closedPort: number;

beforeAll(async () => {
  silent = await startSilentServer();
  closedPort = await findClosedPort();
});

afterAll(async () => {
  await silent.close();
  await deleteAuthApps();
});

afterEach(() => {
  target.auth = undefined;
  target.calls = 0;
  target.store = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

clearEmulatorBeforeEach();

function newStore(): TestCookieStore {
  target.store = new TestCookieStore();
  return target.store;
}

type Outcome =
  | { kind: "returned"; value: Awaited<ReturnType<typeof exchangeIdToken>> }
  | { kind: "redirected"; digest: string };

// The action ends with redirect() on success, which throws Next.js's redirect
// error; a failure is returned.
async function exchange(idToken: unknown): Promise<Outcome> {
  try {
    return { kind: "returned", value: await exchangeIdToken(idToken) };
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT;")) return { kind: "redirected", digest };
    throw error;
  }
}

function expectRefused(outcome: Outcome, code: string, message: string, store: TestCookieStore) {
  expect(outcome).toEqual({ kind: "returned", value: { ok: false, error: { code, message } } });
  expect(store.sets).toEqual([]);
  expect(store.has(SESSION_COOKIE_NAME)).toBe(false);
}

describe("exchangeIdToken with a recent sign-in of an admin (8.1)", () => {
  it("sets the __session cookie with its attributes and redirects to /pengelola", async () => {
    const store = newStore();
    const account = await createTestAccount({ admin: true });

    const outcome = await exchange(await signIn(account));

    expect(outcome.kind).toBe("redirected");
    expect((outcome as { digest: string }).digest).toMatch(/^NEXT_REDIRECT;(push|replace);\/pengelola;/);
    expect(store.sets).toHaveLength(1);
    const [set] = store.sets;
    expect(set.name).toBe("__session");
    expect(set.options).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 604_800 });
    const decoded = await getAdminAuth().verifySessionCookie(set.value, true);
    expect(decoded.uid).toBe(account.uid);
    expect(decoded.admin).toBe(true);
  });
});

describe("exchangeIdToken refuses without setting a cookie (8.2 to 8.4)", () => {
  it("refuses a token that is not a token (8.2)", async () => {
    const store = newStore();
    expectRefused(await exchange("bukan-token"), "UNAUTHENTICATED", INVALID_LOGIN_MESSAGE, store);
  });

  it("refuses an ID token of another project (8.2)", async () => {
    const store = newStore();
    const account = await createTestAccount({ admin: true });
    const outcome = await exchange(forOtherProject(await signIn(account)));
    expectRefused(outcome, "UNAUTHENTICATED", INVALID_LOGIN_MESSAGE, store);
  });

  it("refuses a sign-in made more than 5 minutes ago (8.3)", async () => {
    const store = newStore();
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((Number(tokenPayload(idToken).auth_time) + RECENT_LOGIN_SECONDS + 60) * 1000);

    expectRefused(await exchange(idToken), "UNAUTHENTICATED", LOGIN_TOO_OLD_MESSAGE, store);
  });

  it("refuses an account without the admin claim (8.4)", async () => {
    const store = newStore();
    const account = await createTestAccount({ admin: false });
    expectRefused(await exchange(await signIn(account)), "UNAUTHENTICATED", NOT_ADMIN_MESSAGE, store);
  });

  it.each([
    ["a number", 42],
    ["an object", { idToken: "x" }],
    ["undefined", undefined],
    ["an empty string", ""],
    ["a string longer than the limit", "a".repeat(ID_TOKEN_MAX_LENGTH + 1)],
  ])("refuses %s as input without asking Authentication (T27)", async (_name, input) => {
    const store = newStore();
    expectRefused(await exchange(input), "UNAUTHENTICATED", INVALID_LOGIN_MESSAGE, store);
    expect(target.calls).toBe(0);
  });

  it("passes a string at the limit on to Authentication", async () => {
    const store = newStore();
    expectRefused(await exchange("a".repeat(ID_TOKEN_MAX_LENGTH)), "UNAUTHENTICATED", INVALID_LOGIN_MESSAGE, store);
    expect(target.calls).toBeGreaterThan(0);
  });
});

describe("exchangeIdToken when Firebase Authentication is out of reach (8.16, T22)", () => {
  it("returns SERVICE_UNAVAILABLE without a cookie when nothing listens", async () => {
    const store = newStore();
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    target.auth = authAt(closedPort);

    expectRefused(await exchange(idToken), "SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE, store);
  });

  it(
    "returns SERVICE_UNAVAILABLE without a cookie after the deadline when nothing answers",
    async () => {
      const store = newStore();
      const account = await createTestAccount({ admin: true });
      const idToken = await signIn(account);
      target.auth = authAt(silent.port);

      const { value, ms } = await timeResolved(() => exchange(idToken));
      expectRefused(value, "SERVICE_UNAVAILABLE", AUTH_UNAVAILABLE_MESSAGE, store);
      expectNotBeforeDeadline(ms, AUTH_TIMEOUT_MS);
      expect(ms).toBeLessThan(AUTH_TIMEOUT_MS + 3_000);
    },
    AUTH_TIMEOUT_MS + 15_000,
  );
});
