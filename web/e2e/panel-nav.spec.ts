import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { expectPanelNavigationHidden, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 4 (R5.1 to R5.11, R15.1, R16.4; K10, K11, Q6;
// [turunan PF3, PF4, PF14 to PF16]): the bottom tabs below 1024 px, the side
// menu from 1024 px, /pengelola/lainnya, and "Keluar" in its three places,
// in the built server. Made-up room CONTOH-01 only.

const SIGN_IN_URL = /\/pengelola\/masuk(\?keluar=perangkat-ini)?$/;
const NAV = "Navigasi panel";

const nav = (page: Page) => page.getByRole("navigation", { name: NAV });
const pageWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

async function currentLabels(page: Page): Promise<string[]> {
  return nav(page)
    .locator('[aria-current="page"]')
    .evaluateAll((elements) => elements.map((element) => (element.textContent ?? "").trim()));
}

test.describe("bottom tabs below 1024 px (R5.2, R5.4, R5.8)", () => {
  test("shows four tabs with the current one marked on every kind of page, and fits 360 px", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    for (const [path, current] of [
      ["/pengelola", "Beranda"],
      ["/pengelola/kamar", "Kamar"],
      ["/pengelola/indikator", "Indikator"],
      ["/pengelola/faq", "Lainnya"],
      ["/pengelola/poster", "Lainnya"],
      ["/pengelola/lainnya", "Lainnya"],
    ] as const) {
      await page.goto(path);
      const links = nav(page).getByRole("link");
      await expect(links, path).toHaveText(["Beranda", "Kamar", "Indikator", "Lainnya"]);
      expect(await currentLabels(page), path).toEqual([current]);
      for (const height of await links.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height))) {
        expect(height, path).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
      }
      // The fixed tabs stay at the bottom of the screen.
      const box = await nav(page).boundingBox();
      expect((box?.y ?? 0) + (box?.height ?? 0), path).toBeGreaterThanOrEqual(779);
      expect(await pageWidth(page), path).toBeLessThanOrEqual(360);
    }
  });

  test("leaves the tabs out on the add and edit pages of a room ([turunan PF4], R5.8)", async ({ page, context }) => {
    await clearFirestore();
    await seedRoom("CONTOH-01");
    await signInAsManager(context);
    for (const path of ["/pengelola/kamar/baru", "/pengelola/kamar/CONTOH-01"]) {
      await page.goto(path);
      await expect(page.locator("main h1"), path).toBeVisible();
      await expect(page.locator("[data-panel-bottom-nav]"), path).toHaveCount(0);
    }
  });

  test("keeps a focused control clear of the tabs (R16.4)", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.goto("/pengelola");
    const padding = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingBottom);
    expect(padding).toBe("96px");
  });
});

test.describe("side menu from 1024 px (R5.3, R5.4)", () => {
  test("lists the pages of [turunan PF3], marks the current one, and opens the catalogue in a new tab", async ({
    page,
    context,
  }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengelola/poster");
    const menu = nav(page);
    await expect(menu.getByRole("listitem")).toHaveText([
      "Beranda",
      "Kamar",
      "Indikator",
      "Ringkasan",
      "Chatbot",
      "Biaya & aturan",
      "Perawatan",
      "Bagikan",
      "Poster",
      "Profil kost",
    ]);
    expect(await currentLabels(page)).toEqual(["Poster"]);
    await expect(menu.getByRole("link", { name: "Biaya & aturan" })).toHaveAttribute("href", "/pengelola/faq");
    const catalogue = menu.getByRole("link", { name: "Lihat katalog publik" });
    await expect(catalogue).toHaveAttribute("href", "/");
    await expect(catalogue).toHaveAttribute("target", "_blank");
    await expect(catalogue).toHaveAttribute("rel", "noopener");
    // [Q1] The catalogue card is soft, not a filled blue button.
    expect(await catalogue.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(232, 239, 254)");
    // No bottom tabs at this width.
    await expect(page.locator("[data-panel-bottom-nav]")).toBeHidden();
    const box = await menu.boundingBox();
    expect(Math.round(box?.width ?? 0)).toBe(256);
    expect(await pageWidth(page)).toBeLessThanOrEqual(1280);
  });

  test("signs out from the side menu (R5.11)", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengelola/kamar");
    await nav(page).getByRole("button", { name: "Keluar", exact: true }).click();
    await expect(page).toHaveURL(SIGN_IN_URL);
  });
});

