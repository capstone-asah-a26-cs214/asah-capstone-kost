import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import {
  AVAILABLE_FROM_FIELD_LABEL,
  addCalendarMonths,
  availableFromShortText,
  availableFromText,
  savedAvailableFromText,
} from "@/lib/available-from";
import { ATTENTION_TITLE, roomsToFinishText } from "@/lib/panel-attention";
import { completenessReasonText } from "@/lib/room-completeness";
import { AVAILABLE_ROOMS_TITLE, SIMILAR_ROOMS_TITLE } from "@/lib/similar-rooms";
import { SERVERS } from "./env";
import { clearFirestore, seedPhoto, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";

// catalog-reach task 15 (R1-R4, R6, R7): the completeness card, the date
// form, the "Tersedia mulai" label, "Kamar lain yang mirip", and what a
// crawler reads, on a 360 px phone and a 1280 px screen, with the standalone
// build. Every room is made up (codes E2E-CR-...); no price is Rp600 ribu.
// Dates are relative to today's WIB date, so the test holds on any day.
//
//   E2E-CR-A1  available, front, AC, ensuite, Rp750.000, complete
//   E2E-CR-A2  available, back, AC, ensuite, Rp800.000, complete
//   E2E-CR-A3  available, front, AC, ensuite, Rp900.000, complete
//   E2E-CR-A4  available, front, no AC: never similar to E2E-CR-O1
//   E2E-CR-O1  occupied, front, AC, ensuite, Rp800.000, free again SOON
//   E2E-CR-O2  occupied with a date that has passed
//   E2E-CR-K1  available, no photo, no size: incomplete
//   E2E-CR-K2  available, not updated for 40 days: incomplete
//   E2E-CR-S1  simulated data, nothing filled in: never counted

const VIEWPORTS = [
  { name: "360", width: 360, height: 800 },
  { name: "1280", width: 1280, height: 800 },
] as const;

// The WIB date of today, as lib/server/day.ts gives it (fixed +07:00).
function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  const time = new Date(`${date}T00:00:00.000Z`);
  time.setUTCDate(time.getUTCDate() + days);
  return time.toISOString().slice(0, 10);
}

const TODAY = wibToday();
const SOON = addDays(TODAY, 20);
const PAST = addDays(TODAY, -1);
const ENSUITE = ["bed", "wardrobe", "private_bathroom"];
const COMPLETE = { roomLengthM: 3, roomWidthM: 4 };

async function seedReachRooms(): Promise<void> {
  const photo = async (code: string) => ({ photos: [await seedPhoto(code, `${code.toLowerCase()}-1`)] });
  await seedRoom("E2E-CR-A1", { ...COMPLETE, ...(await photo("E2E-CR-A1")), status: "available", facilities: ENSUITE, monthlyPrice: 750000 });
  await seedRoom("E2E-CR-A2", {
    ...COMPLETE,
    ...(await photo("E2E-CR-A2")),
    status: "available",
    facilities: ENSUITE,
    houseLocation: "back",
    monthlyPrice: 800000,
  });
  await seedRoom("E2E-CR-A3", { ...COMPLETE, ...(await photo("E2E-CR-A3")), status: "available", facilities: ENSUITE, monthlyPrice: 900000 });
  await seedRoom("E2E-CR-A4", { ...COMPLETE, ...(await photo("E2E-CR-A4")), status: "available", facilities: ENSUITE, hasAc: false });
  await seedRoom("E2E-CR-O1", {
    ...COMPLETE,
    ...(await photo("E2E-CR-O1")),
    status: "occupied",
    facilities: ENSUITE,
    monthlyPrice: 800000,
    availableFrom: SOON,
  });
  await seedRoom("E2E-CR-O2", { ...COMPLETE, ...(await photo("E2E-CR-O2")), status: "occupied", availableFrom: PAST });
  await seedRoom("E2E-CR-K1", { status: "available" });
  const old = Timestamp.fromMillis(Date.now() - 40 * 24 * 60 * 60 * 1000);
  await seedRoom("E2E-CR-K2", { ...COMPLETE, ...(await photo("E2E-CR-K2")), status: "available", updatedAt: old });
  await seedRoom("E2E-CR-S1", { status: "available", facilities: [], dataSource: "simulated", statusSource: "simulated" });
}

async function atSize(page: Page, viewport: (typeof VIEWPORTS)[number]): Promise<void> {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
}

