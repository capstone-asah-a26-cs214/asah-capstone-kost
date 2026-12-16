import { expect, test, type Page } from "@playwright/test";
import { CONNECTION_LOST_MESSAGE } from "@/lib/action-client";
import { clearFirestore, seedRoom } from "./helpers";
import { expectNoMotion } from "./motion-helpers";
import { signInAsManager } from "./panel-helpers";

test.beforeEach(async ({ context }) => {
  await clearFirestore();
  await seedRoom("CONTOH-01", { status: "available" });
  await signInAsManager(context);
});

// Hold only the first save, then let it reach the local server. Subsequent
// actions (including Undo) and ordinary page loads can complete as usual.
async function holdFirstSave(page: Page) {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => { release = resolve; });
  let saves = 0;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() === "POST" && request.headers()["next-action"] && ++saves === 1) {
      await ready;
    }
    await route.continue();
  });
  return { release, count: () => saves };
}

for (const width of [360, 1280]) {
  for (const motion of ["no-preference", "reduce"] as const) {
    test.describe(`panel at ${width}px with ${motion}`, () => {
      const reduce = motion === "reduce";
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.emulateMedia({ reducedMotion: motion });
      });

      test("menu, arrow keys, one save and Undo keep the live region", async ({ page }) => {
        await page.goto("/pengelola");
        const counters = page.getByTestId("room-count");
        if (reduce) await expectNoMotion(page);
        else {
          await expect(counters.first()).toHaveCSS("animation-name", "trail-in");
          await expect(counters.nth(2)).toHaveCSS("animation-delay", "0.11s");
        }
        const menu = page.locator('nav[aria-label="Navigasi panel"]:visible');
        await menu.locator('a[href="/pengelola/kamar"]').click();
        const active = menu.locator('[aria-current="page"]');
        await expect(active).toHaveAttribute("href", "/pengelola/kamar");
        if (!reduce) await expect(active.locator("svg")).toHaveCSS("animation-name", "selection-in");
        const group = page.getByRole("radiogroup", { name: "Status kamar CONTOH-01" });
        const available = group.getByRole("radio", { name: "Tersedia" });
        const occupied = group.getByRole("radio", { name: "Terisi" });
        await expect(available).toBeEnabled();
        const save = await holdFirstSave(page);
        await available.focus();
        await page.keyboard.press("ArrowRight");
        await expect(occupied).toBeFocused();
        await expect(available).toBeChecked();
        expect(save.count()).toBe(0);
        try {
          await page.keyboard.press("Enter");
          await expect(group).toHaveAttribute("aria-busy", "true");
          await expect(occupied).toBeChecked();
          await expect(occupied).toBeDisabled();
          await expect.poll(save.count).toBe(1);
          if (reduce) await expectNoMotion(page);
          else await expect(occupied.locator("svg")).toHaveCSS("animation-name", "selection-in");
        } finally {
          save.release();
        }
        const toast = page.locator("[data-status-toast]");
        await expect(toast).toHaveAttribute("aria-live", "polite");
        await expect(toast).toContainText("Status CONTOH-01 disimpan.");
        await expect(group).toHaveAttribute("aria-busy", "false");
        if (reduce) await expectNoMotion(page);
        else await expect(toast.locator("> div")).toHaveCSS("animation-name", "feedback-in");
        await toast.getByRole("button", { name: "Urungkan" }).click();
        await expect(toast).toContainText("dikembalikan ke Tersedia.");
        await expect(available).toBeChecked();
        expect(save.count()).toBe(2);
        await toast.getByRole("button", { name: "Tutup notifikasi" }).click();
        await expect(toast).toBeEmpty();
        if (reduce) await expectNoMotion(page);
      });

      test("disabled save bar, successful save, failure recovery and dialog focus", async ({ page }) => {
        await page.goto("/pengelola/kamar/CONTOH-01");
        await expect(page.getByRole("radio", { name: "Tersedia", exact: true })).toBeEnabled();
        const form = page.getByRole("form", { name: "Data kamar" });
        const field = form.getByLabel("Harga per bulan (rupiah)");
        const bar = form.locator("[data-panel-save-bar]");
        const submit = bar.getByRole("button");
        const save = await holdFirstSave(page);
        await field.fill("810000");
        try {
          await submit.click();
          await expect(form).toHaveAttribute("aria-busy", "true");
          await expect(submit).toBeDisabled();
          await expect(submit).toHaveText("Menyimpan…");
          if (reduce) await expectNoMotion(page);
          else {
            await expect(submit).toHaveCSS("animation-name", "save-press");
            expect(await bar.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe("progress-sweep");
          }
        } finally {
          save.release();
        }
        await expect(bar.getByRole("status")).toHaveText("Perubahan tersimpan.");
        expect(await bar.evaluate((el) => getComputedStyle(el, "::before").animationName)).toBe("none");
        await expect(submit).toBeEnabled();
        expect(save.count()).toBe(1);
        if (reduce) await expectNoMotion(page);
        else await expect(bar.getByRole("status")).toHaveCSS("animation-name", "feedback-in");
        await page.route("**/*", (route) => route.request().headers()["next-action"] ? route.abort() : route.continue());
        await field.fill("820000");
        await submit.click();
        await expect(bar.getByRole("alert")).toHaveText(CONNECTION_LOST_MESSAGE);
        await expect(submit).toBeEnabled();
        await expect(field).toHaveValue("820000");
        if (reduce) await expectNoMotion(page);
        else await expect(bar.getByRole("alert")).toHaveCSS("animation-name", "feedback-in");

        const deactivate = page.getByRole("button", { name: "Nonaktifkan", exact: true });
        await deactivate.click();
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("button", { name: "Batal" })).toBeFocused();
        if (reduce) await expectNoMotion(page);
        else {
          await expect(dialog).toHaveCSS("animation-name", "dialog-in");
          expect(await dialog.evaluate((el) => getComputedStyle(el, "::backdrop").animationName)).toBe("backdrop-in");
        }
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(deactivate).toBeFocused();
      });

      test("priority, copy status, manual selection, changing a month and print", async ({ page }) => {
        await page.addInitScript(() => {
          let copies = 0;
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: async () => { if (++copies > 1) throw new Error("Denied"); } },
          });
        });
        await page.goto("/pengelola/bagikan");
        const headings = page.locator('[aria-labelledby="promotion-priority-title"] h3');
        await expect(headings).toHaveCount(3);
        if (reduce) await expectNoMotion(page);
        else await expect(headings.first()).toHaveCSS("animation-name", "feedback-in");
        await page.getByRole("link", { name: "Ke teks bagikan" }).click();
        await expect(page.locator("#teks-bagikan")).toBeFocused();
        if (!reduce) await expect(page.locator("#teks-bagikan label")).toHaveCSS("animation-name", "feedback-in");
        const copy = page.getByRole("button", { name: "Salin teks" });
        const message = page.getByTestId("share-status");
        await copy.click();
        await expect(message).toHaveAttribute("role", "status");
        await expect(message).toContainText("Teks tersalin.");
        if (reduce) await expectNoMotion(page);
        else await expect(message).toHaveCSS("animation-name", "feedback-in");
        await copy.click();
        await expect(message).toContainText("Teks belum tersalin.");
        await expect(page.getByTestId("share-text")).toBeFocused();
        if (reduce) await expectNoMotion(page);

        await page.goto("/pengelola/ringkasan");
        const title = page.getByTestId("owner-summary-month");
        const month = await title.innerText();
        await page.getByRole("link", { name: "Bulan sebelumnya" }).click();
        await expect(title).not.toHaveText(month);
        await expect(title).toHaveCSS("animation-name", "none");
        if (reduce) await expectNoMotion(page);
        else await expect(page.getByTestId("owner-action-brief")).toHaveCSS("animation-name", "feedback-in");
        await page.emulateMedia({ media: "print" });
        await expect(title).toBeVisible();
        await expectNoMotion(page);
        await page.goto("/pengelola/poster");
        await expect(page.locator("main")).toBeVisible();
        await expectNoMotion(page);

        await page.emulateMedia({ media: "screen", reducedMotion: motion });
        await page.goto("/pengelola/indikator");
        const form = page.getByTestId("indicator-filter-form");
        await form.locator("#ind-ac").selectOption({ label: "AC" });
        await form.locator('button[type="submit"]').click();
        await page.waitForURL((url) => Boolean(url.search));
        await expect(page.getByTestId("occupancy-table")).toBeVisible();
        if (reduce) await expectNoMotion(page);
        else await expect(page.locator('[aria-labelledby="occupancy-title"] > div')).toHaveCSS("animation-name", "feedback-in");
        await page.goto("/pengelola/indikator#perbandingan-promosi");
        await expect(page.locator("#channel-insights-title")).toBeVisible();
        if (reduce) await expectNoMotion(page);
        else await expect(page.locator("#channel-insights-title")).toHaveCSS("animation-name", "feedback-in");
      });
    });
  }
}
