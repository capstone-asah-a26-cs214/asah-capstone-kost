import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import {
  adminAction,
  adminActionOptions,
  INTERNAL_ERROR_MESSAGE,
  UNAUTHENTICATED_MESSAGE,
  VALIDATION_MESSAGE,
} from "@/lib/server/admin-action";
import { AUTH_TIMEOUT_MS, createSession, SESSION_COOKIE_NAME } from "@/lib/server/auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { getDb } from "@/lib/server/firebase";
import { saveObject } from "@/lib/server/storage";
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
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 26: adminAction() checks the session before anything else, validates
// the input with the action's Zod schema, runs the handler, and calls
// revalidate only after success; every result has one shape (9.3 to 9.9,
// 9.15). Each refusal leaves the handler and revalidate uncalled and the
// Firestore and Storage emulators exactly as they were. The cookie is removed
// only when the server is sure the session is not valid, never when
// Authentication cannot be reached (T23).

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

const schema = z.object({ note: z.string().min(1, "Catatan wajib diisi.") }).strict();

// A handler that writes to both Firestore and Storage, so any run of it shows
// up in emulatorContents().
function writingHandler() {
  return vi.fn(async (input: { note: string }) => {
    const ref = getDb().collection("adminActionProbe").doc();
    await ref.set({ note: input.note });
    await saveObject(`probe/${ref.id}.txt`, Buffer.from(input.note), "text/plain");
    return { id: ref.id };
  });
}

function useCookie(value: string): TestCookieStore {
  const store = new TestCookieStore({ [SESSION_COOKIE_NAME]: value });
  jar.store = store;
  return store;
}

async function adminCookie(): Promise<{ account: TestAccount; cookie: string }> {
  const account = await createTestAccount({ admin: true });
  return { account, cookie: (await createSession(await signIn(account))).value };
}

async function waitForNextSecond(token: string): Promise<void> {
  const signedInAt = Number(tokenPayload(token).auth_time);
  while (Math.floor(Date.now() / 1000) <= signedInAt) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

// Runs the action and checks what every refusal has in common: no handler,
// no revalidate, and no change in the emulators.
async function refused(store: TestCookieStore, input: unknown = { note: "catatan" }) {
  const handler = writingHandler();
  const revalidate = vi.fn();
  const before = await emulatorContents();
  const result = await adminAction(schema, handler, revalidate)(input);
  expect(handler).not.toHaveBeenCalled();
  expect(revalidate).not.toHaveBeenCalled();
  expect(await emulatorContents()).toEqual(before);
  return { result, deleted: store.deleted };
}

describe("adminAction with a valid session (9.7, 9.9)", () => {
  it("runs the handler, calls revalidate once, and returns the data", async () => {
    const { account, cookie } = await adminCookie();
    const store = useCookie(cookie);
    const handler = writingHandler();
    const revalidate = vi.fn();

    const result = await adminAction(schema, handler, revalidate)({ note: "catatan" });

    expect(result.ok).toBe(true);
    const data = (result as { ok: true; data: { id: string } }).data;
    expect(handler).toHaveBeenCalledWith({ note: "catatan" }, { status: "valid", uid: account.uid });
    expect(revalidate).toHaveBeenCalledTimes(1);
    expect(revalidate).toHaveBeenCalledWith({ note: "catatan" }, data);
    expect((await getDb().collection("adminActionProbe").doc(data.id).get()).data()).toEqual({ note: "catatan" });
    expect(store.deleted).toEqual([]);
  });
});

describe("adminAction refuses without a valid session (9.3 to 9.5, T23)", () => {
  it("returns UNAUTHENTICATED without a cookie and has nothing to remove (9.3)", async () => {
    const { result, deleted } = await refused(jar.store as TestCookieStore);
    expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } });
    expect(deleted).toEqual([]);
  });

  it.each([
    ["a string that is not a cookie", async () => "bukan-cookie"],
    ["a cookie of another project", async () => forOtherProject((await adminCookie()).cookie)],
  ])("returns UNAUTHENTICATED for %s and removes it (9.4)", async (_name, make) => {
    const store = useCookie(await make());
    const { result, deleted } = await refused(store);
    expect(result).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(deleted).toEqual([SESSION_COOKIE_NAME]);
  });

  it("returns UNAUTHENTICATED for a revoked cookie and removes it (9.4)", async () => {
    const { account, cookie } = await adminCookie();
    await waitForNextSecond(cookie);
    await getAdminAuth().revokeRefreshTokens(account.uid);
    const store = useCookie(cookie);
    const { result, deleted } = await refused(store);
    expect(result).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(deleted).toEqual([SESSION_COOKIE_NAME]);
  });

  it("returns UNAUTHENTICATED for an expired cookie and removes it (9.5)", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime((Number(tokenPayload(cookie).exp) + 60) * 1000);
    const { result, deleted } = await refused(store);
    expect(result).toMatchObject({ ok: false, error: { code: "UNAUTHENTICATED" } });
    expect(deleted).toEqual([SESSION_COOKIE_NAME]);
  });

  it("returns UNAUTHENTICATED for an account without the admin claim and removes the cookie (9.5)", async () => {
    const store = useCookie(await sessionCookieFor(await createTestAccount({ admin: false })));
    const { result, deleted } = await refused(store);
    expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } });
    expect(deleted).toEqual([SESSION_COOKIE_NAME]);
  });
});

