import { expect, test, type Page } from "@playwright/test";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { clearFirestore, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// Spec public-figma-v4, on the standalone build with the emulators, at the
// default 360 px phone screen. Made-up rooms only:
//   E2E-V4-A  available
//   E2E-V4-B  occupied
//   E2E-V4-C  unconfirmed

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

const STATUS_COLOURS = {
  available: { background: PUBLIC_THEME_OVERRIDES["available-bg"], color: PUBLIC_THEME_OVERRIDES["available-ink"] },
  occupied: { background: PUBLIC_THEME_OVERRIDES["occupied-bg"], color: PUBLIC_THEME_OVERRIDES["occupied-ink"] },
  unconfirmed: { background: PUBLIC_THEME_OVERRIDES["unconfirmed-bg"], color: PUBLIC_THEME_OVERRIDES["unconfirmed-ink"] },
} as const;

type Status = keyof typeof STATUS_COLOURS;

// Waits until the pill is visible first: the room list is streamed, and until
// React moves it into place it sits in a hidden holder at the end of <body>,
// outside the public wrapper, where the public styles do not apply.
async function pillLook(page: Page, selector: string) {
  const pill = page.locator(selector).first();
  await expect(pill).toBeVisible();
  return pill.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      fontSize: style.fontSize,
      lineHeight: style.lineHeight,
      fontWeight: style.fontWeight,
      paddingLeft: style.paddingLeft,
      paddingRight: style.paddingRight,
      paddingTop: style.paddingTop,
      background: style.backgroundColor,
      color: style.color,
      borderStyle: style.borderTopStyle,
      borderColor: style.borderTopColor,
    };
  });
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-V4-A", { status: "available" });
  await seedRoom("E2E-V4-B", { status: "occupied" });
  await seedRoom("E2E-V4-C", { status: "unconfirmed" });
});

test.describe("public status pill in the v4 look (public-figma-v4 Task 3)", () => {
  // Owner's decision of 10 December 2026: 12 px, not the 11 px Figma "Mikro".
  test("the catalogue pills take the 12/16 pill type, the Figma padding, and the v4 colours of each status", async ({ page }) => {
    await page.goto("/");
    for (const status of Object.keys(STATUS_COLOURS) as Status[]) {
      const look = await pillLook(page, `[data-testid="room-card"] span[data-status="${status}"]`);
      expect(look.fontSize, status).toBe("12px");
      expect(look.lineHeight, status).toBe("16px");
      expect(look.fontWeight, status).toBe("500");
      expect([look.paddingTop, look.paddingLeft, look.paddingRight], status).toEqual(["4px", "8px", "10px"]);
      expect(look.background, status).toBe(rgb(STATUS_COLOURS[status].background));
      expect(look.color, status).toBe(rgb(STATUS_COLOURS[status].color));
    }
    // "Belum terkonfirmasi" keeps its dashed orange edge and never the available colours.
    const unconfirmed = await pillLook(page, '[data-testid="room-card"] span[data-status="unconfirmed"]');
    expect(unconfirmed.borderStyle).toBe("dashed");
    expect(unconfirmed.borderColor).toBe(rgb(PUBLIC_THEME_OVERRIDES["unconfirmed-line"]));
    expect(unconfirmed.background).not.toBe(rgb(PUBLIC_THEME_OVERRIDES["available-bg"]));
  });

  test("the panel pill keeps its 13 px type and the shared dark 'Terisi' colours (R1.7)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
    const look = await pillLook(page, 'main span[data-status="occupied"]');
    expect(look.fontSize).toBe("13px");
    expect(look.fontWeight).toBe("600");
    expect(look.background).toBe(rgb("#3E4747"));
    expect(look.color).toBe(rgb("#FFFFFF"));
  });
});
