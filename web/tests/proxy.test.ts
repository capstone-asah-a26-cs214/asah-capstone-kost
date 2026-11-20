import { readFileSync } from "node:fs";
import path from "node:path";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { SESSION_COOKIE_NAME, SIGN_IN_PATH } from "@/lib/server/auth";
import { config, proxy } from "@/proxy";
import { webRoot } from "./helpers/repo-files";

// Task 31, requirements 8.10 and 8.11, design T29. proxy.ts only looks at
// whether the session cookie is there; the panel page, action, or route
// handler checks the session itself.

// Not 127.0.0.1: NextURL turns that host into "localhost". The Location the
// built server really sends is checked in e2e/proxy.spec.ts.
const ORIGIN = "https://kost.example.test";

function request(pathname: string, init: { method?: string; cookie?: string } = {}): NextRequest {
  const headers = new Headers();
  if (init.cookie !== undefined) headers.set("cookie", init.cookie);
  return new NextRequest(`${ORIGIN}${pathname}`, { method: init.method ?? "GET", headers });
}

// NextResponse.next() marks the response with this header.
const passesOn = (response: Response) => response.headers.get("x-middleware-next") === "1";

describe("requests for panel pages without the session cookie (8.10)", () => {
  it.each(["/pengelola", "/pengelola/", "/pengelola/kamar", "/pengelola/kamar/A-01", "/pengelola/kamar?kode=A-01"])(
    "%s goes to the sign-in page with 307",
    (pathname) => {
      const response = proxy(request(pathname));
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(`${ORIGIN}${SIGN_IN_PATH}`);
    },
  );

  it("treats an empty cookie as no cookie", () => {
    const response = proxy(request("/pengelola", { cookie: `${SESSION_COOKIE_NAME}=` }));
    expect(response.status).toBe(307);
  });

  it("redirects HEAD as it redirects GET", () => {
    expect(proxy(request("/pengelola", { method: "HEAD" })).status).toBe(307);
  });

  it("does not count another cookie", () => {
    expect(proxy(request("/pengelola", { cookie: "visitor=abc; __sessionx=abc" })).status).toBe(307);
  });
});

describe("requests proxy.ts passes on", () => {
  it.each(["/pengelola/masuk", "/pengelola/masuk?keluar=perangkat-ini", "/pengelola/masuk/lupa"])(
    "%s, the sign-in page, without a cookie",
    (pathname) => {
      const response = proxy(request(pathname));
      expect(passesOn(response)).toBe(true);
      expect(response.headers.get("location")).toBeNull();
    },
  );

  it("does not treat a path that only starts like the sign-in page as the sign-in page", () => {
    expect(proxy(request("/pengelola/masukan")).status).toBe(307);
  });

  it("passes on any cookie value, valid or not, to the check of the page (8.11)", () => {
    for (const value of ["bukan-cookie-sah", "a.b.c"]) {
      const response = proxy(request("/pengelola", { cookie: `visitor=x; ${SESSION_COOKIE_NAME}=${value}` }));
      expect(passesOn(response), value).toBe(true);
    }
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("passes on %s without a cookie, for adminAction() to refuse (T29)", (method) => {
    expect(passesOn(proxy(request("/pengelola", { method })))).toBe(true);
  });
});

describe("the paths proxy.ts runs on (8.11)", () => {
  const matches = (pathname: string) => unstable_doesMiddlewareMatch({ config, url: `${ORIGIN}${pathname}` });

  it.each(["/pengelola", "/pengelola/", "/pengelola/masuk", "/pengelola/kamar/A-01", "/pengelola/x/y/z"])(
    "runs on %s",
    (pathname) => {
      expect(matches(pathname)).toBe(true);
    },
  );

  it.each([
    "/api/admin/rooms/A-01/photos",
    "/api/chat",
    "/api/pengelola",
    "/",
    "/kamar/A-01",
    "/foto/rooms/A-01/x/thumb.webp",
    "/health",
    "/pengelolaan",
    "/_next/static/chunks/app.js",
  ])("does not run on %s", (pathname) => {
    expect(matches(pathname)).toBe(false);
  });
});

describe("proxy.ts checks no session (8.11)", () => {
  const source = readFileSync(path.join(webRoot, "proxy.ts"), "utf8");
  const imports = [...source.matchAll(/^import[^;]*?from\s+["']([^"']+)["']/gm)].map((match) => match[1]);

  it("imports only next/server and lib/panel-routes", () => {
    expect(imports.sort()).toEqual(["@/lib/panel-routes", "next/server"]);
  });

  it("uses the names lib/server/auth.ts uses", async () => {
    const routes = await import("@/lib/panel-routes");
    expect(routes.SESSION_COOKIE_NAME).toBe(SESSION_COOKIE_NAME);
    expect(routes.SIGN_IN_PATH).toBe(SIGN_IN_PATH);
  });
});
