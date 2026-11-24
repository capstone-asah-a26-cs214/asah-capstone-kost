import { expect, test, type APIResponse, type Page, type Response } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, serverUrl } from "./env";

// Task 32 (8.5, 8.9, 8.19): the minimal panel page and its failure page in
// the built server, on a 360 px phone screen. The sign-in page itself is
// tested in e2e/sign-in.spec.ts (spec admin-auth); here only arriving at
// /pengelola/masuk counts.
//
// Since room-dashboard (D5), /pengelola is the dashboard with the heading
// "Ringkasan kamar". The checks that the page is not shown keep the heading
// without exact matching, so "Ringkasan kamar belum bisa dimuat" counts too;
// each was proven able to fail (room-dashboard task 4, N1 to N3).

const PANEL_TITLE = "Ringkasan kamar";
const FAILURE_TITLE = "Sesi belum bisa diperiksa";
const SIGN_IN_URL = /\/pengelola\/masuk$/;

const cacheControl = (response: Response | APIResponse | null) => response?.headers()["cache-control"] ?? "";

async function pageWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth);
}

test.describe("the panel page without a valid session (8.5)", () => {
  test("without a cookie, proxy.ts sends the browser to /pengelola/masuk", async ({ page }) => {
    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
  });

  test("with a made-up cookie that gets past proxy.ts, the page sends the browser to /pengelola/masuk", async ({
    page,
    context,
    request,
  }) => {
    await setSessionCookie(context, "bukan-cookie-sah");
    const response = await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
    // The redirect happens after the shell was sent (design "Status halaman
    // gagal"), so the first response is the panel route itself.
    expect(cacheControl(response)).toContain("no-store");

    // Without a browser running the page, the HTML holds no panel content.
    const html = await request.get("/pengelola", { headers: { cookie: "__session=bukan-cookie-sah" }, maxRedirects: 0 });
    expect(await html.text()).not.toContain(PANEL_TITLE);
    expect(cacheControl(html)).toContain("no-store");
  });

  test("with the session of an account without the admin claim, the page sends the browser to /pengelola/masuk", async ({
    page,
    context,
  }) => {
    const account = await accountWithSession({ admin: false });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
  });
});

test.describe("the panel page with a valid session", () => {
  test("shows the panel, is not stored, and fits 360 px", async ({ page, context, request }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    const response = await page.goto("/pengelola");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/pengelola$/);
    await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: FAILURE_TITLE })).toHaveCount(0);
    expect(cacheControl(response)).toContain("no-store");
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);

    // The loading view is in the HTML sent before the session check (17.5).
    const html = await request.get("/pengelola", { headers: { cookie: `__session=${account.sessionCookie}` } });
    expect(await html.text()).toContain("Memuat ringkasan kamar…");
  });
});

test.describe("the panel page when Firebase Authentication cannot be reached (8.9, 8.19)", () => {
  const base = serverUrl(AUTH_DOWN_SERVER.port);

  test("shows the failure page with status 200, keeps the cookie and the URL, and shows no panel data", async ({
    page,
    context,
    request,
  }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);

    const response = await page.goto(`${base}/pengelola`);
    // Not 503: with Cache Components the status is sent before the check.
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: FAILURE_TITLE })).toBeVisible();
    await expect(page.getByText("Coba lagi beberapa saat lagi.")).toBeVisible();
    await expect(page).toHaveURL(`${base}/pengelola`);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
    expect(cacheControl(response)).toContain("no-store");
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);

    const robots = await page
      .locator('meta[name="robots"]')
      .evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);

    const cookies = await context.cookies(base);
    expect(cookies.find((cookie) => cookie.name === "__session")?.value).toBe(account.sessionCookie);

    // Nothing of the session reaches the page: not the email, not the uid.
    const rendered = await page.content();
    expect(rendered).not.toContain(account.email);
    expect(rendered).not.toContain(account.uid);

    const html = await request.get(`${base}/pengelola`, {
      headers: { cookie: `__session=${account.sessionCookie}` },
      maxRedirects: 0,
    });
    expect(html.status()).toBe(200);
    expect(cacheControl(html)).toContain("no-store");
    expect(html.headers()["set-cookie"] ?? "").not.toContain("__session");
    const text = await html.text();
    expect(text).toContain(FAILURE_TITLE);
    expect(text).not.toContain(PANEL_TITLE);
    expect(text).not.toContain(account.email);
    expect(text).not.toContain(account.uid);
  });
});
