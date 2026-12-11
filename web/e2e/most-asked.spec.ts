import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { formatClickPeriod } from "@/lib/room-format";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// popular-rooms task 4: the section "Paling banyak ditanyakan" in the
// catalogue /, on a 360 px phone screen with the standalone build and the
// emulators. Click days are written straight into the emulator, with dates
// counted back from today (WIB) once at the start of each test. Every room is
// made up (codes E2E-P-...) or a labelled simulated room; no price is Rp600
// ribu, and no name or type holds a banned word of R2.2. Nothing is written
// to a real project (R3.3).
//   E2E-P-A1  public, "Kamar depan"; 3 clicks today and 2 on day 29: 5
//   E2E-P-S1  public, simulated data and status; 5 clicks today: tied first
//   E2E-P-C1  public; 1 click on day 29, and 10 on day 30, which is outside
//   E2E-P-B1  public, no clicks
//   E2E-P-D1  draft, 9 clicks today, never shown
//   E2E-P-X1  inactive, 8 clicks today, never shown

const TITLE = "Paling banyak ditanyakan";
const SOURCE_LABEL = "Jumlah klik tombol WhatsApp di katalog ini";
const COUNT_LABEL = "klik tombol WhatsApp";
const DAY_MS = 24 * 60 * 60 * 1000;

// The WIB date `back` days before today, as lib/server/day.ts counts it
// (fixed +07:00, stepped at noon UTC).
function wibDay(back: number, now = Date.now()): string {
  const today = new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return new Date(Date.parse(`${today}T12:00:00.000Z`) - back * DAY_MS).toISOString().slice(0, 10);
}

async function setClicks(day: string, counts: Record<string, number>): Promise<void> {
  await db().doc(`whatsappClickDays/${day}`).set({ counts, updatedAt: Timestamp.now() });
}

async function seedRanked(now: number): Promise<void> {
  await seedRoom("E2E-P-A1", { name: "Kamar depan", status: "available" });
  await seedRoom("E2E-P-S1", {
    roomType: "Besar",
    monthlyPrice: 800000,
    status: "available",
    dataSource: "simulated",
    statusSource: "simulated",
  });
  await seedRoom("E2E-P-C1", { roomType: "Ekonomi", monthlyPrice: 700000, status: "occupied" });
  await seedRoom("E2E-P-B1", { status: "unconfirmed" });
  await seedRoom("E2E-P-D1", { status: "available", verificationStatus: "draft" });
  await seedRoom("E2E-P-X1", { status: "available", isActive: false });
  await setClicks(wibDay(0, now), { "E2E-P-A1": 3, "E2E-P-S1": 5, "E2E-P-D1": 9, "E2E-P-X1": 8 });
  await setClicks(wibDay(29, now), { "E2E-P-A1": 2, "E2E-P-C1": 1 });
  await setClicks(wibDay(30, now), { "E2E-P-C1": 10 });
}

const section = (page: Page) => page.getByTestId("most-asked");

// The rows once React has moved them out of the streamed hidden part.
async function rows(page: Page) {
  await expect(section(page).getByRole("heading", { name: TITLE })).toBeVisible();
  return section(page).getByTestId("most-asked-room");
}

// Firestore pointed at a closed port, for the failure view (R4.2).
let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

const EMPTY_MESSAGE = "Belum ada klik tombol WhatsApp pada periode ini.";
const FAILED_TEXT = "Daftar ini belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";

// One click through the public route, as the WhatsApp button sends it.
async function postClick(page: Page, code: string): Promise<number> {
  const origin = new URL(page.url()).origin;
  const response = await page.request.post("/api/whatsapp-clicks", {
    headers: { origin, "content-type": "text/plain;charset=UTF-8" },
    data: JSON.stringify({ room_code: code }),
  });
  return response.status();
}