describe("adminAction when the session cannot be checked (9.15, T22, T23)", () => {
  it("returns SERVICE_UNAVAILABLE and keeps the cookie when nothing listens", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    target.auth = authAt(closedPort);
    const { result, deleted } = await refused(store);
    expect(result).toEqual({ ok: false, error: { code: "SERVICE_UNAVAILABLE", message: AUTH_UNAVAILABLE_MESSAGE } });
    expect(deleted).toEqual([]);
    expect(store.get(SESSION_COOKIE_NAME)?.value).toBe(cookie);
  });

  it(
    "returns SERVICE_UNAVAILABLE and keeps the cookie when nothing answers within the deadline",
    async () => {
      const { cookie } = await adminCookie();
      const store = useCookie(cookie);
      target.auth = authAt(silent.port);
      const { value, ms } = await timeResolved(() => withShortDeadlines(() => refused(store)));
      const { result, deleted } = value;
      expectShortDeadline(ms, AUTH_TIMEOUT_MS);
      expect(result).toMatchObject({ ok: false, error: { code: "SERVICE_UNAVAILABLE" } });
      expect(deleted).toEqual([]);
    },
  );
});

describe("adminAction with input that fails the schema (9.6)", () => {
  it("returns VALIDATION_ERROR with one entry per field and runs nothing", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    const { result, deleted } = await refused(store, { note: "", lain: 1 });
    expect(result).toEqual({
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: VALIDATION_MESSAGE,
        details: [
          { field: "note", message: "Catatan wajib diisi." },
          { field: "lain", message: expect.any(String) },
        ],
      },
    });
    expect(deleted).toEqual([]);
  });
});

describe("adminAction when the handler throws (9.8, 9.9)", () => {
  it("returns INTERNAL_ERROR without the message, stack, token or cookie, and logs none of them", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = `cookie=${cookie}`;
    const handler = vi.fn(async () => {
      throw new Error(`gagal dengan ${secret}`);
    });
    const revalidate = vi.fn();
    const before = await emulatorContents();

    const result = await adminAction(schema, handler, revalidate)({ note: "catatan" });

    expect(result).toEqual({ ok: false, error: { code: "INTERNAL_ERROR", message: INTERNAL_ERROR_MESSAGE } });
    const text = JSON.stringify(result);
    expect(text).not.toContain(cookie);
    expect(text).not.toContain("gagal dengan");
    expect(text).not.toMatch(/\bat\s.+:\d+:\d+/);
    const logged = log.mock.calls.flat().map(String).join("\n");
    expect(logged).toContain("Panel action failed (Error)");
    expect(logged).not.toContain(cookie);
    expect(logged).not.toContain("gagal dengan");
    expect(revalidate).not.toHaveBeenCalled();
    expect(await emulatorContents()).toEqual(before);
  });

  it("passes the code and message of an AppError through", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    const handler = vi.fn(async () => {
      throw new AppError("DUPLICATE_ROOM_CODE", "Kode kamar A-01 sudah dipakai.");
    });
    const revalidate = vi.fn();
    const result = await adminAction(schema, handler, revalidate)({ note: "catatan" });
    expect(result).toEqual({
      ok: false,
      error: { code: "DUPLICATE_ROOM_CODE", message: "Kode kamar A-01 sudah dipakai." },
    });
    expect(revalidate).not.toHaveBeenCalled();
  });
});