async function checkPhone(page: Page, viewport: (typeof VIEWPORTS)[number]): Promise<void> {
  if (viewport.width === 360) await expectFitsPhoneWidth(page);
  await expectTouchTargets(page);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  await clearFirestore();
  await seedReachRooms();
});

test.describe("the completeness card and the passed-date reminder (R1, R3.4)", () => {
  for (const viewport of VIEWPORTS) {
    test(`lists incomplete active rooms with reasons and links at ${viewport.name} px`, async ({ page, context }) => {
      await atSize(page, viewport);
      await signInAsManager(context);
      await page.goto("/pengelola");

      // panel-figma-v4 R8.1, R8.5 (K7, Q3): the completeness card and the
      // reminder became items (3) and (1) of "Perlu perhatian"; the rooms
      // and their reasons are in the details of item (3).
      const card = page.getByTestId("attention-card");
      await expect(card.getByRole("heading", { level: 2 })).toHaveText(ATTENTION_TITLE);
      const toFinish = card.locator('[data-testid="attention-item"][data-kind="rooms-to-finish"]');
      await expect(toFinish).toContainText(roomsToFinishText(2));
      await card.getByTestId("attention-details").locator("summary").click();
      const rows = card.getByTestId("attention-detail");
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(0)).toHaveAttribute("data-code", "E2E-CR-K1");
      await expect(rows.nth(0)).toContainText(completenessReasonText(["no_photo", "no_size"]));
      await expect(rows.nth(1)).toHaveAttribute("data-code", "E2E-CR-K2");
      await expect(rows.nth(1)).toContainText(completenessReasonText(["stale"]));
      await expect(card.getByTestId("attention-details")).not.toContainText("E2E-CR-S1");
      await expect(card.getByTestId("attention-none")).toHaveCount(0);

      const passed = card.locator('[data-testid="attention-item"][data-kind="expired-date"]');
      await expect(passed).toHaveCount(1);
      await expect(passed).toContainText("E2E-CR-O2");
      await expect(passed).toHaveAttribute("href", "/pengelola/kamar/E2E-CR-O2");
      await checkPhone(page, viewport);

      await rows.nth(0).click();
      await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-CR-K1$/);
      await expect(page.getByRole("heading", { name: "Kamar E2E-CR-K1" })).toBeVisible();
    });
  }

  test("never changes the status of a room whose date passed (R3.5)", async ({ page }) => {
    await page.goto("/kamar/E2E-CR-O2");
    await expect(page.locator('main [data-status="occupied"]').first()).toHaveText("Terisi");
    await expect(page.getByTestId("available-from")).toHaveCount(0);
  });
});

test.describe("the date form on the edit page (R2)", () => {
  for (const viewport of VIEWPORTS) {
    test(`shows the date only with Terisi and saves it with the status at ${viewport.name} px`, async ({
      page,
      context,
    }) => {
      await seedRoom("E2E-CR-F1", { ...COMPLETE, status: "available" });
      await atSize(page, viewport);
      await signInAsManager(context);
      await page.goto("/pengelola/kamar/E2E-CR-F1");
      // panel-figma-v4 Task 11 (R13.3, R13.4, Q4): the status is saved on tap
      // of its segment; the date shows only for a stored "Terisi" and is
      // saved with its own button "Simpan tanggal".
      const status = page.getByRole("region", { name: "Status kamar" });
      const segment = page.getByRole("radiogroup", { name: "Status kamar E2E-CR-F1" });
      const field = status.getByLabel(AVAILABLE_FROM_FIELD_LABEL);
      await expect(field).toHaveCount(0);

      await segment.getByRole("radio", { name: "Terisi", exact: true }).click();
      await expect(field).toBeVisible();
      await expect(field).toHaveAttribute("min", TODAY);
      await expect(field).toHaveAttribute("max", addCalendarMonths(TODAY, 6));
      await checkPhone(page, viewport);

      await field.fill(SOON);
      await status.getByRole("button", { name: "Simpan tanggal" }).click();
      await expect(status.getByRole("status")).toHaveText(`Tanggal tersimpan: ${savedAvailableFromText(SOON)}.`);
      await expect(status.getByTestId("stored-available-from")).toHaveText(availableFromText(SOON));

      // Another status saves no date (R2.4).
      await segment.getByRole("radio", { name: "Tersedia", exact: true }).click();
      await expect(field).toHaveCount(0);
      await expect(status.getByTestId("stored-available-from")).toHaveCount(0);
      await page.goto("/kamar/E2E-CR-F1");
      await expect(page.getByTestId("available-from")).toHaveCount(0);
    });
  }
});

