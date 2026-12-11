import { expect, test, type Request } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, SERVERS, SIGN_IN_LOG_SERVER, serverUrl } from "./env";
import {
  accountWithPassword,
  browserStorage,
  containsAny,
  isAuthRequest,
  openReset,
  passwordResetCodesFor,
  RESET_REQUEST,
  sessionCookieOf,
  SIGN_IN_REQUEST,
  signInWith,
  waitForForm,
} from "./sign-in-helpers";
import { expectFitsPhoneWidth, expectTouchTargets } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// admin-auth task 5 (R1, R2, R6): the sign-in page and its form in the built
// server, on a 360 px phone screen, against the Authentication emulator.

const ORIGIN = serverUrl(SERVERS[0].port);
const PANEL_TITLE = "Ringkasan kamar";
const WRONG = "Email atau kata sandi salah.";
const NOT_ADMIN = "Akun ini tidak punya akses pengelola.";
const DISABLED = "Akun ini dinonaktifkan. Hubungi pemilik proyek.";
const OFFLINE = "Tidak bisa terhubung ke layanan masuk. Periksa sambungan, lalu coba lagi.";
const NO_SCRIPT = "Masuk membutuhkan JavaScript. Aktifkan JavaScript di browser, lalu muat ulang halaman ini.";
const NOTICE = "Anda sudah keluar di perangkat ini.";
const MANAGER_ONLY = "Halaman ini hanya untuk pengelola Kost Umik Susi.";
const HEARTBEAT_DATABASE = "firebase-heartbeat-database";
const RESET_SENT =
  "Bila email itu terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk dan folder spam.";
const RESET_OFFLINE =
  "Tidak bisa terhubung ke layanan masuk. Permintaan belum terkirim. Periksa sambungan, lalu coba lagi.";

const signInButton = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Masuk", exact: true });
const pageWidth = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.scrollWidth);

