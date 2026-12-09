import { expect, test } from "@playwright/test";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { clearFirestore, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// Spec public-refresh, on the standalone build with the emulators. Rooms are
// made up (codes E2E-R-...); nothing reaches a real project.

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

const PANEL_ACCENT = rgb("#0E6B5E");
const PUBLIC_ACCENT = rgb(PUBLIC_THEME_OVERRIDES.accent);
const PUBLIC_PAGE = rgb(PUBLIC_THEME_OVERRIDES.page);

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-R-01", { status: "available" });
});

test.describe("public page tokens (R2.5, R2.6)", () => {
  test("the public pages use the Kapur page colour and the Nila link and focus colour", async ({ page }) => {
    for (const path of ["/", "/kamar/E2E-R-01", "/biaya-dan-aturan"]) {
      await page.goto(path);
      const wrapper = page.locator('[data-theme="public"]');
      await expect(wrapper, path).toHaveCount(1);
      expect(await wrapper.evaluate((el) => getComputedStyle(el).backgroundColor), path).toBe(PUBLIC_PAGE);
      expect(
        await wrapper.evaluate((el) => getComputedStyle(el).getPropertyValue("--color-accent").trim().toUpperCase()),
        path,
      ).toBe(PUBLIC_THEME_OVERRIDES.accent);
    }

    await page.goto("/");
    const mapsLink = page.getByTestId("site-location").getByRole("link", { name: "Buka di Google Maps" });
    await expect(mapsLink).toBeVisible();
    expect(await mapsLink.evaluate((el) => getComputedStyle(el).color)).toBe(PUBLIC_ACCENT);
    await mapsLink.focus();
    expect(await mapsLink.evaluate((el) => getComputedStyle(el).outlineColor)).toBe(PUBLIC_ACCENT);
  });

  test("the manager panel keeps the shared teal accent", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    const addRoom = page.getByRole("link", { name: "Tambah kamar" });
    await expect(addRoom).toBeVisible();
    expect(await addRoom.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PANEL_ACCENT);
    await expect(page.locator('[data-theme="public"]')).toHaveCount(0);
  });
});
