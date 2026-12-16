import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { E2E_SITE, FIRESTORE_DOWN_SERVER, SERVERS, USER_AGENTS, serverUrl } from "./env";
import {
  canonicalOf,
  clearFirestore,
  db,
  headOf,
  metaContent,
  seedRoom,
  titleOf,
  unescapeHtml,
} from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-filter task 3: end-to-end verification of catalogue room filtering at
// 360 px (and 1280 px) against the standalone build and Firebase emulators
// (R1.1–R1.7, R2.1–R2.5, R3.1–R3.7, R4.1–R4.6, R5.1–R5.4).
// All rooms are made up (codes E2E-F-...); no price is Rp600 ribu.
//   E2E-F-A1  available,   AC,    private_bathroom, front
//   E2E-F-A2  available,   no AC, private_bathroom, back, simulated
//   E2E-F-B1  unconfirmed, AC,    private_bathroom, back
//   E2E-F-C1  occupied,    no AC, no kmd,           front
//   E2E-F-D1  draft (available, AC, kmd, front) — never shown
//   E2E-F-X1  inactive (available, AC, kmd, front) — never shown

const KOST_NAME = "Kost Umik Susi";
const STATUS_TIME = Timestamp.fromDate(new Date("2026-11-25T03:00:00.000Z"));
const FILTER_EMPTY_TEXT = "Tidak ada kamar yang cocok";
const CATALOG_EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";
const CATALOG_FAILED_TEXT = "Data kamar belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";

function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function seedFilterCatalog(): Promise<void> {
  await seedRoom("E2E-F-A1", {
    roomType: "AC Besar",
    monthlyPrice: 900000,
    hasAc: true,
    facilities: ["bed", "wardrobe", "private_bathroom", "wifi"],
    houseLocation: "front",
    status: "available",
    statusUpdatedAt: STATUS_TIME,
  });
  await seedRoom("E2E-F-A2", {
    roomType: "Standar",
    monthlyPrice: 750000,
    hasAc: false,
    facilities: ["bed", "private_bathroom"],
    houseLocation: "back",
    status: "available",
    statusUpdatedAt: STATUS_TIME,
    dataSource: "simulated",
    statusSource: "simulated",
  });
  await seedRoom("E2E-F-B1", {
    roomType: "AC Standar",
    monthlyPrice: 850000,
    hasAc: true,
    facilities: ["bed", "private_bathroom"],
    houseLocation: "back",
    status: "unconfirmed",
    statusUpdatedAt: STATUS_TIME,
  });
  await seedRoom("E2E-F-C1", {
    roomType: "Ekonomi",
    monthlyPrice: 700000,
    hasAc: false,
    facilities: ["bed", "wardrobe"],
    houseLocation: "front",
    status: "occupied",
    statusUpdatedAt: STATUS_TIME,
  });
  await seedRoom("E2E-F-D1", {
    roomType: "Draf",
    monthlyPrice: 820000,
    hasAc: true,
    facilities: ["bed", "private_bathroom"],
    houseLocation: "front",
    status: "available",
    verificationStatus: "draft",
  });
  await seedRoom("E2E-F-X1", {
    roomType: "Nonaktif",
    monthlyPrice: 820000,
    hasAc: true,
    facilities: ["bed", "private_bathroom"],
    houseLocation: "front",
    status: "available",
    isActive: false,
  });
}

async function visibleCardCodes(page: Page): Promise<string[]> {
  const cards = page.getByTestId("room-card");
  await expect(cards.first()).toBeVisible();
  for (const card of await cards.all()) await expect(card).toBeVisible();
  return cards.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-code") ?? ""));
}

