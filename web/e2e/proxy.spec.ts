import { expect, test } from "@playwright/test";

// Task 31 (8.10, 8.11, T29): proxy.ts in the built server. Redirects are not
// followed, so the response of proxy.ts itself is seen. The sign-in page
// belongs to spec admin-auth and does not exist yet, so /pengelola/masuk
// answers 404 here.

test.describe("proxy.ts in the built server", () => {
  test("sends a panel page request without the cookie to /pengelola/masuk with 307", async ({ request }) => {
    for (const pathname of ["/pengelola", "/pengelola/apa-saja", "/pengelola/kamar/A-01"]) {
      const response = await request.get(pathname, { maxRedirects: 0 });
      expect(response.status(), pathname).toBe(307);
      expect(response.headers()["location"], pathname).toBe("/pengelola/masuk");
    }
  });

  test("does not redirect /pengelola/masuk", async ({ request }) => {
    const response = await request.get("/pengelola/masuk?keluar=perangkat-ini", { maxRedirects: 0 });
    expect(response.status()).not.toBe(307);
    expect(response.headers()["location"]).toBeUndefined();
  });

  test("does not run on /api/... or on public pages", async ({ request }) => {
    for (const pathname of ["/api/tidak-ada", "/api/admin/rooms/A-01/photos", "/pengelolaan", "/health"]) {
      const response = await request.get(pathname, { maxRedirects: 0 });
      expect(response.status(), pathname).not.toBe(307);
      expect(response.headers()["location"], pathname).toBeUndefined();
    }
  });

  test("passes a request with a cookie on to the page", async ({ request }) => {
    const response = await request.get("/pengelola/apa-saja", {
      maxRedirects: 0,
      headers: { cookie: "__session=bukan-cookie-sah" },
    });
    // No panel page exists at this path, so the page answers 404; the point is
    // that proxy.ts did not redirect.
    expect(response.status()).not.toBe(307);
    expect(response.headers()["location"]).toBeUndefined();
  });
});
