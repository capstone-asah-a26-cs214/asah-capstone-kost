import { expect, test, type Page } from "@playwright/test";
import qrcode from "qrcode-generator";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, FIRESTORE_DOWN_SERVER, SERVER_ENV, SERVERS, serverUrl } from "./env";
import { clearFirestore, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-promotion Task 4 (R1 to R5): end-to-end verification of
// /pengelola/bagikan, /pengelola/poster, and /pengelola/poster/label at 360 px,
// 1280 px, and @media print against the standalone build and Firebase emulators.
// Every room is made up (codes E2E-PR-...); no price is Rp600 ribu.

const SIGN_IN_URL = /\/pengelola\/masuk$/;
const ROUTES = ["/pengelola/bagikan", "/pengelola/poster", "/pengelola/poster/label"] as const;
// 8 cm at CSS 96 dpi = 8 / 2.54 * 96 ≈ 302.36 px. Poster QR uses 9 cm (~340 px).
const MIN_PRINT_QR_PX = 302;

function expectedQrSvg(url: string): string {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}

function decodeDataUriSvg(src: string | null): string {
  expect(src).toBeTruthy();
  const prefix = "data:image/svg+xml;base64,";
  expect(src!.startsWith(prefix)).toBe(true);
  return Buffer.from(src!.slice(prefix.length), "base64").toString("utf8");
}

async function seedPromotionRooms(): Promise<void> {
  await seedRoom("E2E-PR-01", {
    roomType: "AC Deluxe",
    monthlyPrice: 1200000,
    hasAc: true,
    facilities: ["bed", "wardrobe", "private_bathroom", "wifi"],
    houseLocation: "front",
    status: "available",
  });
  await seedRoom("E2E-PR-02", {
    roomType: "Non-AC Standar",
    monthlyPrice: 750000,
    hasAc: false,
    facilities: ["bed", "wardrobe"],
    houseLocation: "back",
    status: "available",
  });
  await seedRoom("E2E-PR-03", {
    roomType: "Belum Konfirmasi",
    monthlyPrice: 800000,
    hasAc: true,
    status: "unconfirmed",
  });
  await seedRoom("E2E-PR-04", {
    roomType: "Terisi",
    monthlyPrice: 850000,
    hasAc: false,
    status: "occupied",
  });
  await seedRoom("E2E-PR-D1", {
    roomType: "Draf Tersedia",
    monthlyPrice: 900000,
    hasAc: true,
    status: "available",
    verificationStatus: "draft",
  });
  await seedRoom("E2E-PR-X1", {
    roomType: "Nonaktif Tersedia",
    monthlyPrice: 950000,
    hasAc: true,
    status: "available",
    isActive: false,
  });
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("access control and resilience for room-promotion pages (R4)", () => {
  test("redirects unauthenticated, forged-cookie, and non-admin requests to /pengelola/masuk without leaking content (R4.1, R4.3)", async ({
    page,
    context,
    request,
  }) => {
    await seedPromotionRooms();

    for (const route of ROUTES) {
      await context.clearCookies();
      await page.goto(route);
      await expect(page).toHaveURL(SIGN_IN_URL);
      await expect(page.getByText("E2E-PR-01")).toHaveCount(0);

      await setSessionCookie(context, "cookie-palsu");
      const forged = await page.goto(route);
      await expect(page).toHaveURL(SIGN_IN_URL);
      expect(forged?.headers()["cache-control"] ?? "").toContain("no-store");
      await expect(page.getByText("E2E-PR-01")).toHaveCount(0);

      const raw = await request.get(route, { headers: { cookie: "__session=cookie-palsu" }, maxRedirects: 0 });
      expect(raw.headers()["cache-control"] ?? "").toContain("no-store");
      expect(await raw.text()).not.toContain("E2E-PR-01");
    }

    const nonAdmin = await accountWithSession({ admin: false });
    await setSessionCookie(context, nonAdmin.sessionCookie);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(SIGN_IN_URL);
      await expect(page.getByText("E2E-PR-01")).toHaveCount(0);
    }
  });

  test("shows SessionUnavailable when Firebase Authentication cannot be reached, and LoadFailed when Firestore is down (R4.2, R4.5)", async ({
    page,
    context,
  }) => {
    const account = await signInAsManager(context);
    const authDownBase = serverUrl(AUTH_DOWN_SERVER.port);
    for (const route of ROUTES) {
      const response = await page.goto(`${authDownBase}${route}`);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
      await expect(page.getByRole("heading", { name: "Sesi belum bisa diperiksa" })).toBeVisible();
      const html = await page.content();
      expect(html).not.toContain(account.email);
      expect(html).not.toContain(account.uid);
    }

    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const firestoreDownBase = serverUrl(FIRESTORE_DOWN_SERVER.port);
    for (const route of ROUTES) {
      const response = await page.goto(`${firestoreDownBase}${route}`);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
      const alert = page.locator("main").getByRole("alert");
      await expect(alert).toBeVisible();
      await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", route);
      await expect(page.getByText("Belum ada kamar tersedia untuk dibagikan")).toHaveCount(0);
      await expect(page.getByText("Belum ada kamar terverifikasi untuk dicetak labelnya.")).toHaveCount(0);
    }
  });
});

test.describe("Fitur 1 — /pengelola/bagikan (R1, R4, R5)", () => {
  test("opens from dashboard, composes available verified rooms with PUBLIC_BASE_URL, copies text, and toggles Web Share API (R1.1 to R1.7, R1.10, R5)", async ({
    page,
    context,
  }) => {
    await seedPromotionRooms();
    const account = await signInAsManager(context);

    // Stub clipboard so we can verify exact text copied without OS clipboard permissions,
    // and keep navigator.share undefined first to prove the Share button is hidden.
    await page.addInitScript(() => {
      const state = { copied: "", failCopy: false };
      (window as unknown as { __clipboardState: typeof state }).__clipboardState = state;
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            if (state.failCopy) throw new Error("Denied");
            state.copied = text;
          },
        },
      });
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    });

    await page.goto("/pengelola");
    await page.getByRole("link", { name: "Bagikan kamar kosong" }).click();
    await expect(page).toHaveURL(/\/pengelola\/bagikan$/);

    const textarea = page.getByTestId("share-text");
    await expect(textarea).toBeVisible();
    const text = await textarea.inputValue();

    expect(text).toContain("Kamar tersedia di Kost Umik Susi");
    expect(text).toContain("E2E-PR-01 (AC Deluxe) — Rp1.200.000 per bulan");
    expect(text).toContain("AC, kamar mandi dalam");
    expect(text).toContain(`${SERVERS[0].publicBaseUrl}/kamar/E2E-PR-01?dari=bagikan`);
    expect(text).toContain("E2E-PR-02 (Non-AC Standar) — Rp750.000 per bulan");
    expect(text).toContain("Non-AC");
    expect(text).toContain(`${SERVERS[0].publicBaseUrl}/kamar/E2E-PR-02?dari=bagikan`);
    expect(text).toContain(`${SERVERS[0].publicBaseUrl}/?tersedia=1&dari=bagikan`);
    expect(text).not.toContain("E2E-PR-03");
    expect(text).not.toContain("E2E-PR-04");
    expect(text).not.toContain("E2E-PR-D1");
    expect(text).not.toContain("E2E-PR-X1");
    expect(text).not.toContain("/pengelola");

    // Web Share button is hidden when navigator.share is unavailable (R1.7).
    await expect(page.getByRole("button", { name: "Bagikan", exact: true })).toHaveCount(0);

    // Copy succeeds.
    await page.getByRole("button", { name: "Salin teks" }).click();
    await expect(page.getByTestId("share-status")).toContainText("Teks tersalin.");
    const copied = await page.evaluate(
      () => (window as unknown as { __clipboardState: { copied: string } }).__clipboardState.copied,
    );
    expect(copied).toBe(text);

    // Copy fallback when clipboard rejects (R1.6).
    await page.evaluate(() => {
      (window as unknown as { __clipboardState: { failCopy: boolean } }).__clipboardState.failCopy = true;
    });
    await page.getByRole("button", { name: "Salin teks" }).click();
    await expect(page.getByTestId("share-status")).toContainText("Teks belum tersalin.");

    // Check 360 px fit, touch targets, and privacy.
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    const rendered = await page.content();
    expect(rendered).not.toContain(account.email);
    expect(rendered).not.toContain(account.uid);

    // Same build on SERVERS[1] uses SERVERS[1].publicBaseUrl (R1.4).
    await page.goto(`${serverUrl(SERVERS[1].port)}/pengelola/bagikan`);
    const secondText = await page.getByTestId("share-text").inputValue();
    expect(secondText).toContain(`${SERVERS[1].publicBaseUrl}/kamar/E2E-PR-01?dari=bagikan`);
    expect(secondText).toContain(`${SERVERS[1].publicBaseUrl}/?tersedia=1&dari=bagikan`);
    expect(secondText).not.toContain(SERVERS[0].publicBaseUrl);
  });

  test("shows Web Share button when navigator.share is available and ignores AbortError (R1.7)", async ({
    page,
    context,
  }) => {
    await seedPromotionRooms();
    await signInAsManager(context);

    await page.addInitScript(() => {
      const state = { shared: null as null | { title?: string; text?: string }, abortNext: false };
      (window as unknown as { __shareState: typeof state }).__shareState = state;
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: { title?: string; text?: string }) => {
          if (state.abortNext) {
            const err = new Error("cancelled");
            err.name = "AbortError";
            throw err;
          }
          state.shared = data;
        },
      });
    });

    await page.goto("/pengelola/bagikan");
    const shareButton = page.getByRole("button", { name: "Bagikan", exact: true });
    await expect(shareButton).toBeVisible();
    await shareButton.click();

    const shared = await page.evaluate(
      () => (window as unknown as { __shareState: { shared: { title?: string; text?: string } | null } }).__shareState.shared,
    );
    expect(shared?.text).toContain("E2E-PR-01");
    expect(shared?.text).toContain(`${SERVERS[0].publicBaseUrl}/?tersedia=1&dari=bagikan`);

    await page.evaluate(() => {
      (window as unknown as { __shareState: { abortNext: boolean } }).__shareState.abortNext = true;
    });
    await shareButton.click();
    await expect(page.getByTestId("share-status")).toHaveText("");
  });

  test("shows empty message without textarea or copy/share buttons when no room is available (R1.8)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-PR-U1", { status: "unconfirmed" });
    await seedRoom("E2E-PR-O1", { status: "occupied" });
    await seedRoom("E2E-PR-D1", { status: "available", verificationStatus: "draft" });
    await signInAsManager(context);

    await page.goto("/pengelola/bagikan");
    await expect(page.getByTestId("share-empty")).toContainText("Belum ada kamar tersedia untuk dibagikan");
    await expect(page.getByTestId("share-text")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Salin teks" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Bagikan", exact: true })).toHaveCount(0);
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
  });
});

