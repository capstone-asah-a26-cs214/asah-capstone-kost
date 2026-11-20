import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUTH_TIMEOUT_MS,
  checkSessionCookie,
  createSession,
  destroySession,
  getSession,
  requireAdmin,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { TestCookieStore } from "../helpers/cookie-store";
import { timeResolved } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import {
  createTestAccount,
  forOtherProject,
  sessionCookieFor,
  signIn,
  tokenPayload,
  type TestAccount,
} from "./auth-accounts";
import { clearEmulatorBeforeEach } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 25: getSession tells a valid session, no valid session, and a session
// that cannot be checked apart (8.8); a cookie made before logout is refused
// (8.7); logout removes the cookie even when revoking fails (8.17, T24); and
// requireAdmin sends pages without a session to the sign-in page.
//
// The emulator checks revocation on every verification whatever checkRevoked
// says, so tests/auth.test.ts is what shows that the module asks for it. The
// emulator does not check signatures either (8.14 is not tested here).

const target = vi.hoisted(() => ({ auth: undefined as Auth | undefined }));
const jar = vi.hoisted(() => ({ store: undefined as unknown }));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getAdminAuth: () => target.auth ?? actual.getAdminAuth() };
});

vi.mock("next/headers", () => ({ cookies: async () => jar.store }));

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

beforeEach(() => {
  jar.store = new TestCookieStore();
});

