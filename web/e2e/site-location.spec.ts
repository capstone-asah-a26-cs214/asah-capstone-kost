import { expect, test, type Page, type Request } from "@playwright/test";
import { BARE_SITE_SERVER, E2E_SITE, MAPS_EMBED_SERVER, SERVER_ENV, serverUrl } from "./env";
import { clearFirestore } from "./helpers";
import { expectFitsPhoneWidth, MIN_TOUCH_TARGET_PX } from "./panel-helpers";

// public-catalog task 7: the address and the opt-in map of the catalogue on a
// 360 px phone screen (R5.1 to R5.6, R5.8, R6.4; C10; CP6). The address and
// the point are labelled test values from e2e/env.ts. OpenStreetMap is never
// reached: every request to it is recorded and aborted, so the test does not
// depend on the internet.

const EMBED_URL =
  `https://www.openstreetmap.org/export/embed.html?bbox=0.745,-0.255,0.755,-0.245` +
  `&layer=mapnik&marker=${E2E_SITE.mapLat},${E2E_SITE.mapLng}`;
const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${E2E_SITE.mapLat},${E2E_SITE.mapLng}`;
const COPYRIGHT_URL = "https://www.openstreetmap.org/copyright";
// A query string, so a Referer with the full URL and one with the origin
// only are told apart.
const PAGE_PATH = "/?asal=uji-peta";

// Every request the page makes, from before the first byte.
function recordRequests(page: Page): Request[] {
  const requests: Request[] = [];
  page.on("request", (request) => requests.push(request));
  return requests;
}

// Aborts and records every request to OpenStreetMap.
async function blockOpenStreetMap(page: Page): Promise<Request[]> {
  const blocked: Request[] = [];
  await page.route(/^https?:\/\/([a-z0-9-]+\.)*openstreetmap\.org\//, (route) => {
    blocked.push(route.request());
    return route.abort();
  });
  return blocked;
}

// Aborts and records every request to Google map hosts.
async function blockGoogleMaps(page: Page): Promise<Request[]> {
  const blocked: Request[] = [];
  await page.route(/^https?:\/\/([a-z0-9-]+\.)*(google\.com|gstatic\.com|googleapis\.com)\//, (route) => {
    blocked.push(route.request());
    return route.abort();
  });
  return blocked;
}

const location = (page: Page) => page.getByTestId("site-location");

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("the address and the map of the catalogue (public-catalog task 7)", () => {
  test("loads nothing from OpenStreetMap or any other host before the tap (R5.8, R6.4, CP6)", async ({ page, baseURL }) => {
    const requests = recordRequests(page);
    const response = await page.goto(PAGE_PATH);
    // kost-web sets no Referrer-Policy header of its own that could override
    // the iframe's attribute (owner, 24 November 2026).
    expect(response?.headers()["referrer-policy"]).toBeUndefined();
    await expect(location(page).getByRole("button", { name: "Tampilkan peta" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    const origin = new URL(baseURL as string).origin;
    const elsewhere = requests.map((request) => request.url()).filter((url) => !url.startsWith("data:") && new URL(url).origin !== origin);
    expect(elsewhere).toEqual([]);
    expect(requests.some((request) => request.url().includes("openstreetmap"))).toBe(false);
    await expect(page.locator("iframe")).toHaveCount(0);
    const previewImg = location(page).getByTestId("map-placeholder").locator("img");
    await previewImg.scrollIntoViewIfNeeded();
    await expect(previewImg).toBeVisible();
    await expect.poll(() => previewImg.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(location(page).getByTestId("map-source-note")).toContainText("Peta dimuat dari OpenStreetMap.");
  });

  test("after the tap, embeds the test point and sends OpenStreetMap only the origin as Referer (R5.3, C10)", async ({
    page,
    baseURL,
  }) => {
    const blocked = await blockOpenStreetMap(page);
    await page.goto(PAGE_PATH);
    await location(page).getByRole("button", { name: "Tampilkan peta" }).click();

    // What OpenStreetMap would receive: the origin, never the page's path or
    // query (owner, 24 November 2026).
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    const [embed] = blocked;
    expect(embed.url()).toBe(EMBED_URL);
    const origin = new URL(baseURL as string).origin;
    const headers = await embed.allHeaders();
    expect(headers.referer).toBe(`${origin}/`);
    expect(headers.referer).not.toContain("asal");

    const frame = location(page).locator("iframe");
    await expect(frame).toHaveAttribute("src", EMBED_URL);
    await expect(frame).toHaveAttribute("title", "Peta lokasi Kost Umik Susi");
    await expect(frame).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    expect(Math.round((await frame.boundingBox())?.height ?? 0)).toBe(240);
  });

  test("keeps the address and the Google Maps link when the map is blocked (R5.1, R5.2, R5.4, R5.6)", async ({ page }) => {
    await blockOpenStreetMap(page);
    await page.goto("/");
    await expect(location(page).getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await location(page).getByRole("button", { name: "Tampilkan peta" }).click();
    await expect(location(page).locator("iframe")).toHaveCount(1);

    await expect(location(page).getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    const maps = location(page).getByRole("link", { name: "Buka di Google Maps" });
    await expect(maps).toHaveAttribute("href", MAPS_URL);
    await expect(maps).toHaveAttribute("target", "_blank");
    await expect(maps).toHaveAttribute("rel", "noopener noreferrer");
    await expectFitsPhoneWidth(page);
  });

  test("shows the OpenStreetMap attribution next to the map before and after the tap", async ({ page }) => {
    await blockOpenStreetMap(page);
    await page.goto("/");
    const attribution = location(page).getByTestId("map-attribution");
    for (const state of ["before", "after"]) {
      await expect(attribution, state).toBeVisible();
      await expect(attribution, state).toHaveText("© kontributor OpenStreetMap");
      await expect(attribution.getByRole("link"), state).toHaveAttribute("href", COPYRIGHT_URL);
      if (state === "before") await location(page).getByRole("button", { name: "Tampilkan peta" }).click();
    }
    await expect(location(page).locator("iframe")).toHaveCount(1);
  });

  test("makes the map button and the Google Maps link large enough for a finger (R7.9)", async ({ page }) => {
    await page.goto("/");
    for (const control of [
      location(page).getByRole("button", { name: "Tampilkan peta" }),
      location(page).getByRole("link", { name: "Buka di Google Maps" }),
    ]) {
      expect((await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
    await expect(location(page).getByTestId("map-placeholder")).toHaveCSS("height", "240px");
  });

  test("shows only the address on a server without coordinates (R5.5)", async ({ page }) => {
    const requests = recordRequests(page);
    await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/`);
    await expect(location(page).getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await expect(location(page).getByRole("button", { name: "Tampilkan peta" })).toHaveCount(0);
    await expect(location(page).getByRole("link", { name: "Buka di Google Maps" })).toHaveCount(0);
    await expect(location(page).getByTestId("map-attribution")).toHaveCount(0);
    await expect(page.locator('a[href*="google.com/maps"]')).toHaveCount(0);
    expect(requests.some((request) => request.url().includes("openstreetmap"))).toBe(false);
    await expectFitsPhoneWidth(page);
  });
});