test.describe("Fitur 2 — /pengelola/poster and /pengelola/poster/label (R2, R3, R4, R5)", () => {
  async function stubWindowPrint(page: Page): Promise<void> {
    await page.addInitScript(() => {
      (window as unknown as { __printCalls: number }).__printCalls = 0;
      window.print = () => {
        (window as unknown as { __printCalls: number }).__printCalls += 1;
      };
    });
  }

  test("renders A4 poster with factual highlights only, address, exact QR for PUBLIC_BASE_URL/?tersedia=1, no stale count/price, and >= 8 cm QR in print (R2)", async ({
    page,
    context,
  }) => {
    // Only non-AC real room + simulated AC room -> poster must NOT claim AC (PR3, PR4).
    await seedRoom("E2E-PR-NA", {
      roomType: "Non-AC",
      monthlyPrice: 750000,
      hasAc: false,
      facilities: ["bed", "wardrobe"],
      status: "available",
    });
    await seedRoom("E2E-PR-SIM", {
      roomType: "Simulasi AC",
      monthlyPrice: 1200000,
      hasAc: true,
      facilities: ["private_bathroom", "wifi"],
      status: "available",
      dataSource: "simulated",
      statusSource: "simulated",
    });

    await signInAsManager(context);
    await stubWindowPrint(page);

    for (const server of SERVERS) {
      const response = await page.goto(`${serverUrl(server.port)}/pengelola/poster`);
      expect(response?.status()).toBe(200);
      expect(response?.headers()["cache-control"] ?? "").toContain("no-store");

      const expectedUrl = `${server.publicBaseUrl}/?tersedia=1&dari=poster`;
      const sheet = page.getByTestId("poster-sheet");
      await expect(sheet).toBeVisible();
      await expect(page.getByTestId("poster-kost-name")).toHaveText("Kost Umik Susi");
      await expect(page.getByTestId("poster-headline")).toHaveText("Cek kamar kosong dan harga terbaru");
      await expect(page.getByTestId("poster-highlights")).toContainText("Tersedia pilihan kamar non-AC");
      await expect(page.getByTestId("poster-highlights")).toContainText("Kamar dilengkapi kasur dan lemari");
      await expect(page.getByTestId("poster-highlights")).not.toContainText("Tersedia kamar ber-AC");
      await expect(page.getByTestId("poster-highlights")).not.toContainText("Tersedia kamar mandi dalam");
      await expect(page.getByTestId("poster-address")).toContainText(SERVER_ENV.KOST_ADDRESS);
      await expect(page.getByTestId("poster-url")).toHaveText(expectedUrl);

      // No room counts or Rp prices inside the printed poster sheet (R2.3).
      const sheetText = await sheet.innerText();
      expect(sheetText).not.toMatch(/\bRp\s*\d/i);
      expect(sheetText).not.toMatch(/\b\d+\s+kamar\b/i);

      // QR SVG matches PUBLIC_BASE_URL/?tersedia=1 exactly (R2.2).
      const qrImg = page.getByTestId("poster-qr");
      await expect(qrImg).toBeVisible();
      expect(decodeDataUriSvg(await qrImg.getAttribute("src"))).toBe(expectedQrSvg(expectedUrl));
    }

    // Return to SERVERS[0] to test print button, 360 px screen, and @media print emulation.
    await page.goto("/pengelola/poster");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);

    await page.getByRole("button", { name: "Cetak / simpan PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

    // Emulate A4 print (210mm x 297mm ≈ 794 x 1123 px at 96 dpi).
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header")).toBeHidden();
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toBeHidden();
    const qrBox = await page.getByTestId("poster-qr").boundingBox();
    expect(qrBox?.width ?? 0).toBeGreaterThanOrEqual(MIN_PRINT_QR_PX);
    expect(qrBox?.height ?? 0).toBeGreaterThanOrEqual(MIN_PRINT_QR_PX);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 360, height: 800 });
  });

  test("renders selectable verified room QR labels with exact per-room QR, cut lines, and empty selection guard (R3)", async ({
    page,
    context,
  }) => {
    await seedPromotionRooms();
    await signInAsManager(context);
    await stubWindowPrint(page);

    await page.goto("/pengelola/poster/label");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);

    // 4 verified active rooms (E2E-PR-01..04); draft D1 and inactive X1 excluded (R3.1).
    const labels = page.getByTestId("room-label");
    await expect(labels).toHaveCount(4);
    await expect(page.getByText("E2E-PR-D1")).toHaveCount(0);
    await expect(page.getByText("E2E-PR-X1")).toHaveCount(0);

    // Verify exact QR SVG for E2E-PR-01 on SERVERS[0] and SERVERS[1].
    const firstLabel = page.locator('[data-testid="room-label"][data-code="E2E-PR-01"]');
    const url0 = `${SERVERS[0].publicBaseUrl}/kamar/E2E-PR-01?dari=label`;
    await expect(firstLabel.getByTestId("room-label-url")).toHaveText(url0);
    expect(decodeDataUriSvg(await firstLabel.getByTestId("room-label-qr").getAttribute("src"))).toBe(
      expectedQrSvg(url0),
    );

    // Uncheck E2E-PR-02 -> removed from printable labels (R3.2, R3.3).
    await page.getByLabel(/E2E-PR-02/).uncheck();
    await expect(page.getByTestId("labels-selected-count")).toHaveText("Dipilih 3 dari 4 kamar.");
    await expect(page.locator('[data-testid="room-label"][data-code="E2E-PR-02"]')).toHaveCount(0);

    // Clear all -> print disabled & empty selection message (R3.5).
    await page.getByRole("button", { name: "Kosongkan pilihan" }).click();
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toBeDisabled();
    await expect(page.getByTestId("labels-none-selected")).toContainText("Pilih minimal satu kamar untuk dicetak.");

    // Select all -> restored & printable with hidden header and dashed border (R3.4).
    await page.getByRole("button", { name: "Pilih semua" }).click();
    await expect(labels).toHaveCount(4);
    await page.getByRole("button", { name: "Cetak / simpan PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { __printCalls: number }).__printCalls)).toBe(1);

    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header")).toBeHidden();
    await expect(page.getByRole("button", { name: "Pilih semua" })).toBeHidden();
    await expect(firstLabel).toBeVisible();
    const borderStyle = await firstLabel.evaluate((el) => getComputedStyle(el).borderTopStyle);
    expect(borderStyle).toBe("dashed");
    await page.emulateMedia({ media: "screen" });

    // SERVERS[1] produces SERVERS[1].publicBaseUrl QR.
    await page.goto(`${serverUrl(SERVERS[1].port)}/pengelola/poster/label`);
    const url1 = `${SERVERS[1].publicBaseUrl}/kamar/E2E-PR-01?dari=label`;
    const firstLabelServer2 = page.locator('[data-testid="room-label"][data-code="E2E-PR-01"]');
    expect(decodeDataUriSvg(await firstLabelServer2.getByTestId("room-label-qr").getAttribute("src"))).toBe(
      expectedQrSvg(url1),
    );
  });

  test("shows empty state on /pengelola/poster/label when no verified rooms exist, and fits 1280 px without foreign requests (R3.6, R5)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);

    const foreignHosts: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith("http://") && !url.startsWith("https://")) return;
      const host = new URL(url).hostname;
      if (host !== "127.0.0.1" && host !== "localhost") foreignHosts.push(url);
    });

    await page.goto("/pengelola/poster/label");
    await expect(page.getByTestId("labels-empty")).toContainText(
      "Belum ada kamar terverifikasi untuk dicetak labelnya.",
    );
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const route of ROUTES) {
      await page.goto(route);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, route).toBeLessThanOrEqual(1280);
    }
    expect(foreignHosts).toEqual([]);
  });
});
