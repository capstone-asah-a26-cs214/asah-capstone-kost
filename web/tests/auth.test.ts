import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";

// lib/server/auth.ts without emulators: what the emulator cannot show. The
// Authentication emulator always checks revocation, whatever checkRevoked
// says (firebase-admin 14.5.1, base-auth.js), so only a stand-in can show
// that the module asks for the check. Deadlines are run with fake timers.

const fake = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  createSessionCookie: vi.fn(),
  verifySessionCookie: vi.fn(),
}));

vi.mock("@/lib/server/firebase", () => ({
  getAdminAuth: () => fake,
}));

const { AUTH_TIMEOUT_MS, authCall, checkSessionCookie, createSession, isInvalidAuthError } = await import(
  "@/lib/server/auth"
);

const never = () => new Promise<never>(() => {});
const nowSeconds = () => Math.floor(Date.now() / 1000);

beforeEach(() => {
  fake.verifyIdToken.mockReset();
  fake.createSessionCookie.mockReset();
  fake.verifySessionCookie.mockReset();
});

describe("checkSessionCookie asks Authentication for the revocation check (8.7, 8.8)", () => {
  it("verifies the cookie with checkRevoked set to true", async () => {
    fake.verifySessionCookie.mockResolvedValue({ uid: "u1", admin: true });
    await expect(checkSessionCookie("cookie-value")).resolves.toEqual({ status: "valid", uid: "u1" });
    expect(fake.verifySessionCookie).toHaveBeenCalledWith("cookie-value", true);
  });

  it("treats a revoked cookie as no session and clears it", async () => {
    fake.verifySessionCookie.mockRejectedValue(Object.assign(new Error("x"), { code: "auth/session-cookie-revoked" }));
    await expect(checkSessionCookie("cookie-value")).resolves.toEqual({ status: "none", clearCookie: true });
  });

  it("treats an unexpected failure as a session that cannot be checked and keeps the cookie", async () => {
    fake.verifySessionCookie.mockRejectedValue(Object.assign(new Error("x"), { code: "app/network-error" }));
    await expect(checkSessionCookie("cookie-value")).resolves.toEqual({ status: "unavailable" });
  });

  it("does not call Authentication without a cookie", async () => {
    await expect(checkSessionCookie(undefined)).resolves.toEqual({ status: "none", clearCookie: false });
    await expect(checkSessionCookie("")).resolves.toEqual({ status: "none", clearCookie: false });
    expect(fake.verifySessionCookie).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createSession asks Authentication for the revocation check", () => {
  it("verifies the ID token with checkRevoked set to true", async () => {
    fake.verifyIdToken.mockResolvedValue({ uid: "u1", auth_time: nowSeconds(), admin: true });
    fake.createSessionCookie.mockResolvedValue("cookie-value");

    await createSession("id-token");

    expect(fake.verifyIdToken).toHaveBeenCalledWith("id-token", true);
    expect(fake.createSessionCookie).toHaveBeenCalledWith("id-token", { expiresIn: 7 * 24 * 60 * 60 * 1000 });
  });

  it("does not ask for a cookie when the check fails", async () => {
    fake.verifyIdToken.mockResolvedValue({ uid: "u1", auth_time: nowSeconds(), admin: false });
    await expect(createSession("id-token")).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(fake.createSessionCookie).not.toHaveBeenCalled();
  });
});

describe("error codes of the Admin SDK (T23)", () => {
  it.each([
    "auth/argument-error",
    "auth/invalid-id-token",
    "auth/id-token-expired",
    "auth/id-token-revoked",
    "auth/session-cookie-expired",
    "auth/session-cookie-revoked",
    "auth/user-disabled",
    "auth/user-not-found",
  ])("treats %s as a token that is not valid", (code) => {
    expect(isInvalidAuthError({ code })).toBe(true);
  });

  it.each(["app/network-error", "app/network-timeout", "auth/internal-error", "auth/quota-exceeded", undefined])(
    "does not treat %s as a token that is not valid",
    (code) => {
      expect(isInvalidAuthError({ code })).toBe(false);
    },
  );

  it("turns any other failure into SERVICE_UNAVAILABLE", async () => {
    const error = await authCall(() => Promise.reject(Object.assign(new Error("x"), { code: "app/network-error" }))).catch(
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "SERVICE_UNAVAILABLE", message: AUTH_UNAVAILABLE_MESSAGE });
  });

  it("lets a token error through unchanged", async () => {
    const original = Object.assign(new Error("x"), { code: "auth/session-cookie-revoked" });
    await expect(authCall(() => Promise.reject(original))).rejects.toBe(original);
  });
});

describe("deadline of Authentication calls (T22)", () => {
  it("is 10 seconds", () => {
    expect(AUTH_TIMEOUT_MS).toBe(10_000);
  });

  it("fails with SERVICE_UNAVAILABLE when Authentication does not answer in time", async () => {
    vi.useFakeTimers();
    fake.verifyIdToken.mockImplementation(never);
    let settled: unknown;
    const pending = createSession("id-token").catch((reason: unknown) => {
      settled = reason;
    });

    await vi.advanceTimersByTimeAsync(AUTH_TIMEOUT_MS - 1);
    expect(settled).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(settled).toMatchObject({ code: "SERVICE_UNAVAILABLE", message: AUTH_UNAVAILABLE_MESSAGE });
  });
});