test.describe("/pengelola/lainnya (R5.7, R5.10, R15.1)", () => {
  test("without a session goes to the sign-in page with 307 and renders nothing of the page", async ({ page, request }) => {
    const response = await request.get("/pengelola/lainnya", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"] ?? "").toContain("/pengelola/masuk");
    await page.goto("/pengelola/lainnya");
    await expect(page).toHaveURL(/\/pengelola\/masuk$/);
    await expect(page.getByRole("heading", { name: "Lainnya" })).toHaveCount(0);
  });

  test("lists every other page, the catalogue in a new tab, and Keluar, which signs out (Q6)", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.goto("/pengelola/lainnya");
    await expect(page.getByRole("heading", { name: "Lainnya", level: 1 })).toBeVisible();
    const rows = page.getByTestId("lainnya-rows").getByRole("link");
    await expect(rows).toHaveText([
      "Ringkasan",
      "Chatbot",
      "Biaya & aturan",
      "Perawatan",
      "Bagikan",
      "Poster",
      "Profil kost",
      /^Lihat katalog/,
    ]);
    const hrefs = await rows.evaluateAll((elements) => elements.map((element) => element.getAttribute("href")));
    expect(hrefs).toEqual([
      "/pengelola/ringkasan",
      "/pengelola/chatbot",
      "/pengelola/faq",
      "/pengelola/perawatan",
      "/pengelola/bagikan",
      "/pengelola/poster",
      "/pengelola/profil-kost",
      "/",
    ]);
    await expect(rows.last()).toHaveAttribute("target", "_blank");
    await expect(rows.last()).toContainText("Membuka katalog publik di tab baru");
    for (const height of await rows.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().height))) {
      expect(height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    }
    expect(await pageWidth(page)).toBeLessThanOrEqual(360);

    const signOut = page.getByRole("main").getByRole("button", { name: "Keluar", exact: true });
    expect((await signOut.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await signOut.click();
    await expect(page).toHaveURL(SIGN_IN_URL);
  });
});

test.describe("Keluar in the blue dashboard header on a phone (R5.11, Q6)", () => {
  test("is a 44 px icon button named Keluar that signs out", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.goto("/pengelola");
    const header = page.getByTestId("dashboard-header");
    await expect(header).toContainText("Halo, Pengelola");
    const button = header.getByRole("button", { name: "Keluar", exact: true });
    const box = await button.boundingBox();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    // R4.3: the decorative circle is not behind the white text.
    const circle = await header.getByTestId("dashboard-header-circle").boundingBox();
    for (const text of await header.locator("p").all()) {
      const t = await text.boundingBox();
      const overlaps =
        circle !== null &&
        t !== null &&
        t.x < circle.x + circle.width &&
        circle.x < t.x + t.width &&
        t.y < circle.y + circle.height &&
        circle.y < t.y + t.height;
      expect(overlaps, await text.innerText()).toBe(false);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(header).toBeHidden();
    await page.setViewportSize({ width: 360, height: 780 });
    await button.click();
    await expect(page).toHaveURL(SIGN_IN_URL);
  });
});

test.describe("printing (R5.9)", () => {
  test("hides the side menu and the bottom tabs", async ({ page, context }) => {
    await clearFirestore();
    await signInAsManager(context);
    await page.goto("/pengelola/poster");
    await page.emulateMedia({ media: "print" });
    await expectPanelNavigationHidden(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectPanelNavigationHidden(page);
  });
});