// Task 29.
async function rejectionOf(promise: Promise<unknown>): Promise<{ digest?: string }> {
  return (await promise.then(
    () => {
      throw new Error("Expected the action to throw.");
    },
    (reason: unknown) => reason,
  )) as { digest?: string };
}

describe("adminAction passes a redirect from the handler on (9.18, T28)", () => {
  it("lets redirect() through to Next.js and does not call revalidate", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    const handler = vi.fn(async () => redirect("/pengelola/masuk"));
    const revalidate = vi.fn();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    const error = await rejectionOf(adminAction(schema, handler, revalidate)({ note: "catatan" }));

    expect(error.digest).toMatch(/^NEXT_REDIRECT;[a-z]+;\/pengelola\/masuk;/);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(revalidate).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("lets notFound() through as well", async () => {
    const { cookie } = await adminCookie();
    useCookie(cookie);
    const error = await rejectionOf(
      adminAction(schema, async () => notFound(), vi.fn())({ note: "catatan" }),
    );
    expect(error.digest).toMatch(/^NEXT_HTTP_ERROR_FALLBACK;404/);
  });
});

describe("adminAction with the sign-out option (9.17, T25)", () => {
  const signOutOption = { signOutWhenAuthUnavailable: true };

  it("records which functions it made, and with which settings", () => {
    const plain = adminAction(schema, writingHandler(), vi.fn());
    const withOption = adminAction(schema, writingHandler(), vi.fn(), signOutOption);
    expect(adminActionOptions(plain)).toEqual({ signOutWhenAuthUnavailable: false });
    expect(adminActionOptions(withOption)).toEqual({ signOutWhenAuthUnavailable: true });
    expect(adminActionOptions(async () => ({ ok: true, data: null }))).toBeUndefined();
    expect(adminActionOptions("bukan fungsi")).toBeUndefined();
  });

  it("removes the cookie and redirects with the notice, without the handler, when nothing listens", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    target.auth = authAt(closedPort);
    const handler = writingHandler();
    const revalidate = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const before = await emulatorContents();

    const error = await rejectionOf(adminAction(schema, handler, revalidate, signOutOption)({ note: "catatan" }));

    expect(error.digest).toMatch(/^NEXT_REDIRECT;[a-z]+;\/pengelola\/masuk\?keluar=perangkat-ini;/);
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(handler).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
    expect(await emulatorContents()).toEqual(before);
  });

  it("changes nothing when the session is shown not to be valid", async () => {
    const store = useCookie("bukan-cookie");
    const handler = writingHandler();
    const result = await adminAction(schema, handler, vi.fn(), signOutOption)({ note: "catatan" });
    expect(result).toEqual({ ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } });
    expect(store.deleted).toEqual([SESSION_COOKIE_NAME]);
    expect(handler).not.toHaveBeenCalled();
  });

  it("changes nothing when the session is valid", async () => {
    const { cookie } = await adminCookie();
    const store = useCookie(cookie);
    const result = await adminAction(schema, writingHandler(), vi.fn(), signOutOption)({ note: "catatan" });
    expect(result.ok).toBe(true);
    expect(store.deleted).toEqual([]);
  });
});