async function clicksShown(page: Page, code: string): Promise<string> {
  await page.reload();
  const row = section(page).locator(`[data-code="${code}"]`);
  await expect(row).toBeVisible();
  return (await row.getByTestId("most-asked-clicks").textContent()) ?? "";
}

test.describe("the section in the catalogue (popular-rooms task 4)", () => {
  // public-figma-v4 Task 10 (FV12) replaced "sits after the room list and
  // before Tanya pengelola": the ask block #tanya-pengelola is gone from /, so
  // the next part is "Lokasi" (#lokasi).
  test("sits after the room list and before the location (R1.1)", async ({ page }) => {
    await seedRanked(Date.now());
    await page.goto("/");
    await expect(page.getByTestId("room-card").first()).toBeVisible();
    await expect(section(page)).toBeVisible();
    const order = await page.evaluate(() => {
      const list = document.querySelector('[aria-labelledby="all-rooms-title"]');
      const mostAsked = document.querySelector('[data-testid="most-asked"]');
      const location = document.querySelector("#lokasi");
      if (!list || !mostAsked || !location) return "missing";
      const after = (a: Node, b: Node) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return after(list, mostAsked) && after(mostAsked, location) ? "list, section, location" : "other";
    });
    expect(order).toBe("list, section, location");
    await expect(page.locator("#tanya-pengelola")).toHaveCount(0);
  });

  test("counts today and day 29 but not day 30, ranks ties alike, and shows only public rooms (R1.4, R1.5, R5.2, R5.3, R5.7)", async ({
    page,
  }) => {
    const now = Date.now();
    await seedRanked(now);
    await page.goto("/");
    const all = await rows(page);
    await expect(all).toHaveCount(3);
    expect(await all.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-code")))).toEqual([
      "E2E-P-A1",
      "E2E-P-S1",
      "E2E-P-C1",
    ]);
    expect(await all.evaluateAll((elements) => elements.map((element) => element.getAttribute("data-rank")))).toEqual([
      "1",
      "1",
      "3",
    ]);
    // Each number is the sum of the day documents in the window: 3 + 2, 5,
    // and 1 (the 10 clicks of day 30 are outside).
    await expect(section(page).getByTestId("most-asked-clicks")).toHaveText([
      `5 ${COUNT_LABEL}`,
      `5 ${COUNT_LABEL}`,
      `1 ${COUNT_LABEL}`,
    ]);
    for (const code of ["E2E-P-D1", "E2E-P-X1", "E2E-P-B1"]) {
      await expect(section(page).locator(`[data-code="${code}"]`), code).toHaveCount(0);
    }
    await expect(section(page).getByTestId("most-asked-source")).toHaveText(
      `${SOURCE_LABEL}, ${formatClickPeriod({ start: wibDay(29, now), end: wibDay(0, now), days: 30 })}.`,
    );
    await expect(section(page).locator('[data-code="E2E-P-A1"]')).toHaveAttribute("href", "/kamar/E2E-P-A1");
    await expect(section(page).locator('[data-code="E2E-P-A1"]')).toContainText("Standar, Kamar depan");
  });

  test("labels the simulated room that has clicks, without moving it (R5.5, R5.6)", async ({ page }) => {
    await seedRanked(Date.now());
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    await expect(section(page).getByTestId("simulated-label")).toHaveCount(1);
    await expect(section(page).locator('[data-code="E2E-P-S1"]').getByTestId("simulated-label")).toHaveText("Simulasi");
  });

  test("is in the first HTML, after its loading view (R4.1, R7.4)", async ({ request }) => {
    await seedRanked(Date.now());
    const html = await (await request.get("/")).text();
    const loading = html.indexOf("Memuat daftar paling banyak ditanyakan…");
    expect(loading).toBeGreaterThan(-1);
    const heading = html.indexOf(`>${TITLE}</h2>`);
    expect(heading).toBeGreaterThan(loading);
    expect(html).toContain('data-code="E2E-P-A1" data-rank="1"');
    expect(html).toContain(`5 ${COUNT_LABEL}`);
  });
});

