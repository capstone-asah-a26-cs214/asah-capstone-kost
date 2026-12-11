import { expect, test, type Page } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, SERVERS, serverUrl } from "./env";
import { sessionCookieOf } from "./sign-in-helpers";

// admin-auth task 8 (R4, R5.3, R6): the panel header with "Keluar" on every
// panel page, in the built server, on a 360 px phone screen.

const ORIGIN = serverUrl(SERVERS[0].port);
const PANEL_TITLE = "Ringkasan kamar";
const FAILURE_TITLE = "Sesi belum bisa diperiksa";
const NOT_SIGNED_IN = "Sesi pengelola tidak sah atau sudah berakhir. Silakan masuk lagi.";
const NOTICE = "Anda sudah keluar di perangkat ini.";
const SIGN_IN_URL = /\/pengelola\/masuk$/;

const signOutButton = (page: Page) => page.getByRole("button", { name: "Keluar", exact: true });

async function waitForNextSecond(sessionCookie: string): Promise<void> {
  const payload = JSON.parse(Buffer.from(sessionCookie.split(".")[1], "base64url").toString("utf8")) as { auth_time: number };
  while (Math.floor(Date.now() / 1000) <= payload.auth_time) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

// panel-figma-v4 Task 4 (R5, K10, Q6) replaced the dark panel header of
// admin-auth A3 and A13: the panel navigation leads to the room list, and
// "Keluar" sits in the blue phone header of the dashboard, on Lainnya, and
// in the side menu (e2e/panel-nav.spec.ts tests all three).
test.describe("the panel navigation and Keluar (R4.1; panel-figma-v4 R5)", () => {
  test("shows the room list link and Keluar without account data, and fits 360 px", async ({ page, context }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola");
    await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Navigasi panel" });
    await expect(nav.getByRole("link", { name: "Kamar" })).toHaveAttribute("href", "/pengelola/kamar");
    await expect(nav.getByRole("link", { name: "Beranda" })).toHaveAttribute("href", "/pengelola");
    await expect(signOutButton(page)).toBeEnabled();
    const box = await signOutButton(page).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    // The navigation and the header hold no account data.
    expect(await nav.innerText()).not.toContain(account.email);
    expect(await page.getByTestId("dashboard-header").innerText()).not.toContain(account.email);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
  });

  // Replaces "keeps every header control at least 44 px high on the dark
  // header (R6.6, A13)": every navigation control is 44 px at 360 and 1280
  // px, and the dark header is gone.
  test("keeps every navigation control at least 44 px high, and has no dark header (R6.6; panel-figma-v4 R4.6, R5.1)", async ({
    page,
    context,
  }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    for (const [width, count] of [
      // Four tabs.
      [360, 4],
      // Brand link, ten menu items, "Lihat katalog publik", and Keluar.
      [1280, 13],
    ] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/pengelola");
      await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
      const controls = page.getByRole("navigation", { name: "Navigasi panel" }).locator("a, button");
      expect(await controls.count(), `${width} px`).toBe(count);
      for (const height of await controls.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height))) {
        expect(height, `${width} px`).toBeGreaterThanOrEqual(44);
      }
      expect(await page.locator(".bg-panel-bg").count()).toBe(0);
    }
  });
});

test.describe("signing out (R4)", () => {
  test("shows the loading state, calls the action once, and arrives at the sign-in page without the cookie (R4.1 to R4.3, R6.2)", async ({
    page,
    context,
  }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola");
    await expect(signOutButton(page)).toBeEnabled();

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let posts = 0;
    await page.route("**/pengelola", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      posts += 1;
      await held;
      await route.continue();
    });

    await signOutButton(page).click();
    const busy = page.getByRole("button", { name: "Keluar…" });
    await expect(busy).toBeDisabled();
    // A second press while it runs does nothing.
    await busy.click({ force: true, timeout: 2_000 }).catch(() => undefined);
    release();

    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
    expect(posts).toBe(1);
    expect(await sessionCookieOf(context, ORIGIN)).toBeUndefined();
  });

  test("after signing out, Back and opening the panel again show the sign-in page, not panel data (R4.4)", async ({
    page,
    context,
  }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    // Revocation counts in whole seconds (project-foundation design, Risks):
    // sign out in a later second than the sign-in, so the old cookie is
    // refused afterwards.
    await waitForNextSecond(account.sessionCookie);
    await page.goto("/pengelola");
    await signOutButton(page).click();
    await expect(page).toHaveURL(SIGN_IN_URL);

    await page.goBack();
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);

    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
    // The old session cookie is no longer accepted either (8.7).
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
  });

  test("shows the message of a failed sign-out, and the button can be pressed again (R4.5)", async ({ page, context }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola");
    await expect(signOutButton(page)).toBeEnabled();

    // The session is gone before the press, so adminAction() answers with a
    // failure result instead of signing out.
    await context.clearCookies();
    await signOutButton(page).click();
    await expect(page.getByRole("alert").filter({ hasText: NOT_SIGNED_IN })).toBeVisible();
    await expect(page).toHaveURL(/\/pengelola$/);
    await expect(signOutButton(page)).toBeEnabled();
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);

    await signOutButton(page).click();
    await expect(page.getByRole("alert").filter({ hasText: NOT_SIGNED_IN })).toBeVisible();
  });

  test("on the page whose session cannot be checked, Keluar signs this device out with the notice (R4.3, A3)", async ({
    page,
    context,
  }) => {
    const base = serverUrl(AUTH_DOWN_SERVER.port);
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto(`${base}/pengelola`);
    await expect(page.getByRole("heading", { name: FAILURE_TITLE })).toBeVisible();
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);

    await signOutButton(page).click();
    await expect(page).toHaveURL(`${base}/pengelola/masuk?keluar=perangkat-ini`);
    await expect(page.getByText(NOTICE)).toBeVisible();
    expect(await sessionCookieOf(context, base)).toBeUndefined();
  });
});

test.describe("a panel page without a session (R5.3)", () => {
  test("arrives at the sign-in page on a 360 px screen without panel data", async ({ page }) => {
    await page.goto("/pengelola");
    await expect(page).toHaveURL(SIGN_IN_URL);
    await expect(page.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
    await expect(page.getByRole("heading", { name: PANEL_TITLE })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Keluar", exact: true })).toHaveCount(0);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
  });
});
