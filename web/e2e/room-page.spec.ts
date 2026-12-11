import { expect, test, type APIRequestContext } from "@playwright/test";
import { SERVERS, serverUrl, USER_AGENTS } from "./env";
import {
  canonicalOf,
  clearFirestore,
  headOf,
  metaContent,
  seedPhoto,
  seedRoom,
  titleOf,
  unescapeHtml,
  updateRoomDocument,
} from "./helpers";

// Task 20: the pages of this spec on a 360 px phone screen, against the
// standalone build and the emulators (21.5). Made-up rooms:
//   E2E-FOTO  public, with one photo
//   E2E-SIM   public, simulated data and status, no photo
//   E2E-DRAF  draft
//   E2E-NONAKTIF  inactive

const PHOTO_ID = "e2e-foto-1";
const NOT_FOUND_TEXT = "Kamar atau halaman tidak ditemukan.";
const [SERVER_A, SERVER_B] = SERVERS;

test.beforeEach(async () => {
  await clearFirestore();
  const photo = await seedPhoto("E2E-FOTO", PHOTO_ID);
  await seedRoom("E2E-FOTO", { photos: [photo] });
  await seedRoom("E2E-SIM", {
    roomType: "Besar",
    hasAc: false,
    houseLocation: "back",
    dataSource: "simulated",
    statusSource: "simulated",
    status: "available",
  });
  await seedRoom("E2E-DRAF", { verificationStatus: "draft" });
  await seedRoom("E2E-NONAKTIF", { isActive: false });
});

// The initial HTML as the WhatsApp link preview crawler gets it: no
// JavaScript runs (18.6).
async function crawl(request: APIRequestContext, port: number, pathname: string) {
  const response = await request.get(`${serverUrl(port)}${pathname}`, {
    headers: { "User-Agent": USER_AGENTS.whatsapp },
    maxRedirects: 0,
  });
  const html = await response.text();
  const head = headOf(html);
  return {
    status: response.status(),
    html,
    head,
    title: titleOf(head),
    description: metaContent(head, "name", "description"),
    ogTitle: metaContent(head, "property", "og:title"),
    ogDescription: metaContent(head, "property", "og:description"),
    ogImage: metaContent(head, "property", "og:image"),
    robots: metaContent(head, "name", "robots"),
    canonical: canonicalOf(head),
  };
}

test.describe("public room page at 360 px", () => {
  test("shows the room, its price, and its photo without sideways scrolling", async ({ page }) => {
    const response = await page.goto("/kamar/E2E-FOTO");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: /Kamar E2E-FOTO/ })).toBeVisible();
    // public-figma-v4 Task 11 (design.md 6.5 [asumsi Task 11] (e)): below
    // 1024 px the price shows in the bar; the summary keeps the same text.
    await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp750.000");
    await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();
    await expect(page.getByTestId("room-price")).toHaveText("Rp750.000 per bulan");
    await expect(page.getByText("Standar", { exact: false }).first()).toBeVisible();

    const photo = page.locator(`img[src*="/foto/E2E-FOTO/${PHOTO_ID}/large.webp"]`);
    await photo.scrollIntoViewIfNeeded();
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
      .toBeGreaterThan(0);

    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(360);
    await page.screenshot({ path: test.info().outputPath("kamar-e2e-foto-360.png"), fullPage: true });
  });

  test("labels simulated data and simulated status", async ({ page }) => {
    await page.goto("/kamar/E2E-SIM");
    await expect(page.getByText("Data simulasi, bukan data Kost Umik Susi.").first()).toBeVisible();
    await expect(page.getByText("Status hunian simulasi.")).toBeVisible();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(360);
  });
});

test.describe("not-found page for unknown, draft, and inactive rooms (17.3)", () => {
  for (const code of ["ZZ-99", "E2E-DRAF", "E2E-NONAKTIF"]) {
    test(`/kamar/${code} in a browser`, async ({ page }) => {
      const response = await page.goto(`/kamar/${code}`);
      // notFound() inside Suspense: the status is already sent as 200, and
      // the page carries noindex (Next.js docs; finding of task 18).
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT })).toBeVisible();
      await expect(page.getByRole("link", { name: "Kembali ke katalog" })).toHaveAttribute("href", "/");
      // The browser DOM holds the robots tag more than once (in <head> and
      // in streamed metadata); every copy must say noindex.
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((tags) => tags.map((tag) => tag.getAttribute("content")));
      expect(robots.length).toBeGreaterThan(0);
      for (const content of robots) expect(content).toMatch(/noindex/);
      await expect(page.getByText(/Rp\d/)).toHaveCount(0);
    });

    test(`/kamar/${code} for the WhatsApp crawler`, async ({ request }) => {
      const result = await crawl(request, SERVER_A.port, `/kamar/${code}`);
      expect(result.status).toBe(404);
      expect(result.robots).toMatch(/noindex/);
      expect(result.title).toBe("Kost Umik Susi");
      expect(result.html).not.toMatch(/Rp\d/);
    });
  }

  test("an unknown path gets the same page with status 404", async ({ page }) => {
    const response = await page.goto("/tidak-ada");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT })).toBeVisible();
  });
});