test.describe("fresh numbers, no clicks, and failure (popular-rooms task 5)", () => {
  test("counts a new click of a visitor on the next request, without a new build (R5.1)", async ({ page }) => {
    await seedRanked(Date.now());
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    expect(await clicksShown(page, "E2E-P-C1")).toBe(`1 ${COUNT_LABEL}`);
    expect(await postClick(page, "E2E-P-C1")).toBe(204);
    expect(await clicksShown(page, "E2E-P-C1")).toBe(`2 ${COUNT_LABEL}`);
  });

  test("does not count a click from the manager's session (R5.4)", async ({ page, context }) => {
    await seedRanked(Date.now());
    await signInAsManager(context);
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    expect(await clicksShown(page, "E2E-P-C1")).toBe(`1 ${COUNT_LABEL}`);
    expect(await postClick(page, "E2E-P-C1")).toBe(204);
    expect(await clicksShown(page, "E2E-P-C1")).toBe(`1 ${COUNT_LABEL}`);
  });

  test("without clicks in the period says so, with the source and the period (R3.1)", async ({ page }) => {
    const now = Date.now();
    await seedRoom("E2E-P-A1", { status: "available" });
    // Clicks outside the period only.
    await setClicks(wibDay(30, now), { "E2E-P-A1": 4 });
    await page.goto("/");
    await expect(section(page).getByRole("heading", { name: TITLE })).toBeVisible();
    await expect(section(page).getByTestId("most-asked-empty")).toHaveText(EMPTY_MESSAGE);
    await expect(section(page).getByTestId("most-asked-source")).toHaveText(
      `${SOURCE_LABEL}, ${formatClickPeriod({ start: wibDay(29, now), end: wibDay(0, now), days: 30 })}.`,
    );
    await expect(section(page).getByTestId("most-asked-room")).toHaveCount(0);
    await expect(section(page).locator("ol")).toHaveCount(0);
  });

  test("without public rooms shows the same empty section (R3.2)", async ({ page }) => {
    await seedRoom("E2E-P-D1", { status: "available", verificationStatus: "draft" });
    await setClicks(wibDay(0), { "E2E-P-D1": 6 });
    await page.goto("/");
    await expect(page.getByTestId("catalog-empty")).toBeVisible();
    await expect(section(page).getByTestId("most-asked-empty")).toHaveText(EMPTY_MESSAGE);
    await expect(section(page).getByTestId("most-asked-source")).toContainText(SOURCE_LABEL);
  });

  test("with Firestore out of reach fails on its own, without the empty message, and the contact sections stay (R4.2, R4.3)", async ({
    page,
  }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/`);
    expect(response?.status()).toBe(200);
    const failed = section(page).getByTestId("most-asked-failed");
    await expect(failed).toBeVisible();
    await expect(failed).toContainText(FAILED_TEXT);
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/");
    await expect(section(page).getByRole("heading", { name: TITLE })).toBeVisible();
    await expect(section(page)).not.toContainText(EMPTY_MESSAGE);
    await expect(section(page).getByTestId("most-asked-source")).toHaveCount(0);
    // The other sections do not depend on this one.
    // public-figma-v4 Task 10: the general link lives in the phone bottom bar.
    await expect(page.getByTestId("home-bottom-bar").getByRole("link", { name: "Tanya pengelola" })).toBeVisible();
    await expect(page.getByTestId("site-location")).toBeVisible();
    await expect(page.getByTestId("share-catalog")).toBeVisible();
  });
});

// The words the section must never use, compared without case (R2.2).
const BANNED = ["sewa", "penyewa", "peminat", "diminati", "terlaris", "best seller", "favorit", "populer"];

// Owner's decision of 8 December 2026 on the Lighthouse audit (CLS of /): the
// loading view of the room list keeps at least one screen, and the loading
// view of this section keeps a little less room than the card without clicks,
// so nothing visible shifts when either arrives. The classes are read from
// the first HTML, so the check uses the real build and its CSS.
test.describe("the loading views keep room (Lighthouse CLS, 8 December 2026)", () => {
  for (const [width, height] of [
    [360, 800],
    [768, 1024],
    [1024, 900],
    [1280, 900],
  ] as const) {
    test(`at ${width} px the list keeps a screen and this section less than its card without clicks`, async ({
      page,
      request,
    }) => {
      await seedRoom("E2E-P-A1", { status: "available" });
      const html = await (await request.get("/")).text();
      // public-figma-v4 Task 17 (design.md 9.3 (e), (f)) replaced "the class
      // of the bare status paragraph": both loading views are now a box with
      // a test id holding the still loading line, so the room is the box's.
      const classOf = (testId: string) => html.match(new RegExp(`<div data-testid="${testId}" class="([^"]+)">`))?.[1];
      const listLoading = classOf("catalog-loading");
      const sectionLoading = classOf("most-asked-loading");
      expect(html).toContain("Memuat daftar kamar…");
      expect(html).toContain("Memuat daftar paling banyak ditanyakan…");
      expect(listLoading).toBeDefined();
      expect(sectionLoading).toBeDefined();

      await page.setViewportSize({ width, height });
      await page.goto("/");
      await expect(section(page).getByTestId("most-asked-empty")).toBeVisible();
      const sizes = await page.evaluate(
        ([listClass, sectionClass]) => {
          const main = document.querySelector("main");
          if (!main) throw new Error("no main");
          const probe = (className: string) => {
            const element = document.createElement("p");
            element.className = className;
            element.textContent = "probe";
            main.appendChild(element);
            const probeHeight = element.getBoundingClientRect().height;
            element.remove();
            return probeHeight;
          };
          const card = document.querySelector('[data-testid="most-asked"]');
          if (!card) throw new Error("no card");
          return {
            list: probe(listClass),
            section: probe(sectionClass),
            card: card.getBoundingClientRect().height,
            viewport: window.innerHeight,
          };
        },
        [listLoading as string, sectionLoading as string] as const,
      );
      // public-figma-v4 R13.3 (owner, 11 December 2026): the measured heights
      // are written to the run log and recorded in the requirement.
      const measurement = `card without clicks ${sizes.card} px, loading view ${sizes.section} px`;
      test.info().annotations.push({ type: `most-asked measurement ${width}`, description: measurement });
      console.log(`most-asked measurement ${width}x${height}: ${measurement}`);
      expect(sizes.list).toBeGreaterThanOrEqual(sizes.viewport);
      expect(sizes.section).toBeLessThanOrEqual(sizes.card);
      expect(sizes.section).toBeGreaterThanOrEqual(120);
    });
  }
});