test.describe("official Google Maps embed and place link (public-catalog task 14)", () => {
  const mapsOrigin = serverUrl(MAPS_EMBED_SERVER.port);

  test("loads nothing from Google or OpenStreetMap before the tap (R5.8, R6.4, CP6)", async ({ page }) => {
    const requests = recordRequests(page);
    await page.goto(`${mapsOrigin}${PAGE_PATH}`);
    await expect(location(page).getByRole("button", { name: "Tampilkan peta" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    const elsewhere = requests
      .map((request) => request.url())
      .filter((url) => !url.startsWith("data:") && new URL(url).origin !== mapsOrigin);
    expect(elsewhere).toEqual([]);
    expect(requests.some((request) => /google\.com|gstatic\.com|openstreetmap\.org/.test(request.url()))).toBe(false);
    await expect(page.locator("iframe")).toHaveCount(0);
    const previewImg = location(page).getByTestId("map-placeholder").locator("img");
    await previewImg.scrollIntoViewIfNeeded();
    await expect(previewImg).toBeVisible();
    await expect.poll(() => previewImg.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(location(page).getByTestId("map-source-note")).toContainText("Peta dimuat dari Google Maps.");
    await expect(location(page).getByTestId("map-placeholder")).toHaveCSS("height", "240px");
    // OSM ODbL attribution stays visible while the static OSM preview image is displayed.
    await expect(location(page).getByTestId("map-attribution")).toBeVisible();
    await expect(location(page).getByTestId("map-attribution")).toHaveText("© kontributor OpenStreetMap");
    await expect(location(page).getByTestId("map-attribution").getByRole("link")).toHaveAttribute("href", COPYRIGHT_URL);
    await expectFitsPhoneWidth(page);
  });

  test("keeps text address and Google Maps link when the static preview image fails to load", async ({ page }) => {
    const blocked = await blockGoogleMaps(page);
    await page.route(/map-preview-osm.*\.webp/, (route) => route.abort());
    await page.goto(`${mapsOrigin}${PAGE_PATH}`);

    await location(page).getByTestId("map-placeholder").scrollIntoViewIfNeeded();
    await expect(location(page).getByTestId("map-preview-failed")).toBeVisible();
    await expect(location(page).getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await expect(location(page).getByRole("link", { name: "Buka di Google Maps" })).toHaveAttribute(
      "href",
      MAPS_EMBED_SERVER.mapsUrl,
    );
    await location(page).getByRole("button", { name: "Tampilkan peta" }).click();
    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    await expect(location(page).locator("iframe")).toHaveCount(1);
    await expectFitsPhoneWidth(page);
  });

  test("loads KOST_MAPS_EMBED_URL after the tap, keeps address when blocked, and links to KOST_MAPS_URL (R5.2 to R5.4, R7.9)", async ({
    page,
  }) => {
    const blocked = await blockGoogleMaps(page);
    await page.goto(`${mapsOrigin}${PAGE_PATH}`);

    const button = location(page).getByRole("button", { name: "Tampilkan peta" });
    const mapsLink = location(page).getByRole("link", { name: "Buka di Google Maps" });
    await expect(mapsLink).toHaveAttribute("href", MAPS_EMBED_SERVER.mapsUrl);
    await expect(mapsLink).toHaveAttribute("target", "_blank");
    await expect(mapsLink).toHaveAttribute("rel", "noopener noreferrer");
    for (const control of [button, mapsLink]) {
      expect((await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }

    expect(blocked).toEqual([]);
    await button.click();

    await expect.poll(() => blocked.length).toBeGreaterThan(0);
    const [embedRequest] = blocked;
    expect(embedRequest.url()).toBe(MAPS_EMBED_SERVER.mapsEmbedUrl);
    const headers = await embedRequest.allHeaders();
    expect(headers.referer).toBe(`${mapsOrigin}/`);
    expect(headers.referer).not.toContain("asal");

    const frame = location(page).locator("iframe");
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute("src", MAPS_EMBED_SERVER.mapsEmbedUrl);
    await expect(frame).toHaveAttribute("title", "Peta lokasi Kost Umik Susi");
    await expect(frame).toHaveAttribute("loading", "lazy");
    await expect(frame).toHaveAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    expect(Math.round((await frame.boundingBox())?.height ?? 0)).toBe(240);

    await expect(location(page).getByTestId("site-address")).toHaveText(SERVER_ENV.KOST_ADDRESS);
    await expect(mapsLink).toHaveAttribute("href", MAPS_EMBED_SERVER.mapsUrl);
    await expect(location(page).getByTestId("map-attribution")).toHaveCount(0);
    await expectFitsPhoneWidth(page);
  });
});
