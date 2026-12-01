import type { Auth } from "firebase-admin/auth";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  CLEAR_SESSION_COOKIE,
  FORBIDDEN_ORIGIN_MESSAGE,
  requireAdminRequest,
  UNAUTHENTICATED_MESSAGE,
} from "@/lib/server/admin-action";
import { AUTH_TIMEOUT_MS, createSession } from "@/lib/server/auth";
import { AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { JSON_CONTENT_TYPE } from "@/lib/server/http";
import { createTestAccount, sessionCookieFor, signIn } from "./auth-accounts";
import { timeResolved } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach } from "./helpers";
import {
  authAt,
  deleteAuthApps,
  findClosedPort,
  startSilentServer,
  type SilentServer,
} from "./unreachable-auth";

// Task 27: requireAdminRequest() for route handlers of the panel. A request
// without an Origin header, or with one that does not match the host, is
// answered 403 before the session is looked at (9.13); without a valid
// session 401, removing a cookie that is known not to be valid (9.14, T23);
// and 503 without touching the cookie when the session cannot be checked
// (9.16, T22). Every refusal has the error shape of the contract, section 1.3.

const target = vi.hoisted(() => ({ auth: undefined as Auth | undefined, calls: 0 }));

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
});

clearEmulatorBeforeEach();

const HOST = "kost.example.test";
const URL_ON_HOST = `https://${HOST}/api/pengelola/kamar/A-01/foto`;

function request(headers: Record<string, string>, url = URL_ON_HOST): Request {
  return new Request(url, { method: "POST", headers: { host: HOST, ...headers } });
}

async function adminCookie(): Promise<string> {
  return (await createSession(await signIn(await createTestAccount({ admin: true })))).value;
}

async function refusal(result: Awaited<ReturnType<typeof requireAdminRequest>>) {
  expect(result.ok).toBe(false);
  const { response } = result as { ok: false; response: Response };
  return { response, body: await response.json() };
}

