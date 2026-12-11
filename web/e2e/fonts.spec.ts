import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// public-catalog task 4a, public-redesign R5, and public-figma-v4 R1.2–R1.6:
// fonts are served by kost-web (R7.10). next/font downloads them during the
// build and the pages load them from /_next/static/media; the browser never
// asks fonts.googleapis.com or fonts.gstatic.com. The public pages use Poppins
// (Atkinson Hyperlegible before public-figma-v4) and never download a Plus
// Jakarta Sans file. Since panel-figma-v4 Task 2 (R2.1–R2.4) the manager
// pages and the root not-found page use the same Poppins files, and Plus
// Jakarta Sans, the old panel family, is downloaded nowhere. Every font file
// a page requests is traced to its family through the page's @font-face
// rules. Checked on a 360 px phone screen. Made-up room:
//   E2E-HURUF  public

const PUBLIC_FAMILY = "Poppins";
// public-figma-v4 R1.2: only the weights the Figma type styles use.
const PUBLIC_WEIGHTS = ["400", "500", "600", "700"];
// The old panel family (until panel-figma-v4 Task 2): no page may load it.
const PANEL_FAMILY = "Plus Jakarta Sans";
const GOOGLE_FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-HURUF", { status: "available" });
});

type Watched = { requested: string[]; preloaded: string[] };

// Opens the page and returns every URL the browser asked for, and the font
// files the page's own HTML preloads.
async function openAndWatch(page: Page, pathname: string): Promise<Watched> {
  const requested: string[] = [];
  page.on("request", (request) => requested.push(request.url()));
  const response = await page.goto(pathname);
  const html = (await response?.text()) ?? "";
  await page.waitForLoadState("networkidle");
  // Waits until the font files have loaded, not only been asked for.
  await page.evaluate(() => document.fonts.ready);
  // Next.js may preload fonts in a Link response header or in <link> tags.
  const fromTags = [...html.matchAll(/<link[^>]*rel="preload"[^>]*>/g)].map(([tag]) => tag.match(/href="([^"]+\.woff2)"/)?.[1]);
  const fromHeader = [...((await response?.allHeaders())?.link ?? "").matchAll(/<([^>]+\.woff2)>/g)].map(([, href]) => href);
  const preloaded = [...fromTags, ...fromHeader]
    .filter((href): href is string => href !== undefined)
    .map((href) => new URL(href, page.url()).pathname);
  return { requested, preloaded };
}

// The family of every @font-face rule of the page, keyed by the pathname of
// its file.
async function fontFaceFamilies(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const byPath: Record<string, string> = {};
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(rules)) {
        if (!(rule instanceof CSSFontFaceRule)) continue;
        const family = rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim();
        const src = rule.style.getPropertyValue("src");
        for (const [, url] of src.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
          byPath[new URL(url, sheet.href ?? document.baseURI).pathname] = family;
        }
      }
    }
    return byPath;
  });
}

