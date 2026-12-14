import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import qrcode from "qrcode-generator";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { AUTH_DOWN_SERVER, FIRESTORE_DOWN_SERVER, SERVER_ENV, SERVERS, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectPanelNavigationHidden, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-promotion Task 4 & Task 6 (R1 to R5): end-to-end verification of
// /pengelola/bagikan and /pengelola/poster at 360 px, 1280 px, and @media print
// against the standalone build and Firebase emulators, plus confirmation that
// the retired /pengelola/poster/label route is no longer served.
// Every room is made up (codes E2E-PR-...); no price is Rp600 ribu.

const SIGN_IN_URL = /\/pengelola\/masuk$/;
const ROUTES = ["/pengelola/bagikan", "/pengelola/poster"] as const;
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
      await expect(page.getByTestId("share-text")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: "Prioritas promosi" })).toHaveCount(0);
      await expect(page.getByText("Belum ada kamar tersedia untuk dibagikan")).toHaveCount(0);
    }
  });
});

test.describe("Fitur 1 — /pengelola/bagikan (R1, R4, R5)", () => {
  for (const width of [360, 1280]) {
    test(`priority stays private when copying and sharing at ${width}px without ML (room-promotion-priority R1–R3)`, async ({
      context, page,
    }) => {
      const longCode = "E2E-PR-WWWWWWWWWWWWW";
      expect(longCode).toHaveLength(20);
      const note = "Catatan internal uji keran.";
      await seedPromotionRooms();
      await seedRoom(longCode, { status: "available", facilities: [] });
      await seedRoom("E2E-PR-SIM", { status: "available", statusSource: "simulated" });
      const complete = {
        status: "available", roomLengthM: 3, roomWidthM: 4,
        photos: [{ id: "photo", altText: null, width: 800, height: 800, createdAt: Timestamp.now() }],
      };
      await seedRoom("E2E-PR-B", complete);
      await seedRoom("E2E-PR-Z", complete);
      await db().collection("roomStatusEvents").add({
        roomCode: "E2E-PR-Z", kind: "status", from: "occupied", to: "available",
        at: Timestamp.fromMillis(Date.now() - 10 * 86400000), isSimulated: false,
      });
      await db().collection("maintenanceLogs").add({
        location: longCode, category: "water", status: "reported", reportedDay: "2026-11-02", note,
      });
      await signInAsManager(context);
      await page.setViewportSize({ width, height: 800 });
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: { writeText: async (text: string) => { document.body.dataset.copied = text; } },
        });
        Object.defineProperty(navigator, "share", {
          value: async (data: ShareData) => { document.body.dataset.shared = JSON.stringify(data); },
        });
      });
      const response = await page.goto(ROUTES[0]);
      expect(response?.headers()["cache-control"]).toContain("no-store");
      const panel = page.getByRole("region", { name: "Prioritas promosi" });
      await expect(panel.getByRole("heading", { level: 3 })).toHaveText([
        /Periksa kondisi\s*1 kamar/, /Lengkapi informasi\s*2 kamar/, /Siap dibagikan\s*2 kamar/,
      ]);
      await expect(panel.getByRole("listitem")).toHaveCount(5);
      await expect(panel.getByRole("listitem").first()).toContainText("1 laporan perawatan belum selesai");
      await expect(panel.getByRole("listitem").first()).toContainText("Belum ada foto, Ukuran belum diisi, Fasilitas belum diisi");
      await expect(panel.getByRole("list").last().getByRole("listitem")).toHaveText([
        /E2E-PR-Z.*Tercatat kosong 10 hari/, /E2E-PR-B.*Tercatat kosong 0 hari/,
      ]);
      await expect(panel).not.toContainText("E2E-PR-SIM");
      await expect(page.getByTestId("share-simulated-warning")).toBeVisible();
      const maintenance = panel.getByRole("link", { name: `Perawatan kamar ${longCode}` });
      await expect(maintenance).toHaveAttribute("href", `/pengelola/perawatan?status=belum-selesai&lokasi=${longCode}`);
      await expect(panel.getByRole("link", { name: `Ubah kamar ${longCode}` }))
        .toHaveAttribute("href", `/pengelola/kamar/${longCode}`);
      await page.keyboard.press("Tab");
      await maintenance.focus();
      await expect(maintenance).toBeFocused();
      expect(await maintenance.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
      await expectTouchTargets(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(await page.content()).not.toContain(note);

      const preview = page.locator("#teks-bagikan");
      await expect(preview).toContainText("Teks ini tetap memuat semua kamar tersedia");
      await expect(panel.locator("h3 img")).toHaveCount(3);
      const [left, right] = await Promise.all([panel.boundingBox(), preview.boundingBox()]);
      if (!left || !right) throw new Error("Missing priority panel or share preview");
      if (width >= 1024) {
        expect(right.x).toBeGreaterThan(left.x + left.width);
        expect(right.y).toBe(left.y);
      } else {
        expect(right.y).toBeGreaterThan(left.y + left.height);
      }
      await panel.getByRole("link", { name: "Ke teks bagikan" }).click();
      await expect(preview).toBeFocused();
      const text = await page.getByTestId("share-text").inputValue();
      expect(text).toContain("[Simulasi]");
      expect(text).toContain(`/kamar/${longCode}?dari=bagikan`);
      expect(text.indexOf("E2E-PR-B")).toBeLessThan(text.indexOf("E2E-PR-Z"));
      expect(text).not.toMatch(/perawatan|Prioritas promosi|pengelola\/|belum diisi|Tercatat kosong/i);
      await page.getByRole("button", { name: "Salin teks" }).click();
      await expect(page.locator("body")).toHaveAttribute("data-copied", text);
      await page.getByRole("button", { name: "Bagikan", exact: true }).click();
      await expect(page.locator("body")).toHaveAttribute("data-shared", JSON.stringify({ title: "Kamar tersedia di Kost Umik Susi", text }));
    });
  }

  test("shows a warning and the regular message without a priority for simulated-only rooms", async ({ page, context }) => {
    await seedRoom("E2E-PR-SIM", { status: "available", dataSource: "simulated" });
    await signInAsManager(context);
    await page.goto(ROUTES[0]);
    await expect(page.getByText("Belum ada kamar asli yang tersedia untuk dinilai.")).toBeVisible();
    await expect(page.getByText("Siap dibagikan")).toHaveCount(0);
    await expect(page.getByTestId("share-simulated-warning")).toBeVisible();
    await expect(page.getByTestId("share-text")).toHaveValue(/\[Simulasi\]/);
  });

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

    // panel-figma-v4 Task 4: the dashboard link "Bagikan kamar kosong" became
    // the "Bagikan" row of Lainnya on a phone.
    await page.goto("/pengelola/lainnya");
    await page.getByTestId("lainnya-rows").getByRole("link", { name: "Bagikan" }).click();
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