test.describe('the "Tersedia mulai" label and similar rooms (R3, R4)', () => {
  for (const viewport of VIEWPORTS) {
    test(`shows the date on the card and the room page, and up to 3 similar rooms, at ${viewport.name} px`, async ({
      page,
    }) => {
      await atSize(page, viewport);
      // public-figma-v4 Task 7 (Q4): an occupied card shows with a filter that
      // matches it (the unfiltered cards are the available rooms only).
      await page.goto("/?ac=ya");
      const card = page.locator('[data-testid="room-card"][data-code="E2E-CR-O1"]');
      await expect(card.getByTestId("card-available-from")).toHaveText(availableFromShortText(SOON));
      // A passed date is not shown (R3.3).
      await expect(page.locator('[data-testid="room-card"][data-code="E2E-CR-O2"]').getByTestId("card-available-from")).toHaveCount(0);
      if (viewport.width === 360) await expectFitsPhoneWidth(page);

      await page.goto("/kamar/E2E-CR-O1");
      await expect(page.getByTestId("available-from")).toHaveText(availableFromText(SOON));
      const similar = page.getByTestId("similar-rooms");
      await expect(similar.getByRole("heading", { level: 2 })).toHaveText(SIMILAR_ROOMS_TITLE);
      // Same house first, then the smallest price gap; no room without AC.
      await expect(similar.getByTestId("similar-room")).toHaveCount(3);
      expect(await similar.getByTestId("similar-room").evaluateAll((items) => items.map((item) => item.getAttribute("data-code")))).toEqual([
        "E2E-CR-A1",
        "E2E-CR-A3",
        "E2E-CR-A2",
      ]);
      if (viewport.width === 360) await expectFitsPhoneWidth(page);

      await similar.getByTestId("room-card").first().click();
      await expect(page).toHaveURL(/\/kamar\/E2E-CR-A1$/);
      // An available room shows no similar rooms (R4.1). Only what is visible
      // counts: after a client navigation the router keeps the page before
      // in the document, hidden.
      await expect(page.getByTestId("similar-rooms").filter({ visible: true })).toHaveCount(0);
      await page.goto("/kamar/E2E-CR-A1");
      await expect(page.getByTestId("similar-rooms")).toHaveCount(0);
    });
  }
});

// Follow-up of 7 December 2026 (R4.8-R4.12). E2E-CR-O3 is occupied, without
// AC and without an ensuite bathroom, so no available room is similar to it
// (E2E-CR-A4 has no AC but has an ensuite bathroom). Two extra available rooms
// without an ensuite bathroom, cheaper than every other room, set the order.
test.describe('"Kamar yang masih tersedia" when no room is similar (R4.8-R4.12)', () => {
  for (const viewport of VIEWPORTS) {
    test(`shows up to 3 available rooms, cheapest first, at ${viewport.name} px`, async ({ page }) => {
      await seedRoom("E2E-CR-C1", { ...COMPLETE, status: "available", monthlyPrice: 690000 });
      await seedRoom("E2E-CR-C2", { ...COMPLETE, status: "available", monthlyPrice: 700000 });
      await seedRoom("E2E-CR-O3", { ...COMPLETE, status: "occupied", hasAc: false, facilities: ["bed"], monthlyPrice: 950000 });
      await atSize(page, viewport);
      await page.goto("/kamar/E2E-CR-O3");
      const section = page.getByTestId("similar-rooms");
      await expect(section).toHaveAttribute("data-kind", "available");
      await expect(section.getByRole("heading", { level: 2 })).toHaveText(AVAILABLE_ROOMS_TITLE);
      await expect(section).not.toContainText(SIMILAR_ROOMS_TITLE);
      await expect(section.getByTestId("similar-room")).toHaveCount(3);
      // Rp690.000, Rp700.000, then the cheapest Rp750.000 room by code.
      expect(await section.getByTestId("similar-room").evaluateAll((items) => items.map((item) => item.getAttribute("data-code")))).toEqual([
        "E2E-CR-C1",
        "E2E-CR-C2",
        "E2E-CR-A1",
      ]);
      // No simulated room, no room that is not available.
      await expect(section).not.toContainText("E2E-CR-S1");
      await expect(section).not.toContainText("E2E-CR-O1");
      await checkPhone(page, viewport);

      // A room with similar rooms still shows only those (R4.12).
      await page.goto("/kamar/E2E-CR-O1");
      await expect(page.getByTestId("similar-rooms")).toHaveAttribute("data-kind", "similar");
      await expect(page.getByRole("heading", { name: AVAILABLE_ROOMS_TITLE })).toHaveCount(0);
    });
  }
});