describe("requireAdminRequest checks the Origin before the session (9.13)", () => {
  it.each([
    ["without an Origin header", {}],
    ["with Origin: null", { origin: "null" }],
    ["with an Origin of another site", { origin: "https://situs-lain.example.test" }],
    ["with an Origin of the same name on another port", { origin: `https://${HOST}:8443` }],
    ["with an Origin that is not a URL", { origin: "bukan url" }],
  ])("answers 403 FORBIDDEN %s", async (_name, headers) => {
    const { response, body } = await refusal(await requireAdminRequest(request(headers)));
    expect(response.status).toBe(403);
    expect(body).toEqual({ error: { code: "FORBIDDEN", message: FORBIDDEN_ORIGIN_MESSAGE } });
    expect(response.headers.get("content-type")).toBe(JSON_CONTENT_TYPE);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("answers 403, not 503, and never asks Authentication, when the Origin is wrong and Authentication is down", async () => {
    const cookie = await adminCookie();
    target.auth = authAt(closedPort);
    target.calls = 0;

    const { response } = await refusal(
      await requireAdminRequest(request({ origin: "https://situs-lain.example.test", cookie: `__session=${cookie}` })),
    );

    expect(response.status).toBe(403);
    expect(target.calls).toBe(0);
  });

  it("answers 403 for a valid admin session from another site", async () => {
    const cookie = await adminCookie();
    const { response } = await refusal(
      await requireAdminRequest(request({ origin: "https://situs-lain.example.test", cookie: `__session=${cookie}` })),
    );
    expect(response.status).toBe(403);
  });
});

describe("requireAdminRequest without a valid session (9.14, T23)", () => {
  const sameOrigin = { origin: `https://${HOST}` };

  it("answers 401 without a cookie and sets no cookie", async () => {
    const { response, body } = await refusal(await requireAdminRequest(request(sameOrigin)));
    expect(response.status).toBe(401);
    expect(body).toEqual({ error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("answers 401 for a cookie that is not valid and removes it", async () => {
    const { response } = await refusal(
      await requireAdminRequest(request({ ...sameOrigin, cookie: "lain=1; __session=bukan-cookie" })),
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBe(CLEAR_SESSION_COOKIE);
    expect(CLEAR_SESSION_COOKIE).toBe("__session=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax");
  });

  it("answers 401 for an account without the admin claim and removes the cookie", async () => {
    const cookie = await sessionCookieFor(await createTestAccount({ admin: false }));
    const { response } = await refusal(await requireAdminRequest(request({ ...sameOrigin, cookie: `__session=${cookie}` })));
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBe(CLEAR_SESSION_COOKIE);
  });
});

describe("requireAdminRequest when the session cannot be checked (9.16, T22, T23)", () => {
  const sameOrigin = { origin: `https://${HOST}` };

  it("answers 503 and leaves the cookie alone when nothing listens", async () => {
    const cookie = await adminCookie();
    target.auth = authAt(closedPort);
    const { response, body } = await refusal(
      await requireAdminRequest(request({ ...sameOrigin, cookie: `__session=${cookie}` })),
    );
    expect(response.status).toBe(503);
    expect(body).toEqual({ error: { code: "SERVICE_UNAVAILABLE", message: AUTH_UNAVAILABLE_MESSAGE } });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it(
    "answers 503 after the deadline and leaves the cookie alone when nothing answers",
    async () => {
      const cookie = await adminCookie();
      target.auth = authAt(silent.port);
      const { value, ms } = await timeResolved(() =>
        withShortDeadlines(() => requireAdminRequest(request({ ...sameOrigin, cookie: `__session=${cookie}` }))),
      );
      expectShortDeadline(ms, AUTH_TIMEOUT_MS);
      const { response } = await refusal(value);
      expect(response.status).toBe(503);
      expect(response.headers.get("set-cookie")).toBeNull();
    },
  );
});

describe("requireAdminRequest with a valid session", () => {
  it("lets a same-origin request of an admin through", async () => {
    const account = await createTestAccount({ admin: true });
    const cookie = (await createSession(await signIn(account))).value;
    const result = await requireAdminRequest(request({ origin: `https://${HOST}`, cookie: `__session=${cookie}` }));
    expect(result).toEqual({ ok: true, session: { status: "valid", uid: account.uid } });
  });

  it("compares the host without regard to letter case", async () => {
    const cookie = await adminCookie();
    const result = await requireAdminRequest(
      request({ origin: `https://${HOST.toUpperCase()}`, cookie: `__session=${cookie}` }),
    );
    expect(result.ok).toBe(true);
  });
});

describe("requireAdminRequest with allowMissingOriginOnGet (business-indicators BI6)", () => {
  it("allows same-origin GET without Origin when session is valid, but refuses cross-site or POST", async () => {
    const cookie = await adminCookie();
    const getReq = new Request(`https://${HOST}/pengelola/indikator/unduh?jenis=status`, {
      method: "GET",
      headers: { host: HOST, "sec-fetch-site": "same-origin", cookie: `__session=${cookie}` },
    });
    expect((await requireAdminRequest(getReq, { allowMissingOriginOnGet: true })).ok).toBe(true);

    const crossSite = new Request(`https://${HOST}/pengelola/indikator/unduh?jenis=status`, {
      method: "GET",
      headers: { host: HOST, "sec-fetch-site": "cross-site", cookie: `__session=${cookie}` },
    });
    const crossRefusal = await refusal(await requireAdminRequest(crossSite, { allowMissingOriginOnGet: true }));
    expect(crossRefusal.response.status).toBe(403);

    const postWithoutOrigin = request({ cookie: `__session=${cookie}` });
    const postRefusal = await refusal(
      await requireAdminRequest(postWithoutOrigin, { allowMissingOriginOnGet: true }),
    );
    expect(postRefusal.response.status).toBe(403);
  });
});
