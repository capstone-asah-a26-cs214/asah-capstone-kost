import { expect, test } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { expectNoMotion } from "./motion-helpers";

test.beforeEach(async ({ page }) => {
  await clearFirestore();
  await seedRoom("UJI-CHAT", { status: "available" });
  await page.route("**/api/chat/warmup", (route) => route.fulfill({ json: { data: { suggestions: ["Bisa survei?"] } } }));
});

for (const width of [360, 1280]) {
  for (const motion of ["no-preference", "reduce"] as const) {
    test(`open, wait, announce once, recover and close at ${width}px with ${motion}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ reducedMotion: motion });
      const reduce = motion === "reduce";
      let release!: () => void;
      const reply = new Promise<void>((resolve) => { release = resolve; });
      let sent = 0;
      await page.route("**/api/chat", async (route) => {
        if (sent++ > 0) return route.abort("connectionfailed");
        await reply;
        await route.fulfill({ json: { data: {
          reply: "Silakan cek jadwal simulasi.", reply_type: "answer", room_codes: [], suggest_contact: false, suggestions: [],
        } } });
      });
      await page.goto("/");
      const toggle = page.getByTestId("chat-widget-toggle");
      const panel = page.getByTestId("chat-widget-panel");
      const input = page.getByTestId("chat-input");
      const live = page.getByTestId("chat-live-region");
      await toggle.click();
      await expect(input).toBeFocused();
      await expect(panel).toHaveAttribute("role", "dialog");
      await expect(live).toHaveAttribute("aria-live", "polite");
      await expect(live).toHaveAttribute("aria-atomic", "true");
      if (reduce) await expectNoMotion(page);
      else await expect(panel).toHaveCSS("animation-name", "chat-open");
      try {
        await input.fill("Bisa survei?");
        await input.press("Enter");
        const loading = page.getByTestId("chat-loading");
        await expect(loading).toBeVisible();
        await expect(loading).toHaveAttribute("role", "status");
        await expect(page.getByTestId("chat-submit")).toBeDisabled();
        if (reduce) await expectNoMotion(page);
        else {
          const dots = loading.locator(".chat-dot");
          await expect(dots).toHaveCount(3);
          for (const dot of await dots.all()) await expect(dot).toHaveCSS("animation-iteration-count", "1");
          await loading.evaluate(async (node) => {
            await Promise.all(node.getAnimations({ subtree: true }).map((effect) => effect.finished));
          });
          await expect(loading).toBeVisible();
          expect(await loading.evaluate((node) => node.getAnimations({ subtree: true }).length)).toBe(0);
        }
      } finally {
        release();
      }
      const answer = page.getByTestId("chat-message-assistant");
      await expect(live).toContainText("Silakan cek jadwal simulasi.");
      await expect(answer).toHaveCount(1);
      await expect(page.getByTestId("chat-loading")).toHaveCount(0);
      if (reduce) await expectNoMotion(page);
      else await expect(answer).toHaveCSS("animation-name", "feedback-in");
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(toggle).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "false");

      await toggle.click();
      await expect(input).toBeFocused();
      await expect(answer).toHaveCSS("animation-name", "none");
      await input.fill("Pertanyaan lain");
      await input.press("Enter");
      const error = page.getByTestId("chat-error");
      await expect(error).toBeVisible();
      await expect(error).toHaveAttribute("role", "alert");
      await expect(input).toHaveValue("Pertanyaan lain");
      await expect(answer).toHaveCount(1);
      if (reduce) await expectNoMotion(page);
      else await expect(error).toHaveCSS("animation-name", "feedback-in");
      await page.getByTestId("chat-widget-close").click();
      await expect(toggle).toBeFocused();
      expect(sent).toBe(2);
      if (reduce) await expectNoMotion(page);
    });
  }
}
