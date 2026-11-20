import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { signOut } from "@/app/pengelola/(panel)/actions";
import { UNAUTHENTICATED_MESSAGE } from "@/lib/server/admin-action";
import { AUTH_TIMEOUT_MS, checkSessionCookie, createSession, SESSION_COOKIE_NAME } from "@/lib/server/auth";
import { TestCookieStore } from "../helpers/cookie-store";
import { timeResolved } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { createTestAccount, sessionCookieFor, signIn, tokenPayload, type TestAccount } from "./auth-accounts";
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 29: the sign-out action of the panel, made with adminAction() and its
// sign-out option.
// - Valid session: every session of the account is revoked, the cookie is
//   removed, and the manager goes to /pengelola/masuk (8.6, 8.7).
// - Revoking fails, or Authentication cannot check the session at all: the
//   cookie is still removed, the log holds no personal data, and the redirect
//   carries keluar=perangkat-ini (8.17, 9.17, T24, T25). In the second case
//   the handler does not run, so nothing is revoked.
// - A session shown not to be valid is refused as by every panel action.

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
  return { account, cookie: (await createSession(await signIn(account))).value };
}

// Revocation counts in whole seconds (design, Risks).
async function waitForNextSecond(token: string): Promise<void> {
  const signedInAt = Number(tokenPayload(token).auth_time);
  while (Math.floor(Date.now() / 1000) <= signedInAt) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

type Outcome = { kind: "returned"; value: unknown } | { kind: "redirected"; to: string };

// signOut ends with redirect(), which throws Next.js's redirect error.
async function runSignOut(input?: unknown): Promise<Outcome> {
  try {
    return { kind: "returned", value: await signOut(input) };
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    const match = typeof digest === "string" ? /^NEXT_REDIRECT;[a-z]+;([^;]+);/.exec(digest) : null;
    if (match) return { kind: "redirected", to: match[1] };
    throw error;
  }
}

function logLines(spy: { mock: { calls: unknown[][] } }): string {
  return spy.mock.calls.map((call) => call.map(String).join(" ")).join("\n");
}

describe("signOut with a valid session (8.6, 8.7)", () => {
  it("revokes every session of the account, removes the cookie, and goes to /pengelola/masuk", async () => {
    const { account, cookie } = await adminCookie();
    const otherDevice = (await createSession(await signIn(account))).value;
    await waitForNextSecond(otherDevice);
    const store = useCookie(cookie);

    expect(await runSignOut()).toEqual({ kind: "redirected", to: "/pengelola/masuk" });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    await expect(checkSessionCookie(cookie)).resolves.toEqual({ status: "none", clearCookie: true });
    await expect(checkSessionCookie(otherDevice)).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("ignores its input, as a form sends FormData", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    const form = new FormData();
    form.set("apa", "saja");
    expect(await runSignOut(form)).toEqual({ kind: "redirected", to: "/pengelola/masuk" });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
  });
});

describe("signOut when revoking fails (8.17, T24)", () => {
  it("still removes the cookie and says only this device was signed out", async () => {
    const { account, cookie } = await adminCookie();
    const store = useCookie(cookie);
    // The session is checked against the emulator, revoking goes nowhere.
    const real = getAdminAuth();
    const broken = authAt(closedPort);
    target.auth = {
      verifySessionCookie: real.verifySessionCookie.bind(real),
      revokeRefreshTokens: broken.revokeRefreshTokens.bind(broken),
    } as unknown as Auth;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await runSignOut()).toEqual({ kind: "redirected", to: "/pengelola/masuk?keluar=perangkat-ini" });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    const logged = logLines(error);
    expect(logged).toContain("revoking the session tokens failed");
    expect(logged).not.toContain(account.uid);
    expect(logged).not.toContain(account.email);
    expect(logged).not.toContain(cookie);
    // Nothing was revoked, so the cookie would still verify elsewhere.
    target.auth = undefined;
    await expect(checkSessionCookie(cookie)).resolves.toEqual({ status: "valid", uid: account.uid });
  });
});

describe("signOut when Authentication cannot check the session (8.17, 9.17, T25)", () => {
  it("removes the cookie without running the handler when nothing listens", async () => {
    const { account, cookie } = await adminCookie();
    const store = useCookie(cookie);
    const unreachable = authAt(closedPort);
    const revoke = vi.spyOn(unreachable, "revokeRefreshTokens");
    target.auth = unreachable;
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = await emulatorContents();

    expect(await runSignOut()).toEqual({ kind: "redirected", to: "/pengelola/masuk?keluar=perangkat-ini" });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(revoke).not.toHaveBeenCalled();
    expect(await emulatorContents()).toEqual(before);
    const logged = logLines(error);
    expect(logged).toContain("the session could not be checked");
    expect(logged).not.toContain(account.uid);
    expect(logged).not.toContain(cookie);
  });

  it(
    "removes the cookie after the deadline when nothing answers",
    async () => {
      const { cookie } = await adminCookie();
      const store = useCookie(cookie);
      const silentAuth = authAt(silent.port);
      const revoke = vi.spyOn(silentAuth, "revokeRefreshTokens");
      target.auth = silentAuth;
      vi.spyOn(console, "error").mockImplementation(() => {});

      const { value, ms } = await timeResolved(() => withShortDeadlines(() => runSignOut()));
      expect(value).toEqual({ kind: "redirected", to: "/pengelola/masuk?keluar=perangkat-ini" });
      expectShortDeadline(ms, AUTH_TIMEOUT_MS);
      expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
      expect(revoke).not.toHaveBeenCalled();
    },
  );
});

describe("signOut without a valid session is refused like every panel action (9.3 to 9.5)", () => {
  it("returns UNAUTHENTICATED without a cookie and removes nothing", async () => {
    const store = jar.store as TestCookieStore;
    expect(await runSignOut()).toEqual({
      kind: "returned",
      value: { ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } },
    });
    expect(store.deleted).toEqual([]);
  });

  it.each([
    ["a string that is not a cookie", async () => "bukan-cookie"],
    ["a cookie of an account without the admin claim", async () => sessionCookieFor(await createTestAccount({ admin: false }))],
  ])("returns UNAUTHENTICATED for %s and removes it", async (_name, make) => {
    const store = useCookie(await make());
    const revoke = vi.spyOn(getAdminAuth(), "revokeRefreshTokens");
    expect(await runSignOut()).toEqual({
      kind: "returned",
      value: { ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } },
    });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(revoke).not.toHaveBeenCalled();
  });
});
