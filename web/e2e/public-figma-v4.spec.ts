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

});

test.describe("header and desktop navigation (public-figma-v4 Task 4, R4)", () => {
  test("phone: the round chatbot icon button opens the chat, with no WhatsApp link in the header (R4.1, R4.3)", async ({ page }) => {
    await page.goto("/");
    const header = page.getByRole("banner");
    const icon = header.getByTestId("header-chatbot-icon");
    await expect(icon).toBeVisible();
    const box = await icon.boundingBox();
    expect(Math.round(box?.width ?? 0)).toBe(44);
    expect(Math.round(box?.height ?? 0)).toBe(44);
    expect(await icon.evaluate((el) => getComputedStyle(el).borderRadius)).not.toBe("0px");
    expect(await icon.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    await expect(header.getByTestId("header-whatsapp-link")).toBeHidden();
    await expect(header.getByTestId("header-chatbot-button")).toBeHidden();
    await icon.click();
    await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  });

  test("desktop: the anchor navigation and two outlined buttons, and the skip link stays the first focus (R4.2, R4.5)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const header = page.getByRole("banner");
    const nav = header.getByRole("navigation", { name: "Navigasi utama" });
    await expect(nav.getByRole("link")).toHaveText(["Beranda", "Kamar", "Lokasi", "Biaya & aturan"]);
    await expect(nav.getByRole("link", { name: "Beranda" })).toHaveAttribute("aria-current", "page");
    for (const testId of ["header-chatbot-button", "header-whatsapp-link"]) {
      const button = header.getByTestId(testId);
      await expect(button).toBeVisible();
      const look = await button.evaluate((el) => {
        const style = getComputedStyle(el);
        return { background: style.backgroundColor, border: style.borderTopColor, color: style.color };
      });
      expect(look, testId).toEqual({ background: "rgb(255, 255, 255)", border: rgb("#2563EB"), color: rgb("#2563EB") });
    }
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("skip-link")).toBeFocused();

    // On a room page the anchors lead back to /.
    await page.goto("/kamar/E2E-V4-A");
    const roomNav = page.getByRole("banner").getByRole("navigation", { name: "Navigasi utama" });
    expect(await roomNav.getByRole("link").evaluateAll((all) => all.map((a) => a.getAttribute("href")))).toEqual([
      "/",
      "/#kamar",
      "/#lokasi",
      "/biaya-dan-aturan",
    ]);
  });
});

test.describe("home banner and starting price (public-figma-v4 Task 5, R5, R6)", () => {
  // Synthetic prices only. The lowest real available price is 234567: the
  // simulated room (123456) and the occupied room (100000) never count (Q1).
  test("at 1280 px the 'Mulai dari' card shows the lowest real available price per month; at 360 px it waits for the bottom bar", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-D", { status: "available", monthlyPrice: 234567 });
    await seedRoom("E2E-V4-E", { status: "available", monthlyPrice: 123456, dataSource: "simulated" });
    await seedRoom("E2E-V4-F", { status: "occupied", monthlyPrice: 100000 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const card = page.getByTestId("hero-starting-price");
    await expect(card).toBeVisible();
    await expect(card).toHaveText("Mulai dariRp234.567/bln");
    expect(await card.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    const price = card.getByText("Rp234.567");
    expect(await price.evaluate((el) => getComputedStyle(el).color)).toBe(rgb("#2563EB"));
    expect(await price.evaluate((el) => getComputedStyle(el).fontSize)).toBe("20px");

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(card).toBeHidden();
  });

  // Restores the placement check of the "Mulai dari" card with a real
  // (non-simulated) available room: right of the title, inside the banner.
  for (const size of [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1920, height: 1080 },
  ]) {
    test(`at ${size.width}x${size.height} the 'Mulai dari' card sits right of the title, inside the banner`, async ({ page }) => {
      await seedRoom("E2E-V4-D", { status: "available", monthlyPrice: 234567 });
      await page.setViewportSize(size);
      await page.goto("/");
      const card = page.getByTestId("hero-starting-price");
      await expect(card).toBeVisible();
      const [cardBox, titleBox, heroBox] = await Promise.all([
        card.boundingBox(),
        page.getByTestId("hero-sign").locator("h1").boundingBox(),
        page.getByTestId("hero-sign").boundingBox(),
      ]);
      expect(cardBox && titleBox && heroBox).toBeTruthy();
      if (!cardBox || !titleBox || !heroBox) return;
      expect(cardBox.x).toBeGreaterThanOrEqual(titleBox.x + titleBox.width);
      expect(cardBox.x).toBeGreaterThanOrEqual(heroBox.x);
      expect(cardBox.y).toBeGreaterThanOrEqual(heroBox.y);
      expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(heroBox.x + heroBox.width);
      expect(cardBox.y + cardBox.height).toBeLessThanOrEqual(heroBox.y + heroBox.height);
    });
  }
});

test.describe("'Cari kamar' card and active filters (public-figma-v4 Task 6, R7)", () => {
  test("phone: open card with three labelled 44 px selects on the control line, no type select or chip row; a search sends the flags to /api/visits and shows 44 px soft chips", async ({
    page,
  }) => {
    const visitPayloads: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith("/api/visits")) visitPayloads.push(request.postData() ?? "");
    });
    await page.goto("/");
    const form = page.getByTestId("room-filter-form");
    await expect(form).toBeVisible();
    for (const label of ["Pendingin", "Rumah", "Kamar mandi"]) {
      const select = form.getByLabel(label, { exact: true });
      await expect(form.getByText(label, { exact: true })).toBeVisible();
      expect((await select.boundingBox())?.height ?? 0, label).toBeGreaterThanOrEqual(44);
      const edge = await select.evaluate((el) => getComputedStyle(el.closest("div") as HTMLElement).borderTopColor);
      expect(edge, label).toBe(rgb(PUBLIC_THEME_OVERRIDES["control-line"]));
    }
    await expect(form.locator("select")).toHaveCount(3);
    await expect(form.getByText(/Tipe kamar/i)).toHaveCount(0);
    // No Figma chip row Semua / Tersedia / AC / Non-AC (K4, R7.6).
    await expect(page.getByRole("link", { name: "Semua", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Non-AC", exact: true })).toHaveCount(0);

    await form.getByLabel("Pendingin").selectOption("ya");
    await form.getByLabel("Kamar mandi", { exact: true }).selectOption("1");
    await form.getByRole("button", { name: "Cari kamar" }).click();
    await page.waitForURL((url) => url.searchParams.get("ac") === "ya" && url.searchParams.get("kmd") === "1");
    // R7.7: the visit of the filtered catalogue carries the filter flags.
    await expect
      .poll(() => visitPayloads.map((body) => JSON.parse(body)).find((body) => body.filters?.ac === true)?.filters)
      .toEqual({ ac: true, kmd: true, rumah: false, tersedia: false });

    for (const key of ["ac", "privateBathroom"]) {
      const chip = page.getByTestId(`filter-chip-${key}`);
      await expect(chip).toBeVisible();
      expect((await chip.boundingBox())?.height ?? 0, key).toBeGreaterThanOrEqual(44);
      // Soft chip, not a blue fill (owner decision, 11 Dec 2026).
      expect(await chip.evaluate((el) => getComputedStyle(el).backgroundColor), key).toBe(rgb("#E8EFFE"));
      expect(await chip.evaluate((el) => getComputedStyle(el).color), key).toBe(rgb("#1D4ED8"));
    }
  });
});

test.describe("public status pill in the panel (public-figma-v4 Task 3)", () => {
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