test.describe("the sign-in page (R1)", () => {
  test("shows the form with visible labels and no way to sign up, and fits 360 px (R1.1, R2.12, R6.1)", async ({ page }) => {
    const response = await page.goto("/pengelola/masuk");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
    await waitForForm(page);
    await expect(page.getByLabel("Email")).toHaveAttribute("autocomplete", "username");
    await expect(page.getByLabel("Kata sandi", { exact: true })).toHaveAttribute("autocomplete", "current-password");
    await expect(page.getByLabel("Kata sandi", { exact: true })).toHaveAttribute("type", "password");
    const text = (await page.locator("body").innerText()).toLowerCase();
    for (const word of ["daftar", "buat akun", "registrasi"]) expect(text).not.toContain(word);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
  });

  test("is not indexed and not stored, and shows a loading view before the form (R1.5, R6.2)", async ({ page, request }) => {
    const answer = await request.get("/pengelola/masuk");
    expect(answer.headers()["cache-control"] ?? "").toContain("no-store");
    const html = await answer.text();
    expect(html).toContain("Memuat halaman masuk…");
    await page.goto("/pengelola/masuk");
    const robots = await page.locator('meta[name="robots"]').evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
    expect(robots.length).toBeGreaterThan(0);
    for (const content of robots) expect(content).toMatch(/noindex/);
  });

  test("shows only the application's notice for keluar=perangkat-ini, and nothing for other values (R1.4)", async ({ page }) => {
    await page.goto("/pengelola/masuk?keluar=perangkat-ini");
    await expect(page.getByText(NOTICE)).toBeVisible();
    await page.goto("/pengelola/masuk?keluar=%3Cb%3Epesan-lain%3C%2Fb%3E");
    await waitForForm(page);
    await expect(page.getByText(NOTICE)).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toContain("pesan-lain");
  });

  test("sends a manager with a valid session to the panel, except with keluar (R1.6)", async ({ page, context }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto("/pengelola/masuk");
    await expect(page).toHaveURL(/\/pengelola$/);
    await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();

    await page.goto("/pengelola/masuk?keluar=perangkat-ini");
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page).toHaveURL(/\/pengelola\/masuk\?keluar=perangkat-ini$/);
  });

  test("shows the form and keeps the cookie when the session cannot be checked (R1.7)", async ({ page, context }) => {
    const base = serverUrl(AUTH_DOWN_SERVER.port);
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    await page.goto(`${base}/pengelola/masuk`);
    await waitForForm(page);
    await expect(page).toHaveURL(`${base}/pengelola/masuk`);
    expect(await sessionCookieOf(context, base)).toBe(account.sessionCookie);
  });

  // Without JavaScript the form inside Suspense never shows (A2, changed
  // after task 5). Playwright does not render the content of <noscript> when
  // JavaScript is off, so the note and the disabled controls are checked in
  // the HTML itself, and the browser is checked for sending nothing.
  test("without JavaScript, says JavaScript is needed and cannot send anything (R1.8, A2)", async ({ browser, request }) => {
    const html = await (await request.get("/pengelola/masuk")).text();
    const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
    expect(noscript).toContain(NO_SCRIPT);
    const controls = [...html.matchAll(/<(input|button)\b[^>]*>/g)].map((match) => match[0]);
    expect(controls.length).toBeGreaterThanOrEqual(3);
    for (const control of controls) expect(control, control).toMatch(/\sdisabled(=""|\s|>)/);
    const form = html.match(/<form\b[^>]*>/)?.[0] ?? "";
    expect(form).not.toBe("");
    expect(form).not.toMatch(/\s(action|method)=/);

    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 780 } });
    const page = await context.newPage();
    const requests: Request[] = [];
    page.on("request", (sent) => requests.push(sent));
    await page.goto(`${ORIGIN}/pengelola/masuk`);
    await expect(page.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
    await expect(page.getByText("Memuat halaman masuk… (membutuhkan JavaScript)")).toBeVisible();
    // The form is not on screen, so nothing can be typed or sent.
    await expect(page.getByLabel("Email")).toBeHidden();
    await page.keyboard.press("Enter");
    expect(requests.filter((sent) => sent.method() !== "GET").map((sent) => sent.url())).toEqual([]);
    expect(requests.map((sent) => sent.url()).filter((url) => /[?&](email|password)=/.test(url))).toEqual([]);
    expect(requests.filter(isAuthRequest).map((sent) => sent.url())).toEqual([]);
    await expect(page).toHaveURL(`${ORIGIN}/pengelola/masuk`);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
    await context.close();
  });

  // admin-auth task 10: the layout of docs/tampilan.md (R1.10, R6.5, R6.6;
  // A14).
  test("says the page is for the manager only and links to the catalogue, also without JavaScript (R1.10)", async ({
    browser,
    request,
  }) => {
    const html = await (await request.get("/pengelola/masuk")).text();
    expect(html).toContain(MANAGER_ONLY);
    expect(html).toMatch(/<a\b[^>]*href="\/"[^>]*>Lihat katalog kamar/);

    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 780 } });
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/pengelola/masuk`);
    await expect(page.getByText(MANAGER_ONLY)).toBeVisible();
    await expect(page.getByRole("link", { name: "Lihat katalog kamar" })).toHaveAttribute("href", "/");
    await context.close();
  });

  test("has controls of at least 44 px, a Masuk button of 48 to 52 px, and no sideways scrolling, also in the reset form (R6.1, R6.6)", async ({
    page,
  }) => {
    await page.goto("/pengelola/masuk");
    await waitForForm(page);
    await expectTouchTargets(page);
    const masuk = await signInButton(page).boundingBox();
    expect(masuk?.height ?? 0).toBeGreaterThanOrEqual(48);
    expect(masuk?.height ?? 0).toBeLessThanOrEqual(52);
    const eye = await page.getByRole("button", { name: "Tampilkan kata sandi" }).boundingBox();
    expect(eye?.width ?? 0).toBeGreaterThanOrEqual(44);
    await expectFitsPhoneWidth(page);

    // The text button keeps the old name inside its new one.
    await expect(page.getByRole("button", { name: "Lupa kata sandi?", exact: true })).toBeVisible();
    await openReset(page);
    await expectTouchTargets(page);
    const send = await page.getByRole("button", { name: "Kirim tautan atur ulang" }).boundingBox();
    expect(send?.height ?? 0).toBeGreaterThanOrEqual(48);
    expect(send?.height ?? 0).toBeLessThanOrEqual(52);
    await expectFitsPhoneWidth(page);
  });
});

// panel-figma-v4 Task 5 (R6.1, R6.5; design 6.6): the v4 sign-in card. Only
// the look changed, so the tests above stay as they were.
test.describe("the v4 sign-in card (panel-figma-v4 R6)", () => {
  // Every visible control whose background is the blue or the yellow fill.
  const filledControls = (page: import("@playwright/test").Page) =>
    page.locator("main a:visible, main button:visible").evaluateAll((elements) =>
      elements
        .filter((element) => ["rgb(37, 99, 235)", "rgb(255, 200, 61)"].includes(getComputedStyle(element).backgroundColor))
        .map((element) => (element.textContent ?? "").trim()),
    );

  test("shows the logo, the kost name, and Panel pengelola in one card, with one blue button and no panel navigation (R6.1, R6.5)", async ({
    page,
  }) => {
    await page.goto("/pengelola/masuk");
    await waitForForm(page);
    const heading = page.getByRole("heading", { name: "Masuk pengelola", level: 1 });
    const card = page.locator("main > div > div").first();
    await expect(card).toContainText("Kost Umik Susi");
    await expect(card).toContainText("Panel pengelola");
    await expect(card.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
    await expect(card.getByLabel("Email")).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Navigasi panel" })).toHaveCount(0);
    // The button turns blue with a short colour transition once enabled.
    await expect.poll(() => filledControls(page)).toEqual(["Masuk"]);
    const eye = await page.getByRole("button", { name: "Tampilkan kata sandi" }).boundingBox();
    expect(eye?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(eye?.height ?? 0).toBeGreaterThanOrEqual(44);
    // The fields have the control-line edge.
    expect(await page.getByLabel("Email").evaluate((element) => getComputedStyle(element).borderTopColor)).toBe(
      "rgb(123, 138, 163)",
    );
    await expectFitsPhoneWidth(page);
  });

  test("opens the reset form from Lupa kata sandi? and goes back with Kembali ke masuk, both 44 px text links (R6.2)", async ({
    page,
  }) => {
    await page.goto("/pengelola/masuk");
    await waitForForm(page);
    const forgot = page.getByRole("button", { name: "Lupa kata sandi?", exact: true });
    expect((await forgot.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await forgot.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
    await openReset(page);
    await expect.poll(() => filledControls(page)).toEqual(["Kirim tautan atur ulang"]);
    const back = page.getByRole("button", { name: "Kembali ke masuk" });
    expect((await back.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await back.evaluate((element) => getComputedStyle(element).color)).toBe("rgb(37, 99, 235)");
    await expectFitsPhoneWidth(page);
    await back.click();
    await expect(signInButton(page)).toBeVisible();
    await expect(page.getByLabel("Kata sandi", { exact: true })).toBeVisible();
  });
});

test.describe("signing in (R2)", () => {
  test("succeeds with an admin account, shows the loading state, and sends one request only (R2.1, R2.2, R6.2)", async ({
    page,
    context,
  }) => {
    const account = await accountWithPassword({ admin: true });
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let signInRequests = 0;
    await page.route(SIGN_IN_REQUEST, async (route) => {
      signInRequests += 1;
      await held;
      await route.continue();
    });

    await page.goto("/pengelola/masuk");
    await signInWith(page, account.email, account.password);
    await expect(page.getByRole("button", { name: "Memproses…" })).toBeDisabled();
    // A second submit while the first is running is ignored.
    await page.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
    release();

    await expect(page).toHaveURL(/\/pengelola$/);
    await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
    expect(signInRequests).toBe(1);
    expect(await sessionCookieOf(context, ORIGIN)).toBeTruthy();
  });

  test("gives one message for a wrong password and an unknown email, keeps the email, and sets no cookie (R2.3, R2.13, A7)", async ({
    page,
    context,
  }) => {
    const account = await accountWithPassword({ admin: true });
    await page.goto("/pengelola/masuk");

    await signInWith(page, account.email, "kata-sandi-salah");
    const alert = page.getByRole("alert").filter({ hasText: WRONG });
    await expect(alert).toBeVisible();
    const wrongPasswordText = await alert.innerText();
    await expect(page.getByLabel("Email")).toHaveValue(account.email);
    await expect(page.getByLabel("Kata sandi", { exact: true })).toHaveValue("");

    const unknown = `tidak-terdaftar-${Date.now()}@example.test`;
    await signInWith(page, unknown, "apa-saja");
    await expect(page.getByRole("alert").filter({ hasText: WRONG })).toBeVisible();
    expect(await page.getByRole("alert").filter({ hasText: WRONG }).innerText()).toBe(wrongPasswordText);
    expect(await page.locator("body").innerText()).not.toContain(unknown.split("@")[0] + "@");

    expect(await sessionCookieOf(context, ORIGIN)).toBeUndefined();
    await expect(page).toHaveURL(/\/pengelola\/masuk$/);
  });

  test("checks the fields in the browser without asking Firebase Authentication (R2.4)", async ({ page }) => {
    const authRequests: string[] = [];
    page.on("request", (request) => {
      if (isAuthRequest(request)) authRequests.push(request.url());
    });
    await page.goto("/pengelola/masuk");
    await waitForForm(page);
    await signInButton(page).click();
    await expect(page.getByText("Isi email akun pengelola.")).toBeVisible();
    await expect(page.getByText("Isi kata sandi.")).toBeVisible();
    await page.getByLabel("Email").fill("bukan-email");
    await page.getByLabel("Kata sandi", { exact: true }).fill("x");
    await signInButton(page).click();
    await expect(page.getByText("Tulis email dengan format yang benar, misalnya nama@contoh.com.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    expect(authRequests).toEqual([]);
  });

  test("shows the message of the server for an account without the admin claim, and sets no cookie (R2.5)", async ({
    page,
    context,
  }) => {
    const account = await accountWithPassword({ admin: false });
    await page.goto("/pengelola/masuk");
    await signInWith(page, account.email, account.password);
    await expect(page.getByRole("alert").filter({ hasText: NOT_ADMIN })).toBeVisible();
    expect(await sessionCookieOf(context, ORIGIN)).toBeUndefined();
    await expect(page).toHaveURL(/\/pengelola\/masuk$/);
  });

  test("tells a disabled account to contact the owner (R2.8)", async ({ page }) => {
    const account = await accountWithPassword({ admin: true, disabled: true });
    await page.goto("/pengelola/masuk");
    await signInWith(page, account.email, account.password);
    await expect(page.getByRole("alert").filter({ hasText: DISABLED })).toBeVisible();
  });

  test("asks to check the connection when Firebase Authentication cannot be reached, and keeps the email (R2.6)", async ({
    page,
  }) => {
    await page.route(SIGN_IN_REQUEST, (route) => route.abort("internetdisconnected"));
    await page.goto("/pengelola/masuk");
    await signInWith(page, "pengelola@example.test", "apa-saja");
    await expect(page.getByRole("alert").filter({ hasText: OFFLINE })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue("pengelola@example.test");
    await expect(signInButton(page)).toBeEnabled();
  });

  test("shows and hides the password with a button that does not send the form (R2.14)", async ({ page }) => {
    const authRequests: string[] = [];
    page.on("request", (request) => {
      if (isAuthRequest(request)) authRequests.push(request.url());
    });
    await page.goto("/pengelola/masuk");
    await waitForForm(page);
    const field = page.getByLabel("Kata sandi", { exact: true });
    await field.fill("rahasia-uji");
    const show = page.getByRole("button", { name: "Tampilkan kata sandi" });
    await expect(show).toHaveAttribute("aria-pressed", "false");
    const box = await show.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await show.click();
    await expect(field).toHaveAttribute("type", "text");
    const hide = page.getByRole("button", { name: "Sembunyikan kata sandi" });
    await expect(hide).toHaveAttribute("aria-pressed", "true");
    await hide.click();
    await expect(field).toHaveAttribute("type", "password");
    await expect(field).toHaveValue("rahasia-uji");
    expect(authRequests).toEqual([]);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
  });
});

test.describe("what the manager types stays out of logs, URLs, and storage (R2.10, R2.11)", () => {
  test.describe.configure({ mode: "serial" });
  let server: StandaloneProcess | null = null;

  test.beforeAll(async () => {
    server = await startStandalone({ port: SIGN_IN_LOG_SERVER.port, publicBaseUrl: SIGN_IN_LOG_SERVER.publicBaseUrl });
  });
  test.afterAll(async () => {
    await server?.stop().catch(() => undefined);
  });

  for (const scenario of ["success", "wrong password", "no admin claim"] as const) {
    test(`after ${scenario}, the email and password are in no log, URL, request to kost-web, or browser storage`, async ({
      page,
    }) => {
      if (!server) throw new Error("The server did not start.");
      const base = serverUrl(server.port);
      const account = await accountWithPassword({ admin: scenario !== "no admin claim" });
      const password = scenario === "wrong password" ? `Salah+${account.password}` : account.password;
      const typed = [account.email, password];

      const urls: string[] = [];
      const bodiesToKostWeb: string[] = [];
      page.on("request", (request) => {
        urls.push(request.url());
        if (request.url().startsWith(base)) bodiesToKostWeb.push(request.postData() ?? "");
      });
      page.on("framenavigated", (frame) => urls.push(frame.url()));
      await page.goto(`${base}/pengelola/masuk`);
      // The tokens the emulator hands the browser, to look for in storage.
      const signInAnswer = page.waitForResponse(
        (response) => SIGN_IN_REQUEST.test(response.url()) && response.request().method() === "POST",
      );
      await signInWith(page, account.email, password);
      const answer = (await (await signInAnswer).json().catch(() => ({}))) as { idToken?: string; refreshToken?: string };
      const tokens = [answer.idToken, answer.refreshToken].filter((token): token is string => Boolean(token));
      if (scenario === "success") {
        await expect(page).toHaveURL(`${base}/pengelola`);
        await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
      } else {
        const expected = scenario === "wrong password" ? WRONG : NOT_ADMIN;
        await expect(page.getByRole("alert").filter({ hasText: expected })).toBeVisible();
      }

      const storage = await browserStorage(page);
      expect(storage.localStorageKeys).toEqual([]);
      expect(storage.sessionStorageKeys).toEqual([]);
      console.info(`${scenario}: IndexedDB databases [${storage.indexedDbNames.join(", ")}]`);
      // The heartbeat database of @firebase/app is the only one allowed (A11).
      expect(storage.indexedDbNames.filter((name) => name !== HEARTBEAT_DATABASE)).toEqual([]);
      // When the heartbeat database is there, its records were read.
      if (storage.indexedDbNames.includes(HEARTBEAT_DATABASE)) expect(storage.text).toContain(`${HEARTBEAT_DATABASE}/`);
      if (scenario !== "wrong password") expect(tokens.length).toBe(2);
      const markers = [...typed, account.uid, ...tokens];
      expect(containsAny(storage.text, markers).map(() => "a marker of the account")).toEqual([]);

      expect(urls.length).toBeGreaterThan(0);
      expect(containsAny(urls.join("\n"), typed)).toEqual([]);
      // The email goes inside the signed ID token only; the password never
      // goes to kost-web at all.
      expect(containsAny(bodiesToKostWeb.join("\n"), typed)).toEqual([]);
      expect(containsAny(server.output(), typed)).toEqual([]);
    });
  }

  test("after a password reset, the email is in no log, URL, request to kost-web, or browser storage (admin-auth task 6)", async ({
    page,
  }) => {
    if (!server) throw new Error("The server did not start.");
    const base = serverUrl(server.port);
    const account = await accountWithPassword({ admin: true });
    const urls: string[] = [];
    const bodiesToKostWeb: string[] = [];
    page.on("request", (request) => {
      urls.push(request.url());
      if (request.url().startsWith(base)) bodiesToKostWeb.push(request.postData() ?? "");
    });
    page.on("framenavigated", (frame) => urls.push(frame.url()));

    await page.goto(`${base}/pengelola/masuk`);
    await openReset(page);
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
    await expect(page.getByRole("status").filter({ hasText: RESET_SENT })).toBeVisible();

    const storage = await browserStorage(page);
    expect(storage.localStorageKeys).toEqual([]);
    expect(storage.sessionStorageKeys).toEqual([]);
    console.info(`password reset: IndexedDB databases [${storage.indexedDbNames.join(", ")}]`);
    expect(storage.indexedDbNames.filter((name) => name !== HEARTBEAT_DATABASE)).toEqual([]);
    if (storage.indexedDbNames.includes(HEARTBEAT_DATABASE)) expect(storage.text).toContain(`${HEARTBEAT_DATABASE}/`);
    const markers = [account.email, account.uid];
    expect(containsAny(storage.text, markers).map(() => "a marker of the account")).toEqual([]);
    expect(containsAny(urls.join("\n"), [account.email])).toEqual([]);
    expect(containsAny(bodiesToKostWeb.join("\n"), [account.email])).toEqual([]);
    expect(containsAny(server.output(), [account.email])).toEqual([]);
  });
});

test.describe("forgetting the password (R3)", () => {
  test("opens from the sign-in form on the same page, without a route of its own (R1.1, A8)", async ({ page }) => {
    await page.goto("/pengelola/masuk");
    await openReset(page);
    await expect(page.getByRole("heading", { name: "Lupa kata sandi" })).toBeVisible();
    await expect(page).toHaveURL(/\/pengelola\/masuk$/);
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
    await page.getByRole("button", { name: "Kembali ke masuk" }).click();
    await waitForForm(page);
  });

  test("shows a loading state and sends one request only, then the success message (R3.1, R3.5, R6.2)", async ({ page }) => {
    const account = await accountWithPassword({ admin: true });
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let resetRequests = 0;
    await page.route(RESET_REQUEST, async (route) => {
      resetRequests += 1;
      await held;
      await route.continue();
    });
    await page.goto("/pengelola/masuk");
    await openReset(page);
    await page.getByLabel("Email").fill(account.email);
    await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
    await expect(page.getByRole("button", { name: "Mengirim…" })).toBeDisabled();
    await page.locator("form").evaluate((form: HTMLFormElement) => form.requestSubmit());
    release();
    await expect(page.getByRole("status").filter({ hasText: RESET_SENT })).toBeVisible();
    expect(resetRequests).toBe(1);
  });

  test("gives the same message for a registered and an unknown email, and the emulator holds a code for the registered one only (R3.2, R3.6, R3.7)", async ({
    page,
  }) => {
    const account = await accountWithPassword({ admin: true });
    const unknown = `tidak-terdaftar-${Date.now()}@example.test`;
    const texts: string[] = [];
    for (const email of [account.email, unknown]) {
      await page.goto("/pengelola/masuk");
      await openReset(page);
      await page.getByLabel("Email").fill(email);
      await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
      const status = page.getByRole("status").filter({ hasText: RESET_SENT });
      await expect(status).toBeVisible();
      texts.push(await status.innerText());
      await expect(page.getByRole("alert").filter({ hasText: /./ })).toHaveCount(0);
    }
    expect(texts[1]).toBe(texts[0]);

    const registered = await passwordResetCodesFor(account.email);
    expect(registered).toHaveLength(1);
    expect(await passwordResetCodesFor(unknown)).toHaveLength(0);
    // Neither the code nor its link reaches the page.
    const body = await page.content();
    expect(body).not.toContain(registered[0].oobCode);
    expect(body).not.toContain("oobCode");
  });

  test("checks the email in the browser without asking Firebase Authentication (R3.3)", async ({ page }) => {
    const authRequests: string[] = [];
    page.on("request", (request) => {
      if (isAuthRequest(request)) authRequests.push(request.url());
    });
    await page.goto("/pengelola/masuk");
    await openReset(page);
    await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
    await expect(page.getByText("Isi email akun pengelola.")).toBeVisible();
    await page.getByLabel("Email").fill("bukan-email");
    await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
    await expect(page.getByText("Tulis email dengan format yang benar, misalnya nama@contoh.com.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByRole("status").filter({ hasText: RESET_SENT })).toHaveCount(0);
    expect(authRequests).toEqual([]);
  });

  test("fails without a success message when Firebase Authentication cannot be reached (R3.4)", async ({ page }) => {
    await page.route(RESET_REQUEST, (route) => route.abort("internetdisconnected"));
    await page.goto("/pengelola/masuk");
    await openReset(page);
    await page.getByLabel("Email").fill("pengelola@example.test");
    await page.getByRole("button", { name: "Kirim tautan atur ulang" }).click();
    await expect(page.getByRole("alert").filter({ hasText: RESET_OFFLINE })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: RESET_SENT })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Kirim tautan atur ulang" })).toBeEnabled();
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);
  });
});