afterEach(() => {
  target.auth = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

clearEmulatorBeforeEach();

function useCookie(value: string): TestCookieStore {
  const store = new TestCookieStore({ [SESSION_COOKIE_NAME]: value });
  jar.store = store;
  return store;
}

async function adminCookie(): Promise<{ account: TestAccount; cookie: string }> {
  const account = await createTestAccount({ admin: true });
  const { value } = await createSession(await signIn(account));
  return { account, cookie: value };
}

// Revocation compares whole seconds (auth_time * 1000 < tokensValidAfterTime),
// so revoking in the same second as the sign-in would not count.
async function waitForNextSecond(token: string): Promise<void> {
  const signedInAt = Number(tokenPayload(token).auth_time);
  while (Math.floor(Date.now() / 1000) <= signedInAt) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

describe("getSession: a valid session (8.8)", () => {
  it("returns the uid of an admin whose cookie is valid", async () => {
    const { account, cookie } = await adminCookie();
    useCookie(cookie);
    await expect(getSession()).resolves.toEqual({ status: "valid", uid: account.uid });
  });
});

describe("getSession: no valid session (8.8, T23)", () => {
  it("has no session and nothing to clear without a cookie", async () => {
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: false });
  });

  it.each([
    ["a string that is not a cookie", async () => "bukan-cookie"],
    ["a cookie of another project", async () => forOtherProject((await adminCookie()).cookie)],
    ["an ID token sent as the cookie", async () => signIn(await createTestAccount({ admin: true }))],
  ])("refuses %s and clears it", async (_name, make) => {
    useCookie(await make());
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("refuses an expired cookie and clears it", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((Number(tokenPayload(cookie).exp) + 60) * 1000);
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("refuses the cookie of a disabled account and clears it", async () => {
    const { account, cookie } = await adminCookie();
    await getAdminAuth().updateUser(account.uid, { disabled: true });
    useCookie(cookie);
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("refuses the cookie of a deleted account and clears it", async () => {
    const { account, cookie } = await adminCookie();
    await getAdminAuth().deleteUser(account.uid);
    useCookie(cookie);
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("refuses a cookie of an account without the admin claim and clears it", async () => {
    const account = await createTestAccount({ admin: false });
    useCookie(await sessionCookieFor(account));
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("keeps a cookie whose admin claim was removed later until tokens are revoked (design Risks)", async () => {
    const { account, cookie } = await adminCookie();
    await getAdminAuth().setCustomUserClaims(account.uid, null);
    useCookie(cookie);
    // The claim is part of the signed cookie, so removing it alone does not
    // end the session.
    await expect(getSession()).resolves.toEqual({ status: "valid", uid: account.uid });

    await waitForNextSecond(cookie);
    await getAdminAuth().revokeRefreshTokens(account.uid);
    await expect(getSession()).resolves.toEqual({ status: "none", clearCookie: true });
  });
});

describe("getSession: the session cannot be checked (8.8, 8.9, T22)", () => {
  it("is unavailable, not 'no session', when nothing listens", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    target.auth = authAt(closedPort);
    await expect(getSession()).resolves.toEqual({ status: "unavailable" });
  });

  it(
    "is unavailable after the deadline when nothing answers",
    async () => {
      const { cookie } = await adminCookie();
      useCookie(cookie);
      target.auth = authAt(silent.port);
      const { value, ms } = await timeResolved(() => withShortDeadlines(() => getSession()));
      expect(value).toEqual({ status: "unavailable" });
      expectShortDeadline(ms, AUTH_TIMEOUT_MS);
    },
  );
});

describe("destroySession (8.6, 8.7, 8.17)", () => {
  it("revokes the account's tokens, removes the cookie, and the old cookie is refused afterwards", async () => {
    const { account, cookie } = await adminCookie();
    const otherDevice = (await createSession(await signIn(account))).value;
    const store = useCookie(cookie);
    await expect(checkSessionCookie(cookie)).resolves.toEqual({ status: "valid", uid: account.uid });

    await waitForNextSecond(otherDevice);
    await expect(destroySession(account.uid)).resolves.toEqual({ revoked: true });

    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(store.has(SESSION_COOKIE_NAME)).toBe(false);
    // The same cookie sent again, for example from a copy (8.7).
    await expect(checkSessionCookie(cookie)).resolves.toEqual({ status: "none", clearCookie: true });
    // The session of another device of the same account ends too.
    await expect(checkSessionCookie(otherDevice)).resolves.toEqual({ status: "none", clearCookie: true });
    // Signing in again afterwards works.
    await expect(createSession(await signIn(account))).resolves.toMatchObject({ name: SESSION_COOKIE_NAME });
  });

  it("still removes the cookie and logs no personal data when Authentication cannot be reached", async () => {
    const { account, cookie } = await adminCookie();
    const store = useCookie(cookie);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    target.auth = authAt(closedPort);

    await expect(destroySession(account.uid)).resolves.toEqual({ revoked: false });

    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(store.has(SESSION_COOKIE_NAME)).toBe(false);
    const logged = log.mock.calls.flat().map(String).join("\n");
    expect(logged).toContain("revoking the session tokens failed");
    expect(logged).not.toContain(account.uid);
    expect(logged).not.toContain(account.email);
    expect(logged).not.toContain(cookie);
  });

  it(
    "still removes the cookie when Authentication does not answer within the deadline",
    async () => {
      const { account, cookie } = await adminCookie();
      const store = useCookie(cookie);
      vi.spyOn(console, "error").mockImplementation(() => {});
      target.auth = authAt(silent.port);

      const { value, ms } = await timeResolved(() => withShortDeadlines(() => destroySession(account.uid)));
      expect(value).toEqual({ revoked: false });
      expectShortDeadline(ms, AUTH_TIMEOUT_MS);
      expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
      // Revoking did not happen, so the cookie still verifies elsewhere.
      target.auth = undefined;
      await expect(checkSessionCookie(cookie)).resolves.toEqual({ status: "valid", uid: account.uid });
    },
  );
});

describe("requireAdmin for panel pages (8.5, 8.9)", () => {
  it("returns the session when it is valid", async () => {
    const { account, cookie } = await adminCookie();
    useCookie(cookie);
    await expect(requireAdmin()).resolves.toEqual({ status: "valid", uid: account.uid });
  });

  it("redirects to /pengelola/masuk without a valid session", async () => {
    useCookie("bukan-cookie");
    const error = (await requireAdmin().catch((reason: unknown) => reason)) as { digest?: string };
    expect(error.digest).toMatch(/^NEXT_REDIRECT;replace;\/pengelola\/masuk;/);
  });

  it("fails with SERVICE_UNAVAILABLE, without a redirect and without touching the cookie, when the session cannot be checked", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    target.auth = authAt(closedPort);
    const error = await requireAdmin().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expect(store.deleted).toEqual([]);
  });
});