let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("room-filter at 360 px (spec room-filter task 3)", () => {
  test("filters by each criterion individually and never treats unconfirmed as available (R1.1–R1.4, R1.6, R1.7, R3.1, R3.7)", async ({
    page,
  }) => {
    await seedFilterCatalog();

    await page.goto("/?ac=ya");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-B1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 dari 4 kamar.");
    // Simulated room E2E-F-A2 is filtered out, so the simulation notice hides (F4).
    await expect(page.getByTestId("simulated-notice")).toHaveCount(0);

    // public-figma-v4 Task 7: one flat list in catalogue order (available,
    // unconfirmed, occupied), no longer one route per house first.
    await page.goto("/?ac=tidak");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A2", "E2E-F-C1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 dari 4 kamar.");
    await expect(page.getByTestId("simulated-notice")).toBeVisible();

    await page.goto("/?kmd=1");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-A2", "E2E-F-B1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 3 dari 4 kamar.");

    // public-figma-v4 Task 7 (replaces the house routes of public-redesign
    // R4.5): the house filter narrows the cards; the status grid is never
    // filtered (R9.5) and keeps both houses with every room.
    const groups = page.locator('[data-theme="public"] [data-testid="status-group"]');
    await page.goto("/?rumah=depan");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-C1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 dari 4 kamar.");
    await expect(groups).toHaveCount(2);
    await expect(page.getByTestId("status-tile")).toHaveCount(4);

    await page.goto("/?rumah=belakang");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A2", "E2E-F-B1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 dari 4 kamar.");
    await expect(groups).toHaveCount(2);

    // Without a filter: the grid holds the front house, then the back house,
    // and in each the available rooms, then unconfirmed, then occupied (R4.1).
    await page.goto("/");
    await expect(groups).toHaveCount(2);
    expect(await groups.evaluateAll((els) => els.map((el) => el.getAttribute("data-house")))).toEqual(["front", "back"]);
    await expect(groups.getByRole("heading", { level: 3 })).toHaveText(["Rumah depan, 2 kamar", "Rumah belakang, 2 kamar"]);
    const statusesPerHouse = await groups.evaluateAll((els) =>
      els.map((el) =>
        Array.from(el.querySelectorAll('[data-testid="status-tile"]')).map((tile) => tile.getAttribute("data-status")),
      ),
    );
    expect(statusesPerHouse).toEqual([
      ["available", "occupied"],
      ["available", "unconfirmed"],
    ]);

    await page.goto("/?tersedia=1");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-A2"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 dari 4 kamar.");
    // Unconfirmed and occupied rooms never appear as cards; draft and
    // inactive rooms never appear at all.
    for (const excluded of ["E2E-F-B1", "E2E-F-C1"]) {
      await expect(page.locator(`[data-testid="room-card"][data-code="${excluded}"]`)).toHaveCount(0);
    }
    for (const excluded of ["E2E-F-D1", "E2E-F-X1"]) {
      await expect(page.locator(`[data-code="${excluded}"]`)).toHaveCount(0);
    }
  });

  test("combines filters through the GET form and resets cleanly (R1.5, R2.1–R2.3, R3.3)", async ({ page }) => {
    await seedFilterCatalog();
    await page.goto("/");
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 kamar.");

    // Mobile filter starts closed by default; open it to apply filters.
    const form = page.getByTestId("room-filter-form");
    await expect(form).toBeHidden();
    await page.getByTestId("mobile-filter-toggle").click();
    await expect(form).toBeVisible();
    await expect(form.getByRole("link", { name: "Reset" })).toHaveCount(0);

    await form.getByLabel("Pendingin").selectOption("ya");
    await form.getByLabel("Rumah", { exact: true }).selectOption("depan");
    await form.getByLabel("Kamar mandi", { exact: true }).selectOption("1");
    await form.getByLabel("Hanya yang tersedia").check();
    await form.getByRole("button", { name: "Cari kamar" }).click();

    await page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("ac") === "ya");
    const params = new URL(page.url()).searchParams;
    expect(params.get("ac")).toBe("ya");
    expect(params.get("rumah")).toBe("depan");
    expect(params.get("kmd")).toBe("1");
    expect(params.get("tersedia")).toBe("1");

    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 1 dari 4 kamar.");
    await expect(page.getByTestId("mobile-filter-toggle")).toContainText("Pilih saringan · 4");
    await expect(page.getByTestId("active-filter-chips")).toBeVisible();
    await expect(page.getByTestId("filter-chip-ac")).toBeVisible();

    // With an active filter the card starts folded; open it.
    await expect(form).toBeHidden();
    await page.getByTestId("mobile-filter-toggle").click();
    await expect(form.getByLabel("Pendingin")).toHaveValue("ya");
    await expect(form.getByLabel("Rumah", { exact: true })).toHaveValue("depan");
    await expect(form.getByLabel("Kamar mandi", { exact: true })).toHaveValue("1");
    await expect(form.getByLabel("Hanya yang tersedia")).toBeChecked();

    await form.getByRole("link", { name: "Reset" }).click();
    await page.waitForURL((url) => url.pathname === "/" && url.search === "");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-A2"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 kamar.");
    // Reset leaves no filter, and on phone the card starts closed again.
    await expect(form).toBeHidden();
    await page.getByTestId("mobile-filter-toggle").click();
    await expect(form).toBeVisible();
    await expect(form.getByLabel("Pendingin")).toHaveValue("");
    await expect(form.getByLabel("Rumah", { exact: true })).toHaveValue("");
    await expect(form.getByLabel("Kamar mandi", { exact: true })).toHaveValue("");
    await expect(form.getByLabel("Hanya yang tersedia")).not.toBeChecked();
  });

  test("shows Tidak ada kamar yang cocok and a clear link when no room matches (R3.2)", async ({ page }) => {
    await seedFilterCatalog();
    await page.goto("/?ac=ya&rumah=belakang&tersedia=1");
    const empty = page.getByTestId("filter-empty");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText(FILTER_EMPTY_TEXT);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 0 dari 4 kamar.");
    await expect(page.getByTestId("room-card")).toHaveCount(0);
    await expect(page.getByText(CATALOG_EMPTY_TEXT)).toHaveCount(0);
    await expectFitsPhoneWidth(page);

    await empty.getByRole("link", { name: "Reset" }).click();
    await page.waitForURL((url) => url.pathname === "/" && url.search === "");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-A2"]);
  });

  test("safely ignores unknown and invalid parameters with HTTP 200 and no reflection (R2.4, R2.5)", async ({
    page,
  }) => {
    await seedFilterCatalog();
    const response = await page.goto(
      "/?ac=xyz&kmd=99&rumah=samping&tersedia=ya&asing=1&q=PENANDA_TIDAK_BOLEH_TAMPIL",
    );
    expect(response?.status()).toBe(200);
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A1", "E2E-F-A2"]);
    await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 2 kamar.");
    await expect(page.getByTestId("room-filter-form").getByRole("link", { name: "Reset" })).toHaveCount(0);
    const visibleText = `${await page.locator("header").innerText()}\n${await page.locator("main").innerText()}`;
    expect(visibleText).not.toContain("PENANDA_TIDAK_BOLEH_TAMPIL");
    expect(visibleText).not.toContain("samping");
  });

  test("preserves shareable URL state and keeps QR, share link, and Tanya pengelola unchanged on both servers (R2.3, R4.1, R4.4)", async ({
    browser,
  }) => {
    await seedFilterCatalog();
    const expectedGeneral = whatsappGeneralUrl(E2E_SITE.whatsappNumber, KOST_NAME) as string;

    for (const { port, publicBaseUrl } of SERVERS) {
      const freshContext = await browser.newContext({ viewport: { width: 360, height: 780 } });
      try {
        const page = await freshContext.newPage();
        await page.goto(`${serverUrl(port)}/?ac=tidak&kmd=1&rumah=belakang&tersedia=1`);
        expect(await visibleCardCodes(page)).toEqual(["E2E-F-A2"]);
        await expect(page.getByTestId("filter-result-count")).toHaveText("Menampilkan 1 dari 4 kamar.");
        await page.getByTestId("mobile-filter-toggle").click();
        const form = page.getByTestId("room-filter-form");
        await expect(form.getByLabel("Pendingin")).toHaveValue("tidak");
        await expect(form.getByLabel("Rumah", { exact: true })).toHaveValue("belakang");
        await expect(form.getByLabel("Kamar mandi", { exact: true })).toHaveValue("1");
        await expect(form.getByLabel("Hanya yang tersedia")).toBeChecked();

        const catalogShareUrl = `${publicBaseUrl}/?dari=tautan`;
        const share = page.getByTestId("share-catalog");
        await expect(share.getByRole("img", { name: `QR Code untuk ${catalogShareUrl}` })).toBeVisible();
        await expect(share.getByLabel("Tautan katalog")).toHaveValue(catalogShareUrl);
        // public-figma-v4 Task 10: the general link lives in the phone bottom bar.
        await expect(page.getByTestId("home-bottom-bar").getByRole("link", { name: "Tanya pengelola" })).toHaveAttribute(
          "href",
          expectedGeneral,
        );
      } finally {
        await freshContext.close();
      }
    }
  });

  test("does not filter Paling banyak ditanyakan when URL filters are active (R4.2)", async ({ page }) => {
    await seedFilterCatalog();
    await db()
      .doc(`whatsappClickDays/${wibToday()}`)
      .set({ counts: { "E2E-F-A1": 5, "E2E-F-C1": 2 }, updatedAt: Timestamp.now() });

    // Exclude both E2E-F-A1 (front, AC) and E2E-F-C1 (front, occupied) from main list.
    await page.goto("/?ac=tidak&rumah=belakang");
    expect(await visibleCardCodes(page)).toEqual(["E2E-F-A2"]);

    const mostAsked = page.getByTestId("most-asked");
    await expect(mostAsked.getByTestId("most-asked-room")).toHaveCount(2);
    await expect(mostAsked.locator('[data-code="E2E-F-A1"]')).toContainText("5 klik tombol WhatsApp");
    await expect(mostAsked.locator('[data-code="E2E-F-C1"]')).toContainText("2 klik tombol WhatsApp");
  });

  test("renders the GET form, filtered rooms, empty state, and unchanged metadata in the first HTML without JavaScript (R2.2, R2.3, R3.2, R4.3, F7)", async ({
    browser,
    baseURL,
    request,
  }) => {
    await seedFilterCatalog();
    const baseHeadHtml = await (
      await request.get(`${baseURL}/`, { headers: { "User-Agent": USER_AGENTS.whatsapp } })
    ).text();

    // With cacheComponents: true, Suspense content is streamed inside <div hidden>
    // when JavaScript is disabled (accepted boundary, docs/keputusan.md 24 Nov 2026).
    // Verify for both WhatsApp and standard browser UAs with javaScriptEnabled: false
    // that the server returns HTTP 200 with the pure HTML GET form, selected controls,
    // exact filtered room cards, empty-result reset link, and identical preview metadata.
    for (const userAgent of [USER_AGENTS.whatsapp, undefined]) {
      const label = userAgent ? "WhatsApp" : "browser";
      const noJs = await browser.newContext({
        javaScriptEnabled: false,
        viewport: { width: 360, height: 780 },
        ...(userAgent ? { userAgent } : {}),
      });
      try {
        const page = await noJs.newPage();

        // 1. Active combination filter URL: only E2E-F-A1 in DOM & raw HTML, controls pre-selected.
        const filteredRes = await page.goto(`${baseURL}/?ac=ya&kmd=1&rumah=depan&tersedia=1`);
        expect(filteredRes?.status(), label).toBe(200);
        const filteredHtml = (await filteredRes?.text()) ?? "";

        const form = page.getByTestId("room-filter-form");
        await expect(form, label).toHaveCount(1);
        await expect(form, label).toHaveAttribute("method", "get");
        await expect(form, label).toHaveAttribute("action", "/");
        // public-figma-v4 Task 6: the selected <option> of each native select.
        await expect(form.locator('select[name="ac"] option[value="ya"]'), label).toHaveAttribute("selected", "");
        await expect(form.locator('select[name="rumah"] option[value="depan"]'), label).toHaveAttribute("selected", "");
        await expect(form.locator('select[name="kmd"] option[value="1"]'), label).toHaveAttribute("selected", "");
        await expect(form.locator('input[name="tersedia"]'), label).toHaveAttribute("checked", "");
        await expect(form.locator('a[href="/"]'), label).toHaveCount(1);
        await expect(page.getByTestId("mobile-filter-toggle"), label).toContainText("Pilih saringan · 4");
        await expect(page.getByTestId("filter-chip-ac"), label).toHaveCount(1);

        expect(
          await page.getByTestId("room-card").evaluateAll((els) => els.map((e) => e.getAttribute("data-code"))),
          label,
        ).toEqual(["E2E-F-A1"]);
        await expect(page.getByTestId("filter-result-count"), label).toHaveText("Menampilkan 1 dari 4 kamar.");
        // public-figma-v4 Task 7: the status grid always holds every public
        // room (R9.5), so only the cards are checked; draft and inactive
        // rooms are never in the page at all.
        expect(filteredHtml, label).toContain('data-testid="room-card" data-code="E2E-F-A1"');
        for (const excluded of ["E2E-F-A2", "E2E-F-B1", "E2E-F-C1"]) {
          expect(filteredHtml, `${label} ${excluded}`).not.toContain(`data-testid="room-card" data-code="${excluded}"`);
        }
        for (const excluded of ["E2E-F-D1", "E2E-F-X1"]) {
          expect(filteredHtml, `${label} ${excluded}`).not.toContain(`data-code="${excluded}"`);
        }

        // Preview metadata stays identical to / without query parameters (R4.3).
        const where = userAgent ? headOf(filteredHtml) : filteredHtml;
        expect(titleOf(where), label).toBe(titleOf(headOf(baseHeadHtml)));
        expect(unescapeHtml(metaContent(where, "name", "description") ?? ""), label).toBe(
          unescapeHtml(metaContent(headOf(baseHeadHtml), "name", "description") ?? ""),
        );
        expect(metaContent(where, "property", "og:image"), label).toBe(
          metaContent(headOf(baseHeadHtml), "property", "og:image"),
        );
        expect(canonicalOf(where), label).toBe(canonicalOf(headOf(baseHeadHtml)));

        // 2. Empty filter result URL without JS: "Tidak ada kamar yang cocok" + reset link.
        const emptyRes = await page.goto(`${baseURL}/?ac=ya&rumah=belakang&tersedia=1`);
        expect(emptyRes?.status(), label).toBe(200);
        await expect(page.getByTestId("room-card"), label).toHaveCount(0);
        await expect(page.getByTestId("filter-empty"), label).toContainText(FILTER_EMPTY_TEXT);
        await expect(page.getByTestId("filter-empty").locator('a[href="/"]'), label).toHaveText("Reset");
      } finally {
        await noJs.close();
      }
    }
  });

  test("fits 360 px and 1280 px, meets 44 px touch targets, and makes zero foreign requests (R5.1, R5.2, R5.4)", async ({
    page,
    baseURL,
  }) => {
    await seedFilterCatalog();
    const origin = new URL(baseURL as string).origin;
    const foreign: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith("data:") && new URL(url).origin !== origin) foreign.push(url);
    });

    for (const path of ["/", "/?ac=ya&kmd=1", "/?ac=ya&rumah=belakang&tersedia=1"]) {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto(path);
      // On phone (< 768 px), "Pilih saringan" starts closed by default.
      await expect(page.getByTestId("room-filter-form")).toBeHidden();
      await page.getByTestId("mobile-filter-toggle").click();
      await expect(page.getByTestId("room-filter-form")).toBeVisible();
      await expectFitsPhoneWidth(page);
      await expectTouchTargets(page);

      await page.setViewportSize({ width: 1280, height: 800 });
      await expect(page.getByTestId("room-filter-form")).toBeVisible();
      const width1280 = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width1280, path).toBeLessThanOrEqual(1280);
    }
    expect(foreign).toEqual([]);
  });

  test("the phone filter chevron flips without a turning transition under reduced motion", async ({ page }) => {
    await seedFilterCatalog();
    await page.setViewportSize({ width: 360, height: 800 });
    for (const reducedMotion of ["no-preference", "reduce"] as const) {
      await page.emulateMedia({ reducedMotion });
      await page.goto("/");
      const summary = page.getByTestId("mobile-filter-toggle");
      await expect(summary).toBeVisible();
      const arrow = summary.locator("svg").last();
      const look = () =>
        arrow.evaluate((el) => ({
          rotate: getComputedStyle(el).rotate,
          moves: getComputedStyle(el).transitionProperty !== "none",
        }));
      // On phone, <details> starts closed by default (arrow at none / 0deg).
      expect(await look(), reducedMotion).toEqual({ rotate: "none", moves: reducedMotion === "no-preference" });
      await summary.click();
      await expect.poll(async () => (await look()).rotate, `${reducedMotion} opened`).toBe("180deg");
      await summary.click();
      await expect.poll(async () => (await look()).rotate, `${reducedMotion} closed`).toBe("none");
    }
  });

  test("shows catalog-failed with retry link preserving filter when Firestore is unreachable (R3.6, F5)", async ({
    page,
  }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/?ac=ya&kmd=1`);
    expect(response?.status()).toBe(200);
    const failed = page.getByTestId("catalog-failed");
    await expect(failed).toBeVisible({ timeout: 30_000 });
    await expect(failed).toContainText(CATALOG_FAILED_TEXT);
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/?ac=ya&kmd=1");
    await expect(page.getByText(FILTER_EMPTY_TEXT)).toHaveCount(0);
    await expect(page.getByText(CATALOG_EMPTY_TEXT)).toHaveCount(0);
  });
});
