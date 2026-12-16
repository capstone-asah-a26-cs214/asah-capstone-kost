import { expect, type BrowserContext, type Page } from "@playwright/test";
import { accountWithSession, setSessionCookie, type E2EAccount } from "./auth-helpers";

// Shared checks of the room panel screens (room-management R10.1): a 360 px
// phone screen without sideways scrolling, and controls large enough for a
// finger.

// The smallest height of a control, in CSS pixels (owner, 23 November 2026:
// "target sentuh minimal sekitar 44 px").
export const MIN_TOUCH_TARGET_PX = 44;

// Signs a made-up manager in, with a session cookie made by the Admin SDK.
export async function signInAsManager(context: BrowserContext): Promise<E2EAccount> {
  const account = await accountWithSession({ admin: true });
  await setSessionCookie(context, account.sessionCookie);
  return account;
}

export async function expectFitsPhoneWidth(page: Page): Promise<void> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "page width at 360 px").toBeLessThanOrEqual(360);
}

// Every visible button, link, text field, select, and text area of the panel
// header and the main content is at least 44 px high. A checkbox or radio
// counts through the label around it, which is what the finger presses.
export async function expectTouchTargets(page: Page): Promise<void> {
  const small = await page.evaluate(async (min) => {
    // Fractional translations can turn a 44px box into 43.99997px mid-frame.
    // Measure after finite entrances and transitions, never a pending loop.
    const moving = document.getAnimations().filter((animation) =>
      animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime),
    );
    await Promise.allSettled(moving.map((animation) => animation.finished));
    const found: string[] = [];
    const selector = [
      "header a",
      "header button",
      // panel-figma-v4 R4.6: the tabs, the side menu, and its Keluar.
      'nav[aria-label="Navigasi panel"] a',
      'nav[aria-label="Navigasi panel"] button',
      "main a",
      "main button",
      "main select",
      "main textarea",
      "main input",
    ].join(", ");
    for (const element of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
      if (element instanceof HTMLInputElement && element.type === "hidden") continue;
      const box = element.getBoundingClientRect();
      if (box.width === 0 && box.height === 0) continue;
      if (getComputedStyle(element).visibility === "hidden") continue;
      let target: HTMLElement = element;
      if (element instanceof HTMLInputElement && ["checkbox", "radio", "file"].includes(element.type)) {
        const label = element.closest("label");
        if (!label) {
          found.push(`${element.type} without a label around it: ${element.outerHTML.slice(0, 120)}`);
          continue;
        }
        target = label;
      }
      const height = target.getBoundingClientRect().height;
      if (height < min) found.push(`${height} px: ${target.outerHTML.slice(0, 120)}`);
    }
    return found;
  }, MIN_TOUCH_TARGET_PX);
  expect(small, "controls lower than 44 px").toEqual([]);
}

// panel-figma-v4 R5.9: every part of the panel navigation (side menu and
// bottom tabs) is in the page and hidden, as when printing. Replaces the
// check of the old panel <header>.
export async function expectPanelNavigationHidden(page: Page): Promise<void> {
  const navs = page.locator('nav[aria-label="Navigasi panel"]');
  expect(await navs.count(), "panel navigation in the page").toBeGreaterThan(0);
  for (const nav of await navs.all()) await expect(nav).toBeHidden();
}

// Both checks of R10.1 at once.
export async function expectPhoneReady(page: Page): Promise<void> {
  await expectFitsPhoneWidth(page);
  await expectTouchTargets(page);
}
