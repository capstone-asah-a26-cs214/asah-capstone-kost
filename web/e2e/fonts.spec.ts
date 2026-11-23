import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// public-catalog task 4a: Plus Jakarta Sans is served by kost-web (R7.10).
// next/font downloads it during the build and the pages load it from
// /_next/static/media; the browser never asks fonts.googleapis.com or
// fonts.gstatic.com. Checked on a 360 px phone screen on a public page, the
// room page, the sign-in page, and the manager's room list. Made-up room:
//   E2E-HURUF  public

const FAMILY = "Plus Jakarta Sans";
const GOOGLE_FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-HURUF", { status: "available" });
});

async function openAndWatch(page: Page, pathname: string): Promise<string[]> {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  await page.goto(pathname);
  await page.waitForLoadState("networkidle");
  // Waits until the font file has loaded, not only been asked for.
  await page.evaluate(() => document.fonts.ready);
  return requested;
}

async function expectServedFont(page: Page, requested: string[]): Promise<void> {
  const google = requested.filter((url) => GOOGLE_FONT_HOSTS.includes(new URL(url).hostname));
  expect(google, "requests to Google Fonts").toEqual([]);

  const fontFiles = requested.filter((url) => url.endsWith(".woff2"));
  expect(fontFiles.length, "font files loaded").toBeGreaterThan(0);
  for (const url of fontFiles) {
    const parsed = new URL(url);
    expect(parsed.origin, url).toBe(new URL(page.url()).origin);
    expect(parsed.pathname, url).toMatch(/^\/_next\/static\/media\/[^/]+\.woff2$/);
  }

  const bodyFont = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  expect(bodyFont).toContain(FAMILY);
  const loaded = await page.evaluate(
    (family) => [...document.fonts].some((face) => face.family.replace(/["']/g, "") === family && face.status === "loaded"),
    FAMILY,
  );
  expect(loaded, `${FAMILY} loaded`).toBe(true);
}

test.describe("Plus Jakarta Sans served by kost-web (public-catalog R7.10)", () => {
  for (const pathname of ["/", "/kamar/E2E-HURUF", "/pengelola/masuk"]) {
    test(`${pathname} loads the font from /_next/static/media and nothing from Google`, async ({ page }) => {
      const requested = await openAndWatch(page, pathname);
      await expectServedFont(page, requested);
    });
  }

  test("/pengelola/kamar with a manager session loads the font from /_next/static/media and nothing from Google", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    const requested = await openAndWatch(page, "/pengelola/kamar");
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
    await expectServedFont(page, requested);
  });
});