test.describe("what a crawler reads (R6, R7)", () => {
  const base = SERVERS[0].publicBaseUrl;

  test("the sitemap lists public, real rooms under the public base URL and never /pengelola", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const xml = await response.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toContain(`${base}/`);
    expect(urls).toContain(`${base}/kamar/E2E-CR-O1`);
    expect(urls).not.toContain(`${base}/kamar/E2E-CR-S1`);
    expect(urls.every((url) => url.startsWith(`${base}/`))).toBe(true);
    expect(xml).not.toContain("/pengelola");
    expect(xml).toContain("<lastmod>");
  });

  test("robots.txt names the sitemap and keeps crawlers out of /pengelola", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();
    expect(text).toContain(`Sitemap: ${base}/sitemap.xml`);
    expect(text).toContain("Disallow: /pengelola");
  });

  test("the home page and a room page carry JSON-LD that parses, without a verification tag", async ({ page }) => {
    await page.goto("/");
    const home = JSON.parse((await page.getByTestId("home-json-ld").textContent()) ?? "");
    expect(home["@type"]).toBe("LodgingBusiness");
    expect(home.url).toBe(`${base}/`);
    expect(Object.keys(home.address).sort()).toEqual(["@type", "addressCountry", "addressLocality", "streetAddress"]);
    await expect(page.locator('meta[name="google-site-verification"]')).toHaveCount(0);

    await page.goto("/kamar/E2E-CR-O1");
    const room = JSON.parse((await page.getByTestId("room-json-ld").textContent()) ?? "");
    expect(room["@type"]).toEqual(["Product", "Room"]);
    expect(room.url).toBe(`${base}/kamar/E2E-CR-O1`);
    expect(room.floorSize).toEqual({ "@type": "QuantitativeValue", value: 12, unitCode: "MTK" });
    expect(room.offers).toMatchObject({
      priceCurrency: "IDR",
      price: 800000,
      availability: "https://schema.org/OutOfStock",
      availabilityStarts: SOON,
    });
  });
});

// The last test of the file, since it replaces the rooms the others read.
test.describe("the completeness card with every room complete (R1.4)", () => {
  test("shows the short line instead of rows, at 360 px", async ({ page, context }) => {
    await clearFirestore();
    await seedRoom("E2E-CR-A1", { ...COMPLETE, photos: [await seedPhoto("E2E-CR-A1", "e2e-cr-a1-1")], status: "available" });
    await seedRoom("E2E-CR-S1", { status: "available", facilities: [], dataSource: "simulated", statusSource: "simulated" });
    await atSize(page, VIEWPORTS[0]);
    await signInAsManager(context);
    await page.goto("/pengelola");
    // panel-figma-v4 R8.4: no item (3) and no item (1) instead of the short
    // line of the old card.
    const card = page.getByTestId("attention-card");
    await expect(card).toBeVisible();
    await expect(card.locator('[data-kind="rooms-to-finish"]')).toHaveCount(0);
    await expect(card.getByTestId("attention-detail")).toHaveCount(0);
    await expect(card.locator('[data-kind="expired-date"]')).toHaveCount(0);
    await expectFitsPhoneWidth(page);
  });
});

// After the test above: no room is available at all, only a simulated one.
test.describe("no section when no room is available (R4.11)", () => {
  for (const viewport of VIEWPORTS) {
    test(`shows neither similar nor available rooms at ${viewport.name} px`, async ({ page }) => {
      await clearFirestore();
      await seedRoom("E2E-CR-O4", { ...COMPLETE, status: "occupied", monthlyPrice: 800000 });
      await seedRoom("E2E-CR-U1", { ...COMPLETE, status: "unconfirmed" });
      await seedRoom("E2E-CR-S1", { status: "available", facilities: [], dataSource: "simulated", statusSource: "simulated" });
      await atSize(page, viewport);
      await page.goto("/kamar/E2E-CR-O4");
      await expect(page.locator('main [data-status="occupied"]').first()).toHaveText("Terisi");
      await expect(page.getByTestId("similar-rooms")).toHaveCount(0);
      await expect(page.getByRole("heading", { name: AVAILABLE_ROOMS_TITLE })).toHaveCount(0);
      if (viewport.width === 360) await expectFitsPhoneWidth(page);
    });
  }
});