test.describe("link preview metadata in the initial HTML (18.1, 18.6)", () => {
  test("is in <head> for the WhatsApp crawler", async ({ request }) => {
    const result = await crawl(request, SERVER_A.port, "/kamar/E2E-FOTO");
    expect(result.status).toBe(200);
    expect(result.title).toBe("Kamar E2E-FOTO (Standar) | Kost Umik Susi");
    expect(result.description).toMatch(/^Rp750\.000 per bulan\./);
    expect(result.ogTitle).toBe(result.title);
    expect(result.ogDescription).toBe(result.description);
    expect(result.ogImage).toBe(
      `${SERVER_A.publicBaseUrl}/foto/E2E-FOTO/${PHOTO_ID}/og.jpg`,
    );

    const image = await request.get(
      `${serverUrl(SERVER_A.port)}/foto/E2E-FOTO/${PHOTO_ID}/og.jpg`,
    );
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/jpeg");
  });

  test("names simulated data in the description", async ({ request }) => {
    const result = await crawl(request, SERVER_A.port, "/kamar/E2E-SIM");
    expect(unescapeHtml(result.description ?? "")).toContain("Data simulasi, bukan data Kost Umik Susi.");
    expect(result.ogImage).toBe(`${SERVER_A.publicBaseUrl}/opengraph-image`);
  });

  test("is in the HTML response for a browser user agent too", async ({ request }) => {
    const response = await request.get(`${serverUrl(SERVER_A.port)}/kamar/E2E-FOTO`);
    const html = await response.text();
    // For browsers Next.js streams metadata, so it may come after <head>.
    expect(titleOf(html)).toBe("Kamar E2E-FOTO (Standar) | Kost Umik Susi");
    expect(metaContent(html, "property", "og:image")).toBe(
      `${SERVER_A.publicBaseUrl}/foto/E2E-FOTO/${PHOTO_ID}/og.jpg`,
    );
  });
});

test.describe("changed data shows without a new build (17.2, 17.3)", () => {
  // The save actions come in later specs, so the change is written to the
  // emulator directly, as a save would leave it.
  test("a new price shows on the page and in the metadata", async ({ page, request }) => {
    await page.goto("/kamar/E2E-FOTO");
    // public-figma-v4 Task 11 (asumsi (e)): the phone price is in the bar.
    await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp750.000");
    await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();

    await updateRoomDocument("E2E-FOTO", { monthlyPrice: 800000 });

    await page.reload();
    await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp800.000");
    await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();
    await expect(page.getByTestId("room-price")).toHaveText("Rp800.000 per bulan");
    await expect(page.getByText("Rp750.000 per bulan")).toHaveCount(0);
    const result = await crawl(request, SERVER_A.port, "/kamar/E2E-FOTO");
    expect(result.description).toMatch(/^Rp800\.000 per bulan\./);
  });

  test("a room made a draft is not found on the next request", async ({ page, request }) => {
    await page.goto("/kamar/E2E-FOTO");
    await expect(page.getByRole("heading", { name: /Kamar E2E-FOTO/ })).toBeVisible();

    await updateRoomDocument("E2E-FOTO", { verificationStatus: "draft" });

    await page.reload();
    await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT })).toBeVisible();
    expect((await crawl(request, SERVER_A.port, "/kamar/E2E-FOTO")).status).toBe(404);
    const photo = await request.get(
      `${serverUrl(SERVER_A.port)}/foto/E2E-FOTO/${PHOTO_ID}/large.webp`,
    );
    expect(photo.status()).toBe(404);
  });
});

test.describe("one build, two PUBLIC_BASE_URL values (2.7)", () => {
  test("preview and canonical URLs follow the value the server was started with", async ({ request }) => {
    for (const { port, publicBaseUrl } of SERVERS) {
      const result = await crawl(request, port, "/kamar/E2E-FOTO");
      expect(result.status).toBe(200);
      expect(result.ogImage).toBe(`${publicBaseUrl}/foto/E2E-FOTO/${PHOTO_ID}/og.jpg`);
      expect(result.canonical).toBe(`${publicBaseUrl}/kamar/E2E-FOTO`);
    }
    expect(SERVER_A.publicBaseUrl).not.toBe(SERVER_B.publicBaseUrl);
  });
});

test.describe("fallback preview image as a full URL (18.12)", () => {
  for (const pathname of ["/", "/tidak-ada", "/kamar/ZZ-99"]) {
    test(`${pathname} for the WhatsApp crawler on both servers`, async ({ request }) => {
      for (const { port, publicBaseUrl } of SERVERS) {
        const result = await crawl(request, port, pathname);
        expect(result.ogImage).not.toBeNull();
        expect(result.ogImage?.startsWith(`${publicBaseUrl}/opengraph-image`)).toBe(true);
        expect(result.head).not.toContain("localhost");
      }
    });
  }

  test("/ in a browser", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new RegExp(`^${SERVER_A.publicBaseUrl.replace(/[.]/g, "\\.")}/opengraph-image`),
    );
  });

  test("the fallback image is a PNG", async ({ request }) => {
    const response = await request.get(`${serverUrl(SERVER_A.port)}/opengraph-image`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  });
});