test.describe("the section's screen, words, and outside content (popular-rooms task 6)", () => {
  for (const width of [360, 1280]) {
    test(`fits ${width} px without sideways scrolling, with every row at least 44 px high (R7.1, R7.2)`, async ({
      page,
    }) => {
      await seedRanked(Date.now());
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const all = await rows(page);
      await expect(all).toHaveCount(3);
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, `page width at ${width} px`).toBeLessThanOrEqual(width);
      const box = await section(page).boundingBox();
      expect((box?.x ?? -1) >= 0 && (box?.x ?? 0) + (box?.width ?? 0) <= width).toBe(true);
      for (const row of await all.all()) {
        expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
    });
  }

  test("keeps each period date's day and month on the same line at 360 px", async ({ page }) => {
    await seedRanked(Date.now());
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    await page.evaluate(() => document.fonts.ready);

    const times = section(page).getByTestId("most-asked-source").locator("time");
    await expect(times).toHaveCount(2);
    const measurements = await times.evaluateAll((elements) =>
      elements.map((element) => {
        const textNode = element.firstChild;
        const text = textNode?.textContent ?? "";
        const match = /^(\d+)(\s+)([A-Za-z]+)/.exec(text);
        if (!textNode || !match) return { text, ok: false, rects: 0, dayTop: 0, monthTop: 0, separator: "" };
        const dayEnd = match[1].length;
        const monthStart = dayEnd + match[2].length;
        const monthEnd = monthStart + match[3].length;

        const pairRange = document.createRange();
        pairRange.setStart(textNode, 0);
        pairRange.setEnd(textNode, monthEnd);

        const dayRange = document.createRange();
        dayRange.setStart(textNode, 0);
        dayRange.setEnd(textNode, dayEnd);

        const monthRange = document.createRange();
        monthRange.setStart(textNode, monthStart);
        monthRange.setEnd(textNode, monthEnd);

        return {
          text,
          ok: true,
          rects: pairRange.getClientRects().length,
          dayTop: dayRange.getBoundingClientRect().top,
          monthTop: monthRange.getBoundingClientRect().top,
          separator: match[2],
        };
      }),
    );

    for (const item of measurements) {
      expect(item.ok, item.text).toBe(true);
      expect(item.rects, `day and month split across lines in "${item.text}"`).toBe(1);
      expect(Math.abs(item.dayTop - item.monthTop), `line top mismatch in "${item.text}"`).toBeLessThan(1);
      expect(item.separator, item.text).toBe("\u00A0");
    }
  });

  test("the reload link of the failure is at least 44 px high (R7.2)", async ({ page }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/`);
    const reload = section(page).getByTestId("most-asked-failed").getByRole("link", { name: "Muat ulang" });
    await expect(reload).toBeVisible();
    expect((await reload.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("uses none of the banned words, in text or in aria-label and title, with rooms and without clicks (R2.1, R2.2)", async ({
    page,
  }) => {
    const wordsOfSection = async () =>
      section(page).evaluate((element) => {
        const attributes = Array.from(element.querySelectorAll("[aria-label], [title]")).flatMap((node) => [
          node.getAttribute("aria-label") ?? "",
          node.getAttribute("title") ?? "",
        ]);
        return [
          element.textContent ?? "",
          element.getAttribute("aria-label") ?? "",
          element.getAttribute("title") ?? "",
          ...attributes,
        ]
          .join(" ")
          .toLowerCase();
      });

    await seedRanked(Date.now());
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    const ranked = await wordsOfSection();
    expect(BANNED.filter((word) => ranked.includes(word))).toEqual([]);

    await clearFirestore();
    await page.reload();
    await expect(section(page).getByTestId("most-asked-empty")).toBeVisible();
    const empty = await wordsOfSection();
    expect(BANNED.filter((word) => empty.includes(word))).toEqual([]);
  });

  test("shows only room facts and click counts: no visitor, time of a click, or manager data (R6.1)", async ({
    page,
  }) => {
    await seedRanked(Date.now());
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    const text = (await section(page).textContent()) ?? "";
    expect(text).not.toMatch(/@|\b\d{1,2}[.:]\d{2}\b|pukul|pengelola/i);
  });

  test("loads nothing from another host (R7.5)", async ({ page, baseURL }) => {
    await seedRanked(Date.now());
    const origin = new URL(baseURL as string).origin;
    const foreign: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith("data:") && new URL(url).origin !== origin) foreign.push(url);
    });
    await page.goto("/");
    await expect(await rows(page)).toHaveCount(3);
    await page.waitForLoadState("networkidle");
    const outside = await section(page).evaluate((element, own) => {
      const sources = Array.from(element.querySelectorAll("[src], [href]"), (node) =>
        node.getAttribute("src") ?? node.getAttribute("href") ?? "",
      );
      return sources.filter((source) => new URL(source, own).origin !== own);
    }, origin);
    expect(outside).toEqual([]);
    expect(foreign).toEqual([]);
  });
});