test.describe("Fitur 2 — /pengelola/poster and retired /pengelola/poster/label (R2, R3, R4, R5)", () => {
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
    // panel-figma-v4 Task 4: the panel header became the panel navigation.
    await expectPanelNavigationHidden(page);
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toBeHidden();
    const qrBox = await page.getByTestId("poster-qr").boundingBox();
    expect(qrBox?.width ?? 0).toBeGreaterThanOrEqual(MIN_PRINT_QR_PX);
    expect(qrBox?.height ?? 0).toBeGreaterThanOrEqual(MIN_PRINT_QR_PX);
    await page.emulateMedia({ media: "screen" });
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.locator('a[href="/pengelola/poster/label"]')).toHaveCount(0);
  });

  // panel-figma-v4 Task 12 (R14.4): the v4 blue stays on the screen. On paper
  // every text, ground, edge, and icon of the sheet is pure black or white.
  test("prints the poster sheet in black and white only, readable and on one page (panel-figma-v4 R14.4)", async ({
    page,
    context,
  }) => {
    await seedPromotionRooms();
    await signInAsManager(context);
    await page.setViewportSize({ width: 794, height: 1123 });
    await page.goto("/pengelola/poster");
    const sheet = page.getByTestId("poster-sheet");
    await expect(sheet.getByTestId("poster-highlights")).toBeVisible();
    await page.emulateMedia({ media: "print" });

    const used = await sheet.evaluate((root) => {
      const colors: Array<{ what: string; color: string }> = [];
      for (const element of [root, ...root.querySelectorAll("*")]) {
        const style = getComputedStyle(element);
        const name = `${element.tagName.toLowerCase()} ${element.getAttribute("data-testid") ?? ""}`.trim();
        colors.push({ what: `${name} text`, color: style.color });
        colors.push({ what: `${name} ground`, color: style.backgroundColor });
        if (element instanceof SVGElement) {
          colors.push({ what: `${name} stroke`, color: style.stroke });
          colors.push({ what: `${name} fill`, color: style.fill });
        }
        for (const side of ["Top", "Right", "Bottom", "Left"] as const) {
          if (parseFloat(style[`border${side}Width`]) > 0) {
            colors.push({ what: `${name} edge`, color: style[`border${side}Color`] });
          }
        }
      }
      return colors;
    });
    expect(used.length).toBeGreaterThan(20);
    const allowed = ["rgb(0, 0, 0)", "rgb(255, 255, 255)", "rgba(0, 0, 0, 0)", "none"];
    expect(used.filter((item) => !allowed.includes(item.color))).toEqual([]);

    // Black text on the white sheet, and the QR Code keeps its printed size.
    expect(
      await sheet.evaluate((root) => [getComputedStyle(root).color, getComputedStyle(root).backgroundColor]),
    ).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)"]);
    const qrBox = await page.getByTestId("poster-qr").boundingBox();
    expect(qrBox?.width ?? 0).toBeGreaterThanOrEqual(MIN_PRINT_QR_PX);
    await expectPanelNavigationHidden(page);
    await expect(page.getByRole("button", { name: "Cetak / simpan PDF" })).toBeHidden();

    const pdf = await page.pdf({ format: "A4", preferCSSPageSize: true, printBackground: true });
    expect((pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length).toBe(1);
  });

  test("retires /pengelola/poster/label (307 unauthenticated, 404 authenticated) and fits 1280 px without foreign requests (R3.1, R3.2, R5)", async ({
    page,
    context,
    request,
  }) => {
    // Unauthenticated request follows panel proxy.ts pattern -> 307 to /pengelola/masuk.
    const unauth = await request.get("/pengelola/poster/label", { maxRedirects: 0 });
    expect(unauth.status()).toBe(307);
    expect(unauth.headers().location ?? "").toContain("/pengelola/masuk");

    await signInAsManager(context);

    const foreignHosts: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith("http://") && !url.startsWith("https://")) return;
      const host = new URL(url).hostname;
      if (host !== "127.0.0.1" && host !== "localhost") foreignHosts.push(url);
    });

    // Authenticated request to retired route returns 404.
    const retired = await page.goto("/pengelola/poster/label");
    expect(retired?.status()).toBe(404);

    // The way to the poster names no label page. panel-figma-v4 Task 4: the
    // dashboard link "Poster cetak" became the "Poster" row of Lainnya.
    await page.goto("/pengelola/lainnya");
    await expect(page.getByTestId("lainnya-rows").getByRole("link", { name: "Poster" })).toHaveAttribute("href", "/pengelola/poster");
    await expect(page.getByTestId("lainnya-rows")).not.toContainText("label");

    await page.setViewportSize({ width: 1280, height: 800 });
    for (const route of ROUTES) {
      await page.goto(route);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, route).toBeLessThanOrEqual(1280);
    }
    expect(foreignHosts).toEqual([]);
  });
});
