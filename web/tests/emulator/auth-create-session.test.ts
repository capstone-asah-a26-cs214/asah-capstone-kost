import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  AUTH_TIMEOUT_MS,
  createSession,
  INVALID_LOGIN_MESSAGE,
  LOGIN_TOO_OLD_MESSAGE,
  NOT_ADMIN_MESSAGE,
  RECENT_LOGIN_SECONDS,
  SESSION_COOKIE_NAME,
} from "@/lib/server/auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { createTestAccount, forOtherProject, signIn, tokenPayload } from "./auth-accounts";
import { expectNotBeforeDeadline, timeCall } from "../helpers/deadline-timing";
import { clearEmulatorBeforeEach } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 24: createSession exchanges an ID token for a session cookie only for a
// recent sign-in of an account with the admin claim (8.1 to 8.4), and fails
// with SERVICE_UNAVAILABLE when Firebase Authentication cannot be reached or
// does not answer within its deadline (8.16, T22). A rejection never yields a
// cookie: createSession throws instead of returning one.
//
// The emulator accepts unsigned tokens, so a forged signature (8.14) is not
// tested here.

const target = vi.hoisted(() => ({ auth: undefined as Auth | undefined }));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getAdminAuth: () => target.auth ?? actual.getAdminAuth() };
});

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
  vi.useRealTimers();
});

clearEmulatorBeforeEach();

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  const error = await promise.then(
    () => undefined,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe("createSession accepts a recent sign-in of an admin (8.1)", () => {
  it("returns a __session cookie with HttpOnly, Secure, SameSite=Lax, Path=/ and 7 days", async () => {
    const account = await createTestAccount({ admin: true });
    const cookie = await createSession(await signIn(account));

    expect(cookie.name).toBe(SESSION_COOKIE_NAME);
    expect(cookie.name).toBe("__session");
    expect(cookie.options).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 604_800,
    });
    const decoded = await getAdminAuth().verifySessionCookie(cookie.value, true);
    expect(decoded.uid).toBe(account.uid);
    expect(decoded.admin).toBe(true);
    // The cookie itself lives as long as its attribute says.
    expect(Number(tokenPayload(cookie.value).exp) - Number(tokenPayload(cookie.value).iat)).toBe(604_800);
  });

  it("accepts a sign-in made 4 minutes ago", async () => {
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 4 * 60 * 1000);

    await expect(createSession(idToken)).resolves.toMatchObject({ name: "__session" });
  });
});

describe("createSession rejects without a cookie (8.2 to 8.4)", () => {
  it("rejects a token that is not a token (8.2)", async () => {
    const error = await rejection(createSession("bukan-token"));
    expect(error.code).toBe("UNAUTHENTICATED");
    expect(error.message).toBe(INVALID_LOGIN_MESSAGE);
  });

  it("rejects an empty token (8.2)", async () => {
    expect((await rejection(createSession(""))).code).toBe("UNAUTHENTICATED");
  });

  it("rejects an ID token of another project (8.2)", async () => {
    const account = await createTestAccount({ admin: true });
    const error = await rejection(createSession(forOtherProject(await signIn(account))));
    expect(error.code).toBe("UNAUTHENTICATED");
    expect(error.message).toBe(INVALID_LOGIN_MESSAGE);
  });

  it("rejects an expired ID token (8.2)", async () => {
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((Number(tokenPayload(idToken).exp) + 60) * 1000);

    expect((await rejection(createSession(idToken))).code).toBe("UNAUTHENTICATED");
  });

  it("rejects an ID token of an account that was deleted (8.2)", async () => {
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    await getAdminAuth().deleteUser(account.uid);

    expect((await rejection(createSession(idToken))).code).toBe("UNAUTHENTICATED");
  });

  it("rejects a sign-in made more than 5 minutes ago (8.3)", async () => {
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((Number(tokenPayload(idToken).auth_time) + RECENT_LOGIN_SECONDS + 60) * 1000);

    const error = await rejection(createSession(idToken));
    expect(error.code).toBe("UNAUTHENTICATED");
    expect(error.message).toBe(LOGIN_TOO_OLD_MESSAGE);
  });

  it("rejects an account without the admin claim (8.4)", async () => {
    const account = await createTestAccount({ admin: false });
    const error = await rejection(createSession(await signIn(account)));
    expect(error.code).toBe("UNAUTHENTICATED");
    expect(error.message).toBe(NOT_ADMIN_MESSAGE);
  });

  it("rejects an admin claim that is not exactly true (8.4)", async () => {
    const account = await createTestAccount({ admin: false });
    await getAdminAuth().setCustomUserClaims(account.uid, { admin: "true" });
    expect((await rejection(createSession(await signIn(account)))).message).toBe(NOT_ADMIN_MESSAGE);
  });
});

describe("createSession when Firebase Authentication is out of reach (8.16, T22)", () => {
  it("fails with SERVICE_UNAVAILABLE when nothing listens", async () => {
    const account = await createTestAccount({ admin: true });
    const idToken = await signIn(account);
    target.auth = authAt(closedPort);

    const error = await rejection(createSession(idToken));
    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(AUTH_UNAVAILABLE_MESSAGE);
  });

  it(
    "fails with SERVICE_UNAVAILABLE after its deadline when nothing answers",
    async () => {
      const account = await createTestAccount({ admin: true });
      const idToken = await signIn(account);
      target.auth = authAt(silent.port);

      const { result, ms } = await timeCall(() => createSession(idToken));

      expect(result).toMatchObject({ status: "rejected", reason: { code: "SERVICE_UNAVAILABLE" } });
      expect((result as PromiseRejectedResult).reason).toBeInstanceOf(AppError);
      expectNotBeforeDeadline(ms, AUTH_TIMEOUT_MS);
      expect(ms).toBeLessThan(AUTH_TIMEOUT_MS + 3_000);
    },
    AUTH_TIMEOUT_MS + 15_000,
  );
});