// `everyDownload`: every font file the browser asks for must be of the page's
// own family (the public pages). Without it (the manager pages), a font file
// the page does not declare is allowed, because a manager page that links to
// the catalogue prefetches it and the prefetch brings the catalogue's font
// preloads; the page's own HTML, CSS, and text must still hold only its family.
async function expectServedFont(
  page: Page,
  { requested, preloaded }: Watched,
  family: string,
  otherFamily: string,
  selector: string,
  everyDownload: boolean,
  // Next.js 16.4.6 writes no font preload into the HTML of the root
  // not-found page (panel-figma-v4 Task 2, log-2063); the page still loads
  // and shows the family, which the other checks prove.
  expectPreloads = true,
) {
  const google = requested.filter((url) => GOOGLE_FONT_HOSTS.includes(new URL(url).hostname));
  expect(google, "requests to Google Fonts").toEqual([]);

  const fontFiles = requested.filter((url) => url.endsWith(".woff2"));
  expect(fontFiles.length, "font files loaded").toBeGreaterThan(0);
  const families = await fontFaceFamilies(page);
  expect(Object.values(families).filter((name) => name === otherFamily), `${otherFamily} @font-face rules`).toEqual([]);
  for (const url of fontFiles) {
    const parsed = new URL(url);
    expect(parsed.origin, url).toBe(new URL(page.url()).origin);
    expect(parsed.pathname, url).toMatch(/^\/_next\/static\/media\/[^/]+\.woff2$/);
    // Every file the page downloads is a file of its own family.
    if (everyDownload || families[parsed.pathname] !== undefined) expect(families[parsed.pathname], url).toBe(family);
  }
  // The page's own HTML preloads only files of its own family.
  if (expectPreloads) expect(preloaded.length, "font preloads in the HTML").toBeGreaterThan(0);
  for (const pathname of preloaded) expect(families[pathname], pathname).toBe(family);

  const shownFont = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).fontFamily);
  expect(shownFont).toContain(family);
  expect(shownFont).not.toContain(otherFamily);
  const faces = await page.evaluate(
    () => [...document.fonts].map((face) => ({ family: face.family.replace(/["']/g, ""), status: face.status })),
  );
  expect(faces.some((face) => face.family === family && face.status === "loaded"), `${family} loaded`).toBe(true);
  expect(faces.filter((face) => face.family === otherFamily && face.status === "loaded"), `${otherFamily} not loaded`).toEqual(
    [],
  );
}

test.describe("Poppins on the public pages, served by kost-web (public-figma-v4 R1.2–R1.6)", () => {
  for (const pathname of ["/", "/kamar/E2E-HURUF", "/biaya-dan-aturan"]) {
    test(`${pathname} loads only Poppins from /_next/static/media and nothing from Google`, async ({ page }) => {
      const watched = await openAndWatch(page, pathname);
      await expectServedFont(page, watched, PUBLIC_FAMILY, PANEL_FAMILY, "main h1", true);
    });
  }

  test("/ declares Poppins in exactly the weights 400, 500, 600, and 700", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const weights = await page.evaluate((family) => {
      const found = new Set<string>();
      for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        for (const rule of Array.from(rules)) {
          if (!(rule instanceof CSSFontFaceRule)) continue;
          if (rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim() !== family) continue;
          found.add(rule.style.getPropertyValue("font-weight").trim());
        }
      }
      return [...found].sort();
    }, PUBLIC_FAMILY);
    expect(weights).toEqual(PUBLIC_WEIGHTS);
  });
});

// panel-figma-v4 Task 2 (R2.1–R2.4; owner, 11 December 2026): replaces
// "Plus Jakarta Sans on the manager pages" (two tests that expected Plus
// Jakarta Sans on /pengelola/masuk and /pengelola/kamar and allowed a
// prefetched Poppins file). The manager pages now load only Poppins, every
// download included, and the root not-found page too.
test.describe("Poppins on the manager pages and the root not-found page, served by kost-web (panel-figma-v4 R2)", () => {
  test("/pengelola/masuk loads only Poppins from /_next/static/media and nothing from Google", async ({ page }) => {
    const watched = await openAndWatch(page, "/pengelola/masuk");
    await expectServedFont(page, watched, PUBLIC_FAMILY, PANEL_FAMILY, "h1", true);
  });

  test("/pengelola/kamar with a manager session loads only Poppins from /_next/static/media and nothing from Google", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    const watched = await openAndWatch(page, "/pengelola/kamar");
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
    await expectServedFont(page, watched, PUBLIC_FAMILY, PANEL_FAMILY, "h1", true);
  });

  test("the root not-found page loads only Poppins from /_next/static/media and nothing from Google", async ({ page }) => {
    const watched = await openAndWatch(page, "/halaman-yang-tidak-ada");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectServedFont(page, watched, PUBLIC_FAMILY, PANEL_FAMILY, "h1", true, false);
  });

  test("the manager pages declare Poppins in exactly the weights 400, 500, 600, and 700", async ({ page }) => {
    await page.goto("/pengelola/masuk");
    await page.waitForLoadState("networkidle");
    const weights = await page.evaluate((family) => {
      const found = new Set<string>();
      for (const sheet of Array.from(document.styleSheets)) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        for (const rule of Array.from(rules)) {
          if (!(rule instanceof CSSFontFaceRule)) continue;
          if (rule.style.getPropertyValue("font-family").replace(/["']/g, "").trim() !== family) continue;
          found.add(rule.style.getPropertyValue("font-weight").trim());
        }
      }
      return [...found].sort();
    }, PUBLIC_FAMILY);
    expect(weights).toEqual(PUBLIC_WEIGHTS);
  });
});
