import { expect, test, type Page } from "@playwright/test";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { BARE_SITE_SERVER, FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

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
    // public-figma-v4 Task 7 (Q4): a filter that shows the cards of all three
    // statuses (the unfiltered cards are the available rooms only).
    await page.goto("/?rumah=depan");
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
        page.getByTestId("hero-banner").locator("h1").boundingBox(),
        page.getByTestId("hero-banner").boundingBox(),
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
      await expect(chip).toHaveCSS("transform", "none");
      expect((await chip.boundingBox())?.height ?? 0, key).toBeGreaterThanOrEqual(44);
      // Soft chip, not a blue fill (owner decision, 11 Dec 2026).
      expect(await chip.evaluate((el) => getComputedStyle(el).backgroundColor), key).toBe(rgb("#E8EFFE"));
      expect(await chip.evaluate((el) => getComputedStyle(el).color), key).toBe(rgb("#1D4ED8"));
    }
  });
});

test.describe("room cards, status grid, and the info card (public-figma-v4 Task 7, R8, R9)", () => {
  for (const size of [
    { width: 360, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    test(`at ${size.width} px a v4 card has its title, chips, blue price, and soft 'Lihat kamar', and a room without facilities has no facility chip`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await seedRoom("E2E-V4-E", { status: "available", monthlyPrice: 123456, facilities: [], roomLengthM: 3, roomWidthM: 4 });
      await page.goto("/");
      const card = page.locator('[data-testid="room-card"][data-code="E2E-V4-A"]');
      await expect(card).toBeVisible();
      await expect(card.getByRole("heading", { level: 3 })).toHaveText("Kamar E2E-V4-A");
      await expect(card.getByTestId("card-ac")).toHaveText("AC");
      const go = card.getByTestId("card-go");
      await expect(go).toHaveText("Lihat kamar");
      expect((await go.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(await go.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
        rgb("#E8EFFE"),
        rgb("#1D4ED8"),
      ]);
      // One link per card; "Lihat kamar" is part of it (no nested link).
      await expect(card.locator("a")).toHaveCount(0);

      const bare = page.locator('[data-testid="room-card"][data-code="E2E-V4-E"]');
      await expect(bare.getByTestId("card-price")).toContainText("Rp123.456");
      await expect(bare.getByTestId("card-area")).toHaveText("12 m²");
      await expect(bare.getByTestId("card-facilities")).toHaveCount(0);
      // Only available rooms are cards without a filter (Q4).
      await expect(page.locator('[data-testid="room-card"][data-status="occupied"], [data-testid="room-card"][data-status="unconfirmed"]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    });
  }

  test("the status grid holds every public room as a 44 px tile with its status in the name, and is never filtered (R9.1–R9.5)", async ({ page }) => {
    await page.goto("/?ac=tidak");
    const grid = page.getByTestId("status-grid");
    await expect(grid.getByRole("heading", { level: 2 })).toHaveText("Status 3 kamar");
    const tiles = grid.getByTestId("status-tile");
    await expect(tiles).toHaveCount(3);
    for (const [code, name] of [
      ["E2E-V4-A", "Kamar E2E-V4-A, tersedia"],
      ["E2E-V4-B", "Kamar E2E-V4-B, terisi"],
      ["E2E-V4-C", "Kamar E2E-V4-C, belum terkonfirmasi"],
    ]) {
      const tile = grid.locator(`[data-testid="status-tile"][data-code="${code}"]`);
      await expect(tile).toHaveAccessibleName(name);
      await expect(tile).toHaveAttribute("href", `/kamar/${code}`);
      const box = await tile.boundingBox();
      expect([box?.width ?? 0, box?.height ?? 0].every((side) => side >= 44), code).toBe(true);
    }
    const unconfirmed = grid.locator('[data-testid="status-tile"][data-code="E2E-V4-C"]');
    expect(await unconfirmed.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
    expect(await unconfirmed.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(rgb(PUBLIC_THEME_OVERRIDES["available-bg"]));
    await expect(grid.getByText("Ketuk kode untuk membuka halaman kamar.")).toBeVisible();
    await grid.locator('[data-testid="status-tile"][data-code="E2E-V4-B"]').click();
    await expect(page).toHaveURL(/\/kamar\/E2E-V4-B$/);
  });

  test("'Lihat semua N kamar' leads to the status grid", async ({ page }) => {
    await page.goto("/");
    const link = page.getByTestId("all-rooms-link");
    await expect(link).toHaveText("Lihat semua 3 kamar");
    await expect(link).toHaveAttribute("href", "#status-kamar");
    await link.click();
    await expect(page).toHaveURL(/#status-kamar$/);
    await expect(page.getByTestId("status-grid")).toBeInViewport();
  });

  // Owner's request of 11 December 2026 (docs/testing/public-figma-v4.md,
  // "Perubahan kecil sesudah deploy"): with two or more free rooms the list
  // spans the full width, and at 1280x800 the link at its right end sat under
  // the chat launcher. It now sits under the "Kamar tersedia" title on the
  // left. The test checks that the two do not overlap on the first screen and
  // never share a column, so they cannot overlap at any scroll position
  // either (the launcher is fixed, the link scrolls only vertically).
  for (const width of [1024, 1280, 1920]) {
    test(`at ${width}x800 the chat launcher never covers 'Lihat semua N kamar'`, async ({ page }) => {
      await seedRoom("E2E-V4-D", { status: "available" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const link = page.getByTestId("all-rooms-link");
      const launcher = page.getByTestId("chat-widget-toggle");
      // Visible first: the list is streamed into place (see pillLook).
      await expect(link).toBeVisible();
      await expect(link).toHaveText("Lihat semua 4 kamar");
      await expect(launcher).toBeVisible();
      await expect(page.getByTestId("rooms-info-card")).toHaveCount(0);

      const a = await link.boundingBox();
      const b = await launcher.boundingBox();
      expect(a && b).toBeTruthy();
      const overlap =
        a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
      expect(overlap, `${width}: link and launcher overlap on the first screen`).toBe(false);
      expect(a!.x + a!.width, `${width}: link ends left of the launcher`).toBeLessThan(b!.x);
      await link.click();
      await expect(page).toHaveURL(/#status-kamar$/);
    });
  }

  test("at 1280 px with one available room the info card sits right of the list; on a phone it does not show", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const info = page.getByTestId("rooms-info-card");
    await expect(info).toBeVisible();
    await expect(info).toHaveAttribute("data-kind", "few");
    await expect(info.getByRole("heading", { level: 2 })).toHaveText("Kamar lain sedang terisi");
    // public-figma-v4 Task 18 (design.md 9.4 (a)) replaced "1 kamar terisi
    // saat ini.": the unconfirmed room is named apart, never as occupied.
    await expect(info.getByTestId("rooms-info-occupied")).toHaveText("1 kamar terisi dan 1 kamar belum terkonfirmasi saat ini.");
    await expect(info.getByRole("link", { name: "Lihat status semua kamar" })).toHaveAttribute("href", "#status-kamar");
    const list = await page.getByTestId("room-list").boundingBox();
    const box = await info.boundingBox();
    expect(list && box && box.x >= list.x + list.width).toBe(true);

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(info).toBeHidden();
  });

  test("on a phone with no available room the info card replaces the list, and the grid still shows every room", async ({ page }) => {
    await clearFirestore();
    await seedRoom("E2E-V4-B", { status: "occupied" });
    await seedRoom("E2E-V4-C", { status: "unconfirmed" });
    await page.goto("/");
    const info = page.getByTestId("rooms-info-card");
    await expect(info).toBeVisible();
    await expect(info).toHaveAttribute("data-kind", "none");
    await expect(info.getByRole("heading", { level: 2 })).toHaveText("Belum ada kamar yang kosong");
    await expect(page.getByTestId("room-card")).toHaveCount(0);
    await expect(page.getByTestId("room-list")).toHaveCount(0);
    await expect(page.getByTestId("status-tile")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  // public-figma-v4 Task 18 (R8.2, R17.1; Figma 67:366; design.md 9.4): the
  // phone state with no free room, from made-up rooms only.
  test("at 360 px with no free room: the v4 card with counts from the data, no list, no count pill, no 'Mulai dari', and a full-width bar button", async ({
    page,
  }) => {
    await clearFirestore();
    await seedRoom("E2E-V4-B", { status: "occupied" });
    await seedRoom("E2E-V4-D", { status: "occupied" });
    await seedRoom("E2E-V4-C", { status: "unconfirmed" });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const info = page.getByTestId("rooms-info-card");
    await expect(info).toBeVisible();
    await expect(info).toHaveAttribute("data-kind", "none");
    await expect(info).toHaveAttribute("id", "kamar");
    expect(await page.locator("#kamar").count()).toBe(1);
    await expect(info.getByRole("heading", { level: 2 })).toHaveText("Belum ada kamar yang kosong");
    await expect(info.getByTestId("rooms-info-occupied")).toHaveText("2 kamar terisi dan 1 kamar belum terkonfirmasi saat ini.");
    // The card look of the frame.
    const look = await info.evaluate((el) => {
      const style = getComputedStyle(el);
      const circle = el.querySelector("span[aria-hidden]") as HTMLElement;
      const title = el.querySelector("h2") as HTMLElement;
      const body = el.querySelector('[data-testid="rooms-info-occupied"]') as HTMLElement;
      return {
        background: style.backgroundColor,
        radius: style.borderTopLeftRadius,
        circle: [circle.getBoundingClientRect().width, getComputedStyle(circle).borderTopLeftRadius, getComputedStyle(circle).backgroundColor],
        title: [getComputedStyle(title).fontSize, getComputedStyle(title).lineHeight],
        body: [getComputedStyle(body).fontSize, getComputedStyle(body).lineHeight],
      };
    });
    expect(look.background).toBe(rgb("#E8EFFE"));
    expect(look.radius).toBe("20px");
    expect(look.circle[0]).toBe(44);
    expect(look.circle[2]).toBe("rgb(255, 255, 255)");
    expect(look.title).toEqual(["18px", "26px"]);
    expect(look.body).toEqual(["15px", "24px"]);
    const status = info.getByTestId("rooms-info-status-link");
    await expect(status).toHaveText("Lihat status semua kamar");
    await expect(status).toHaveAttribute("href", "#status-kamar");
    expect(Math.round((await status.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
    expect(await status.locator('svg[data-icon="chevron-right"]').count()).toBe(1);
    // No list, no count pill, no starting price on the page.
    await expect(page.getByRole("heading", { name: "Kamar tersedia" })).toHaveCount(0);
    await expect(page.getByTestId("filter-result-count")).toHaveCount(0);
    await expect(page.getByTestId("all-rooms-link")).toHaveCount(0);
    await expect(page.getByTestId("hero-chip-available")).toHaveCount(0);
    await expect(page.getByTestId("hero-starting-price")).toHaveCount(0);
    await expect(page.getByTestId("home-bar-price")).toHaveCount(0);
    await expect(page.getByText(/Mulai dari/)).toHaveCount(0);
    await status.click();
    await expect(page).toHaveURL(/#status-kamar$/);
    await expect(page.getByTestId("status-grid")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("with no free room and a WhatsApp number, 'Tanya pengelola' in the card is outlined and full width, and the bar button is full width", async ({
    page,
  }) => {
    await clearFirestore();
    await seedRoom("E2E-V4-B", { status: "occupied" });
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const info = page.getByTestId("rooms-info-card");
    const ask = info.getByRole("link", { name: "Tanya pengelola" });
    await expect(ask).toBeVisible();
    await expect(info.getByTestId("rooms-info-occupied")).toHaveText("1 kamar terisi saat ini.");
    const [askBox, cardBox] = [await ask.boundingBox(), await info.boundingBox()];
    expect((askBox?.width ?? 0) + 40).toBeGreaterThanOrEqual((cardBox?.width ?? 0) - 1);
    expect(await ask.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor])).toEqual([
      "rgb(255, 255, 255)",
      rgb("#2563EB"),
    ]);
    expect(await ask.locator('svg[data-icon="message"]').count()).toBe(1);
    const bar = page.locator("[data-sticky-bar]");
    await expect(bar).toBeVisible();
    const barButton = bar.getByRole("link", { name: "Tanya pengelola" });
    const [buttonBox, barBox] = [await barButton.boundingBox(), await bar.boundingBox()];
    expect((buttonBox?.width ?? 0) + 40).toBeGreaterThanOrEqual((barBox?.width ?? 0) - 1);
  });

  test("at 1280 px with no free room the card takes the list's place on the left", async ({ page }) => {
    await clearFirestore();
    await seedRoom("E2E-V4-B", { status: "occupied" });
    await seedRoom("E2E-V4-C", { status: "unconfirmed" });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const info = page.getByTestId("rooms-info-card");
    await expect(info).toBeVisible();
    const [box, grid] = [await info.boundingBox(), await page.getByTestId("status-grid").boundingBox()];
    expect(Math.abs((box?.x ?? 0) - (grid?.x ?? -100))).toBeLessThanOrEqual(1);
    expect(box && grid && box.y < grid.y).toBe(true);
    await expect(page.getByRole("heading", { name: "Kamar tersedia" })).toHaveCount(0);
  });
});

// public-figma-v4 Task 8: made-up FAQ entries marked "(uji)"; no fact of the
// kost is written here or in the code.
async function seedFaq(
  topic: string,
  question: string,
  fields: { status?: "verified" | "draft"; active?: boolean } = {},
): Promise<void> {
  await db()
    .collection("faqEntries")
    .doc()
    .set({
      topic,
      question,
      answer: `Jawaban ${question}`,
      status: fields.status ?? "verified",
      active: fields.active ?? true,
      sourceNote: "Uji E2E",
      updatedAt: new Date(),
    });
}

test.describe("'Kenapa di sini' and the home questions (public-figma-v4 Task 8, R10, R11)", () => {
  test("without verified entries and without the electricity profile neither part is rendered (R10.3, R11.4)", async ({ page }) => {
    await seedFaq("jaminan", "Ada jaminan? (uji draf)", { status: "draft" });
    await seedFaq("jam_malam", "Ada jam malam? (uji nonaktif)", { active: false });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible();
    await expect(page.getByTestId("kost-facts")).toHaveCount(0);
    await expect(page.getByTestId("home-faq")).toHaveCount(0);
    await expect(page.getByTestId("catalog-faq-link")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("(uji draf)");
    await expect(page.locator("body")).not.toContainText("(uji nonaktif)");
  });

  test("facts come from verified entries only, in topic order; draft entries and other topics never show (R10.1–R10.4)", async ({ page }) => {
    await seedFaq("keamanan", "Bagaimana keamanannya? (uji)");
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("jam_malam", "Ada jam malam? (uji draf)", { status: "draft" });
    await seedFaq("pembayaran", "Bisa masuk tengah bulan? (uji)");
    await seedFaq("sekamar_berdua", "Boleh sekamar berdua? (uji)");
    await page.goto("/");
    const facts = page.getByTestId("kost-fact");
    await expect(facts).toHaveCount(2);
    expect(await facts.evaluateAll((items) => items.map((item) => item.getAttribute("data-topic")))).toEqual(["jaminan", "keamanan"]);
    await expect(facts.first()).toContainText("Ada uang jaminan? (uji)");
    await expect(facts.first()).toContainText("Jawaban Ada uang jaminan? (uji)");
    await expect(page.getByTestId("kost-facts")).not.toContainText("(uji draf)");
    // Payment and sharing a room are not facts of the home page.
    await expect(page.getByTestId("kost-facts")).not.toContainText("tengah bulan");
    await expect(page.getByTestId("kost-facts")).not.toContainText("sekamar berdua");
  });

  // 15 December 2026: with "Info kosong" (1 available room) the two desktop
  // columns flow independently 24 px apart so neither column creates a row
  // gap in the other, while the 360 px stacked order and 20 px spacing stay
  // unchanged.
  test("at 1280 px 'Kenapa di sini' flows directly below 'Info kosong' and 'Status N kamar' below the list without row gaps, while 360 px keeps the stacked order", async ({
    page,
  }) => {
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("jam_malam", "Ada jam malam? (uji)");
    await seedFaq("listrik", "Listrik bagaimana? (uji)");
    await seedFaq("keamanan", "Bagaimana keamanannya? (uji)");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible();
    await expect(page.getByTestId("kost-facts")).toBeVisible();
    await expect(page.getByTestId("rooms-info-card")).toBeVisible();
    await expect(page.getByTestId("most-asked")).toBeVisible();

    const [list, info, grid, facts, mostAsked] = await Promise.all([
      page.locator("#kamar").boundingBox(),
      page.getByTestId("rooms-info-card").boundingBox(),
      page.getByTestId("status-grid").boundingBox(),
      page.getByTestId("kost-facts").boundingBox(),
      page.getByTestId("catalog-most-asked").boundingBox(),
    ]);
    expect(list && info && grid && facts && mostAsked).toBeTruthy();
    if (!list || !info || !grid || !facts || !mostAsked) return;

    // Right column: "Info kosong" then "Kenapa di sini" with the 24 px gap.
    expect(info.x).toBeGreaterThanOrEqual(list.x + list.width);
    expect(facts.x).toBeGreaterThanOrEqual(grid.x + grid.width);
    expect(Math.abs(facts.x - info.x)).toBeLessThanOrEqual(1);
    const rightGap = facts.y - (info.y + info.height);
    expect(rightGap).toBeGreaterThanOrEqual(20);
    expect(rightGap).toBeLessThanOrEqual(25);

    // Left column: room list then "Status N kamar" with the 24 px gap.
    expect(Math.abs(grid.x - list.x)).toBeLessThanOrEqual(1);
    const leftGap = grid.y - (list.y + list.height);
    expect(leftGap).toBeGreaterThanOrEqual(20);
    expect(leftGap).toBeLessThanOrEqual(25);

    // Full-width sections below start 64 px after both columns finish.
    const columnsBottom = Math.max(grid.y + grid.height, facts.y + facts.height);
    expect(Math.round(mostAsked.y - columnsBottom)).toBe(64);

    // Phone 360 px: stacked order and 20 px gaps stay unchanged; "Info kosong" (few) hidden.
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByTestId("rooms-info-card")).toBeHidden();
    const [mList, mGrid, mFacts, mMost] = await Promise.all([
      page.locator("#kamar").boundingBox(),
      page.getByTestId("status-grid").boundingBox(),
      page.getByTestId("kost-facts").boundingBox(),
      page.getByTestId("catalog-most-asked").boundingBox(),
    ]);
    expect(mList && mGrid && mFacts && mMost).toBeTruthy();
    if (!mList || !mGrid || !mFacts || !mMost) return;
    expect(Math.round(mGrid.y - (mList.y + mList.height))).toBe(20);
    expect(Math.round(mFacts.y - (mGrid.y + mGrid.height))).toBe(20);
    expect(Math.round(mMost.y - (mFacts.y + mFacts.height))).toBe(20);
  });

  test("at 1280 px without 'Info kosong' (two available rooms) the list spans all 12 columns above the status grid and 'Kenapa di sini'", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-D", { status: "available" });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible();
    await expect(page.getByTestId("kost-facts")).toBeVisible();
    await expect(page.getByTestId("rooms-info-card")).toHaveCount(0);

    const [hero, list, grid, facts] = await Promise.all([
      page.getByTestId("hero-banner").boundingBox(),
      page.locator("#kamar").boundingBox(),
      page.getByTestId("status-grid").boundingBox(),
      page.getByTestId("kost-facts").boundingBox(),
    ]);
    expect(hero && list && grid && facts).toBeTruthy();
    if (!hero || !list || !grid || !facts) return;
    expect(Math.abs(list.width - hero.width)).toBeLessThanOrEqual(2);
    expect(facts.x).toBeGreaterThanOrEqual(grid.x + grid.width);
    expect(Math.abs(facts.y - grid.y)).toBeLessThanOrEqual(2);
  });

  for (const size of [
    { width: 360, height: 800, shown: 3 },
    { width: 1280, height: 800, shown: 5 },
  ]) {
    test(`at ${size.width} px the home questions show ${size.shown} entries as rows of at least 44 px, and link to all`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const name of ["satu", "dua", "tiga", "empat", "lima", "enam"]) await seedFaq("lainnya", `Pertanyaan ${name} (uji)`);
      await page.goto("/");
      const faq = page.getByTestId("home-faq");
      await expect(faq.getByRole("heading", { level: 2 })).toHaveText("Biaya & aturan");
      const rows = faq.locator("summary:visible");
      await expect(rows).toHaveCount(size.shown);
      for (const row of await rows.all()) expect((await row.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      await expect(faq.getByTestId("catalog-faq-link")).toHaveAttribute("href", "/biaya-dan-aturan");
      // Same order as /biaya-dan-aturan (by question within a topic).
      await expect(rows.first()).toHaveText("Pertanyaan dua (uji)");
      await rows.first().click();
      await expect(faq.getByText("Jawaban Pertanyaan dua (uji)")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
    });
  }

  test("the questions open without JavaScript (R11.3)", async ({ browser }) => {
    await seedFaq("jam_malam", "Ada jam malam? (uji)");
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
    try {
      const page = await context.newPage();
      await page.goto("/");
      const faq = page.getByTestId("home-faq");
      await expect(faq.getByText("Jawaban Ada jam malam? (uji)")).toBeHidden();
      await faq.locator("summary").first().click();
      await expect(faq.getByText("Jawaban Ada jam malam? (uji)")).toBeVisible();
    } finally {
      await context.close();
    }
  });
});

test.describe("survey invite, location, most asked, and footer (public-figma-v4 Task 9, R12, R13)", () => {
  test("the survey invite shows only with a verified survei entry, from its text, with the general WhatsApp link (R12.1–R12.3)", async ({
    page,
  }) => {
    await seedFaq("survei", "Survei draf? (uji draf)", { status: "draft" });
    await page.goto("/");
    await expect(page.getByTestId("site-location")).toBeVisible();
    await expect(page.getByTestId("survey-invite")).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText("(uji draf)");

    await seedFaq("survei", "Kapan bisa lihat kamar? (uji)");
    await page.goto("/");
    const invite = page.getByTestId("survey-invite");
    await expect(invite.getByRole("heading", { level: 2 })).toHaveText("Kapan bisa lihat kamar? (uji)");
    await expect(invite.getByTestId("survey-invite-text")).toHaveText("Jawaban Kapan bisa lihat kamar? (uji)");
    const link = invite.getByRole("link", { name: "Tanya pengelola" });
    await expect(link).toHaveCount(1);
    // The general message of the bottom bar (before Task 10 "Ada
    // pertanyaan?"), not a new template.
    const general = await page.getByTestId("home-bar-ask-link").getAttribute("href");
    expect(general).toMatch(/^https:\/\/wa\.me\//);
    await expect(link).toHaveAttribute("href", general ?? "");
    await expect(link).toHaveAttribute("target", "_blank");
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    // Below 1024 px: white with strong blue text on the blue card.
    expect(await invite.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    expect(await link.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
      "rgb(255, 255, 255)",
      rgb("#1D4ED8"),
    ]);
    // After the location and the questions, before the share card.
    const [location, survey, share] = await Promise.all(
      ["site-location", "survey-invite", "share-catalog"].map((id) => page.getByTestId(id).boundingBox()),
    );
    expect(survey?.y ?? 0).toBeGreaterThanOrEqual((location?.y ?? 0) + (location?.height ?? 0));
    expect(share?.y ?? 0).toBeGreaterThanOrEqual((survey?.y ?? 0) + (survey?.height ?? 0));

    // From 1024 px the yellow fill; transition-colors moves the colours, so
    // read them once settled.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect
      .poll(() => link.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]))
      .toEqual([rgb(PUBLIC_THEME_OVERRIDES.accent), rgb(PUBLIC_THEME_OVERRIDES.ink)]);
  });

  test("without a WhatsApp number the survey invite holds only text and the footer shows the note (R12.4, R13.5)", async ({
    page,
  }) => {
    await seedFaq("survei", "Kapan bisa lihat kamar? (uji)");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/`);
    const invite = page.getByTestId("survey-invite");
    await expect(invite).toContainText("Kapan bisa lihat kamar? (uji)");
    await expect(invite.getByRole("link")).toHaveCount(0);
    const help = page.getByTestId("footer-help");
    await expect(help.getByTestId("whatsapp-missing")).toHaveText("Kontak WhatsApp pengelola belum tersedia.");
    await expect(help.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
  });

  test("at 1280 px 'Lokasi' sits left of the questions; the address stays and the map keeps 240 px (R13.1, R13.2)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await page.goto("/");
    const location = page.getByTestId("site-location");
    await expect(location.getByTestId("site-address")).toBeVisible();
    await expect(page.getByTestId("home-faq")).toBeVisible();
    const [loc, faq] = await Promise.all([location.boundingBox(), page.getByTestId("home-faq").boundingBox()]);
    expect(loc && faq).toBeTruthy();
    if (!loc || !faq) return;
    expect(Math.abs(loc.y - faq.y)).toBeLessThanOrEqual(2);
    expect(faq.x).toBeGreaterThanOrEqual(loc.x + loc.width);
    expect((await location.getByTestId("map-placeholder").boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(240);
    const maps = location.getByRole("link", { name: "Buka di Google Maps" });
    expect((await maps.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("at 360 px 'Buka di Google Maps' is an outlined button the width of the card (R13.1)", async ({ page }) => {
    await page.goto("/");
    const location = page.getByTestId("site-location");
    const maps = location.getByRole("link", { name: "Buka di Google Maps" });
    await expect(maps).toBeVisible();
    const [card, button] = await Promise.all([location.boundingBox(), maps.boundingBox()]);
    // The card has 20 px of padding on each side.
    expect(Math.abs((button?.width ?? 0) - ((card?.width ?? 0) - 40))).toBeLessThanOrEqual(2);
    expect(button?.height ?? 0).toBeGreaterThanOrEqual(44);
  });

  test("at 1280 px the footer has Jelajahi and Bantuan links that reach their targets; at 360 px it has none (R13.5)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible();
    const explore = page.getByTestId("footer-explore");
    const help = page.getByTestId("footer-help");
    await expect(explore.getByRole("heading")).toHaveText("Jelajahi");
    await expect(help.getByRole("heading")).toHaveText("Bantuan");
    await expect(explore.getByRole("link")).toHaveText(["Semua kamar", "Status kamar", "Lokasi"]);
    for (const link of await explore.getByRole("link").all()) {
      const href = (await link.getAttribute("href")) ?? "";
      await expect(page.locator(href), href).toHaveCount(1);
      expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    await expect(help.getByRole("link", { name: "Biaya & aturan" })).toHaveAttribute("href", "/biaya-dan-aturan");
    const general = await page.getByRole("banner").getByTestId("header-whatsapp-link").getAttribute("href");
    await expect(help.getByRole("link", { name: "Tanya pengelola" })).toHaveAttribute("href", general ?? "");
    // ML_BASE_URL is set on this server and JavaScript runs.
    await expect(help.getByRole("button", { name: "Tanya chatbot" })).toBeVisible();
    await help.getByRole("button", { name: "Tanya chatbot" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(explore).toBeHidden();
    await expect(help).toBeHidden();
    await expect(page.getByTestId("catalog-footer")).toContainText(
      "Harga dan ketersediaan bisa berubah. Pastikan ke pengelola sebelum datang.",
    );
  });
});

// public-figma-v4 Task 10 (R6.3, R6.5, R15.13, R16.2; FV12, owner 11
// December 2026). Synthetic prices only.
test.describe("phone bottom bar and no ask block (public-figma-v4 Task 10)", () => {
  test("at 360 px 'Mulai dari', the price, and '/bln' fit in the bar, with the blue general 'Tanya pengelola' (R6.3)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 1234567 });
    await page.goto("/");
    const bar = page.getByTestId("home-bottom-bar");
    await expect(bar).toBeVisible();
    const price = bar.getByTestId("home-bar-price");
    await expect(price).toHaveText("Mulai dariRp1.234.567/bln");
    const [barBox, priceBox] = await Promise.all([bar.boundingBox(), price.boundingBox()]);
    expect(barBox && priceBox).toBeTruthy();
    if (!barBox || !priceBox) return;
    // Fixed at the foot of the window (the default 360 x 780), across its width.
    expect(Math.round(barBox.y + barBox.height)).toBe(page.viewportSize()?.height);
    expect(Math.round(barBox.width)).toBe(360);
    // Nothing cut: the price block sits inside the bar and does not overflow.
    expect(priceBox.x).toBeGreaterThanOrEqual(barBox.x);
    expect(priceBox.x + priceBox.width).toBeLessThanOrEqual(barBox.x + barBox.width);
    expect(await price.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    const link = bar.getByRole("link", { name: "Tanya pengelola" });
    await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\//);
    await expect(link).toHaveAttribute("target", "_blank");
    const linkBox = await link.boundingBox();
    expect(linkBox?.height ?? 0).toBeGreaterThanOrEqual(48);
    expect((linkBox?.x ?? 0) + (linkBox?.width ?? 0)).toBeLessThanOrEqual(barBox.x + barBox.width);
    expect(await link.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
      rgb("#2563EB"),
      "rgb(255, 255, 255)",
    ]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("without a valid price the bar keeps 'Tanya pengelola' and shows no price (R6.5)", async ({ page }) => {
    // The one available room is simulated, so no starting price is computed.
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 234567, dataSource: "simulated" });
    await page.goto("/");
    const bar = page.getByTestId("home-bottom-bar");
    await expect(bar.getByRole("link", { name: "Tanya pengelola" })).toBeVisible();
    await expect(bar.getByTestId("home-bar-price")).toHaveCount(0);
  });

  test("without a WhatsApp number the bar shows the note, with the price (owner, 11 December 2026)", async ({ page }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 234567 });
    await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/`);
    const bar = page.getByTestId("home-bottom-bar");
    await expect(bar.getByTestId("whatsapp-missing")).toHaveText("Kontak WhatsApp pengelola belum tersedia.");
    await expect(bar.getByTestId("home-bar-price")).toHaveText("Mulai dariRp234.567/bln");
    await expect(bar.getByRole("link")).toHaveCount(0);
  });

  test("without a WhatsApp number the note shows once at every width: the bar below 768 px, the footer from 768 px (owner, 11 December 2026)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 234567 });
    const note = "Kontak WhatsApp pengelola belum tersedia.";
    for (const [width, place] of [
      [360, "bar"],
      [768, "tablet"],
      [1000, "tablet"],
      [1280, "help"],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${serverUrl(BARE_SITE_SERVER.port)}/`);
      const footer = page.getByTestId("catalog-footer");
      const shown = page.locator('[data-testid="whatsapp-missing"]:visible');
      await expect(shown, `${width}`).toHaveCount(1);
      await expect(shown, `${width}`).toHaveText(note);
      const holder = {
        bar: page.getByTestId("home-bottom-bar"),
        tablet: footer.getByTestId("footer-help-tablet"),
        help: footer.getByTestId("footer-help"),
      }[place];
      await expect(holder.getByTestId("whatsapp-missing"), `${width}`).toBeVisible();
      if (place !== "bar") await expect(page.getByTestId("home-bottom-bar"), `${width}`).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width);
    }
  });

  test("the chat launcher sits above the bar at 360 px and 16 px from the bottom at 768 px, where the bar is hidden (R15.13)", async ({
    page,
  }) => {
    await page.goto("/");
    const launcher = page.getByTestId("chat-widget-toggle");
    const bar = page.getByTestId("home-bottom-bar");
    await expect(launcher).toBeVisible();
    await expect
      .poll(async () => {
        const [l, b] = await Promise.all([launcher.boundingBox(), bar.boundingBox()]);
        return l && b ? Math.round(b.y - (l.y + l.height)) : null;
      })
      .toBe(12);
    // The bar's button is not covered by the launcher.
    const link = bar.getByRole("link", { name: "Tanya pengelola" });
    await link.scrollIntoViewIfNeeded();
    const centre = await link.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return hit !== null && (hit === el || el.contains(hit));
    });
    expect(centre).toBe(true);

    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(bar).toBeHidden();
    await expect
      .poll(async () => {
        const l = await launcher.boundingBox();
        return l ? Math.round(1024 - (l.y + l.height)) : null;
      })
      .toBe(16);
  });

  for (const size of [
    { width: 360, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    test(`at ${size.width} px / has no ask block, no link to #tanya-pengelola, and every in-page link has a target (FV12)`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await page.goto("/");
      await expect(page.getByTestId("status-grid")).toBeVisible();
      await expect(page.locator("#tanya-pengelola")).toHaveCount(0);
      await expect(page.getByTestId("catalog-ask")).toHaveCount(0);
      await expect(page.getByText("Ada pertanyaan?")).toHaveCount(0);
      await expect(page.locator('a[href="#tanya-pengelola"], a[href="/#tanya-pengelola"]')).toHaveCount(0);
      const missing = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))
          .map((a) => a.getAttribute("href") ?? "")
          .filter((href) => href.length > 1 && document.getElementById(decodeURIComponent(href.slice(1))) === null),
      );
      expect(missing).toEqual([]);
      // The bar shows below 768 px only.
      if (size.width < 768) await expect(page.getByTestId("home-bottom-bar")).toBeVisible();
      else await expect(page.getByTestId("home-bottom-bar")).toBeHidden();
    });
  }
});

// public-figma-v4 Task 11 (R14, R10; design.md 6.5 [asumsi Task 11]): the
// room page on a phone, with "Yang perlu diketahui" from verified entries.
test.describe("room page with gallery first, spec tiles, and what to know (public-figma-v4 Task 11, R14)", () => {
  const knowTopics = (page: Page) =>
    page.getByTestId("room-know-item").evaluateAll((items) => items.map((item) => item.getAttribute("data-topic")));

  test("'Yang perlu diketahui' lists only verified, active entries of the room topics, with the link to all costs and rules (R10.1–R10.4, R14.2)", async ({
    page,
  }) => {
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("pembayaran", "Bisa masuk tengah bulan? (uji draf)", { status: "draft" });
    await seedFaq("sekamar_berdua", "Boleh sekamar berdua? (uji nonaktif)", { active: false });
    await seedFaq("keamanan", "Bagaimana keamanannya? (uji)");
    await page.goto("/kamar/E2E-V4-A");
    const know = page.getByTestId("room-know");
    await expect(know).toBeVisible();
    await expect(know.getByRole("heading", { level: 2, name: "Yang perlu diketahui" })).toBeVisible();
    expect(await knowTopics(page)).toEqual(["jaminan"]);
    await expect(know).toContainText("Ada uang jaminan? (uji)");
    await expect(page.locator("body")).not.toContainText("(uji draf)");
    await expect(page.locator("body")).not.toContainText("(uji nonaktif)");
    // "keamanan" belongs to the home page, not to a room.
    await expect(know).not.toContainText("Bagaimana keamanannya? (uji)");
    const link = page.getByTestId("room-faq-link");
    await expect(link).toHaveText("Lihat semua biaya & aturan");
    await expect(link).toHaveAttribute("href", "/biaya-dan-aturan");

    // Payment and sharing show once they are verified and active (R10.4).
    await seedFaq("pembayaran", "Bisa masuk tengah bulan? (uji)");
    await seedFaq("sekamar_berdua", "Boleh sekamar berdua? (uji)");
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-know")).toBeVisible();
    expect(await knowTopics(page)).toEqual(["jaminan", "pembayaran", "sekamar_berdua"]);
    // It sits after the facilities and before the location.
    const knowTop = (await page.getByTestId("room-know").boundingBox())?.y ?? -1;
    const facilitiesBox = await page.locator('article section[aria-labelledby="facilities-title"]').boundingBox();
    expect(knowTop).toBeGreaterThanOrEqual((facilitiesBox?.y ?? 0) + (facilitiesBox?.height ?? 0) - 1);
    expect(knowTop).toBeLessThan((await page.getByTestId("site-location").boundingBox())?.y ?? 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("without verified entries and without the electricity profile there is no 'Yang perlu diketahui' and no link (R10.3)", async ({
    page,
  }) => {
    await seedFaq("jaminan", "Ada uang jaminan? (uji draf)", { status: "draft" });
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("site-location")).toBeVisible();
    await expect(page.getByTestId("room-know")).toHaveCount(0);
    await expect(page.getByTestId("room-faq-link")).toHaveCount(0);
  });

  test("a room without size, bathroom, and facilities: three tiles, 'Belum dicatat', and 'Fasilitas belum dicatat.' (R14.3)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", facilities: [], otherFacilities: [] });
    await page.goto("/kamar/E2E-V4-A");
    const facts = page.getByTestId("room-facts");
    await expect(facts.locator("dt")).toHaveText(["Letak", "Pendingin", "Kamar mandi"]);
    await expect(facts.locator("dd").nth(2)).toHaveText("Belum dicatat");
    await expect(page.getByTestId("room-size")).toHaveCount(0);
    await expect(page.getByText("Fasilitas belum dicatat.")).toBeVisible();
    await expect(page.getByTestId("facility")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  // Task 14 replaced the end of this test ("the launcher shows at 1280 px"):
  // since the owner's decision of 11 December 2026 there is no launcher on a
  // room page at any width (R14.6); see the desktop describe below.
  test("no launcher below 1024 px: the bar chatbot button opens the panel and Escape returns focus to it; no launcher at 1280 px either (R14.6)", async ({
    page,
  }) => {
    for (const size of [
      { width: 360, height: 800 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/kamar/E2E-V4-A");
      await expect(page.getByTestId("chat-widget")).toBeAttached();
      await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
      const button = page.getByTestId("room-chatbot-button-compact");
      await button.click();
      const panel = page.getByTestId("chat-widget-panel");
      await expect(panel).toBeVisible();
      // The panel ends above the bar, inside the screen.
      const panelBox = await panel.boundingBox();
      expect((panelBox?.x ?? -1) >= 0 && (panelBox?.x ?? 0) + (panelBox?.width ?? 0) <= size.width + 1, `${size.width}`).toBe(true);
      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(button, `${size.width}`).toBeFocused();
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("chat-widget")).toBeAttached();
    await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
    await expect(page.getByTestId("room-chatbot-button-compact")).toBeHidden();
  });

  test("exactly one wa.me link at 360 and 1280 px, with the room message ending in the room link (R14.4, R11.1)", async ({
    page,
  }) => {
    for (const size of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/kamar/E2E-V4-A");
      // The room link is the only wa.me link in <main>, and the only one on
      // the page that carries the room code (the footer keeps its general
      // "Tanya pengelola" link from 1024 px, without a room).
      const links = page.locator('main a[href*="wa.me"]');
      await expect(links, `${size.width}`).toHaveCount(1);
      await expect(page.locator('a[href*="wa.me"][href*="E2E-V4-A"]'), `${size.width}`).toHaveCount(1);
      const href = (await links.first().getAttribute("href")) ?? "";
      const text = new URL(href).searchParams.get("text") ?? "";
      expect(text, `${size.width}`).toContain("E2E-V4-A");
      expect(text.trim().split("\n").at(-1), `${size.width}`).toMatch(/\/kamar\/E2E-V4-A$/);
      await expect(links.first()).toBeVisible();
    }
  });

  test("the head and the JSON-LD are the same with and without 'Yang perlu diketahui' (R14.2; metadata unchanged)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456 });
    const read = async () => {
      await page.goto("/kamar/E2E-V4-A");
      await expect(page.getByTestId("site-location")).toBeVisible();
      return page.evaluate(() => ({
        title: document.title,
        meta: Array.from(document.head.querySelectorAll("meta[name], meta[property], link[rel=canonical]")).map((el) =>
          [el.getAttribute("name") ?? el.getAttribute("property") ?? el.getAttribute("rel"), el.getAttribute("content") ?? el.getAttribute("href")].join("="),
        ),
        jsonLd: document.querySelector('[data-testid="room-json-ld"]')?.textContent ?? null,
      }));
    };
    const before = await read();
    expect(before.jsonLd).not.toBeNull();
    await expect(page.getByTestId("room-know")).toHaveCount(0);
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("pembayaran", "Bisa masuk tengah bulan? (uji)");
    const after = await read();
    await expect(page.getByTestId("room-know")).toBeVisible();
    expect(after).toEqual(before);
    expect(after.jsonLd).not.toContain("(uji)");
    expect(after.meta.join("\n")).not.toContain("(uji)");
  });
});

// public-figma-v4 Task 14 (R14 on Desktop, R15.13; Figma 65:74, design.md
// 9.1): the desktop room page. Rows: back link; gallery | room card; spec
// card; facilities | what to know; location | share; then the footer. One
// filled button (the room WhatsApp button) and no floating launcher.
test.describe("room page on desktop (public-figma-v4 Task 14, Figma 65:74)", () => {
  const box = async (page: Page, testId: string) => {
    const found = await page.getByTestId(testId).first().boundingBox();
    if (!found) throw new Error(`${testId} has no box`);
    return found;
  };

  test("at 1280 px the rows follow the frame, with the back link, the share button on the photo, and the footer", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456, roomLengthM: 3, roomWidthM: 4 });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-know")).toBeVisible();

    // Row 1: "Kembali ke katalog" in place of the breadcrumb.
    const back = page.getByTestId("room-back-link");
    await expect(back).toBeVisible();
    await expect(back).toHaveText("Kembali ke katalog");
    await expect(back).toHaveAttribute("href", "/");
    await expect(page.getByTestId("room-breadcrumb")).toHaveCount(0);
    expect(Math.round((await back.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);

    // Row 2: the gallery left, the room card right, tops aligned.
    // The seeded room has no photo, so the area holds the placeholder.
    const gallery = await box(page, "room-gallery-area");
    const card = await box(page, "room-summary-panel");
    expect(card.x).toBeGreaterThanOrEqual(gallery.x + gallery.width);
    expect(Math.abs(card.y - gallery.y)).toBeLessThanOrEqual(2);
    // Only "Bagikan" on the photo, leading to the share card.
    await expect(page.getByTestId("room-back-button")).toBeHidden();
    const share = page.getByTestId("room-share-button");
    await expect(share).toBeVisible();
    await expect(share).toHaveAttribute("href", "#bagikan");
    const shareBox = (await share.boundingBox())!;
    expect(Math.round(shareBox.width)).toBe(44);
    expect(shareBox.x + shareBox.width).toBeLessThanOrEqual(gallery.x + gallery.width);
    // The card: price after a rule, then the WhatsApp and chatbot buttons.
    await expect(page.getByTestId("room-card-rule")).toBeVisible();
    await expect(page.getByTestId("room-price")).toHaveText("Rp123.456 per bulan");

    // Row 3: four spec tiles side by side across the grid.
    const facts = await box(page, "room-facts");
    expect(facts.y).toBeGreaterThanOrEqual(gallery.y + gallery.height);
    expect(Math.abs(facts.width - (card.x + card.width - gallery.x))).toBeLessThanOrEqual(2);
    const tileTops = await page
      .getByTestId("room-facts")
      .locator(":scope > div")
      .evaluateAll((tiles) => tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)));
    expect(tileTops).toHaveLength(4);
    expect(new Set(tileTops).size).toBe(1);

    // Row 4: facilities | what to know.
    const facilities = (await page.locator('article section[aria-labelledby="facilities-title"]').boundingBox())!;
    const know = await box(page, "room-know");
    expect(know.x).toBeGreaterThanOrEqual(facilities.x + facilities.width);
    expect(know.y).toBeLessThan(facilities.y + facilities.height);

    // Row 5: location | share card, tops aligned.
    const location = await box(page, "site-location");
    const shareCard = await box(page, "share-room");
    expect(shareCard.x).toBeGreaterThanOrEqual(location.x + location.width);
    expect(Math.abs(shareCard.y - location.y)).toBeLessThanOrEqual(1);
    expect(location.y).toBeGreaterThanOrEqual(facilities.y + facilities.height);

    // The navy footer, with "Jelajahi" leading to the parts of /.
    const footer = page.getByTestId("catalog-footer");
    await expect(footer).toBeVisible();
    await expect(footer.getByRole("link", { name: "Semua kamar" })).toHaveAttribute("href", "/#kamar");
    await expect(footer.getByRole("link", { name: "Status kamar" })).toHaveAttribute("href", "/#status-kamar");
  });

  test("at 1280 px the room card is not sticky, scrolls with the gallery, and never covers other cards; 360 px is unchanged (15 Dec 2026)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456, roomLengthM: 3, roomWidthM: 4 });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("pembayaran", "Bisa masuk tengah bulan? (uji)");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-know")).toBeVisible();
    await expect(page.getByTestId("site-location")).toBeVisible();

    const rail = page.getByTestId("room-card-rail");
    expect(await rail.evaluate((el) => getComputedStyle(el).position)).toBe("static");

    const initialTop = await page.getByTestId("room-summary-panel").evaluate((el) => el.getBoundingClientRect().top);

    const checkNoOverlap = async () =>
      page.evaluate(() => {
        const rect = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
        };
        const overlaps = (
          a: { x: number; y: number; right: number; bottom: number } | null,
          b: { x: number; y: number; right: number; bottom: number } | null,
        ) => Boolean(a && b && a.x < b.right - 1 && a.right > b.x + 1 && a.y < b.bottom - 1 && a.bottom > b.y + 1);
        const card = rect('[data-testid="room-summary-panel"]');
        const targets = [
          ["room-facts", rect('[data-testid="room-facts"]')],
          ["facilities", rect('article section[aria-labelledby="facilities-title"]')],
          ["room-know", rect('[data-testid="room-know"]')],
          ["site-location", rect('[data-testid="site-location"]')],
          ["share-room", rect('[data-testid="share-room"]')],
        ] as const;
        return {
          scrollY: window.scrollY,
          cardTop: card?.y ?? 0,
          overlapped: targets.filter(([, b]) => overlaps(card, b)).map(([name]) => name),
        };
      });

    // Scroll in steps down to Lokasi and ensure the card moves up by scrollY and never overlaps any lower card.
    const maxScroll = await page.evaluate(() => {
      const loc = document.querySelector('[data-testid="site-location"]');
      if (!loc) return 900;
      return Math.max(400, Math.round(loc.getBoundingClientRect().top + window.scrollY - 80));
    });
    for (const targetY of [0, Math.round(maxScroll / 2), maxScroll]) {
      await page.evaluate((y) => window.scrollTo(0, y), targetY);
      const state = await checkNoOverlap();
      expect(state.overlapped, `scrollY=${state.scrollY}`).toEqual([]);
      expect(Math.abs(state.cardTop - (initialTop - state.scrollY)), `scrollY=${state.scrollY}`).toBeLessThanOrEqual(2);
    }

    // At 360 px: display: contents, gallery above overlapping sheet, sticky bottom WhatsApp bar, no horizontal scroll.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await rail.evaluate((el) => getComputedStyle(el).display)).toBe("contents");
    expect(await page.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
    const gallery = await box(page, "room-gallery-area");
    const sheet = await box(page, "room-sheet");
    expect(gallery.y).toBeLessThan(sheet.y);
    expect(sheet.y).toBeLessThan(gallery.y + gallery.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("one filled button, no floating launcher, and no sideways scroll at 1024, 1280, and 1920 px (R14.6, R16.5)", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456 });
    for (const size of [
      { width: 1024, height: 800 },
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
    ]) {
      await page.setViewportSize(size);
      await page.goto("/kamar/E2E-V4-A");
      await expect(page.getByTestId("room-chatbot-button")).toBeVisible();
      await expect(page.getByTestId("chat-widget")).toBeAttached();
      await expect(page.getByTestId("chat-widget-toggle"), `${size.width}`).toHaveCount(0);
      const filled = await page.locator("a, button").evaluateAll((elements, blue) =>
        elements
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && getComputedStyle(el).backgroundColor === blue;
          })
          .map((el) => el.getAttribute("data-testid")),
      rgb("#2563EB"));
      expect(filled, `${size.width}`).toEqual(["whatsapp-button"]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${size.width}`).toBeLessThanOrEqual(size.width);
    }
  });

  test("at 1280 px the header and the room card open the chat, and Escape returns focus to the button that opened it (R14.6)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/kamar/E2E-V4-A");
    const panel = page.getByTestId("chat-widget-panel");
    for (const testId of ["header-chatbot-button", "room-chatbot-button"]) {
      const opener = page.getByTestId(testId);
      await expect(opener).toBeVisible();
      await opener.click();
      await expect(panel, testId).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel, testId).toHaveCount(0);
      await expect(opener, testId).toBeFocused();
    }
  });
});

// public-figma-v4 Task 16 (R16.5, R17.1; Figma 72:73, 72:533, 72:929,
// 73:620, 72:1489, 72:1331, 74:730; design.md 9.5): the widths 768, 1024, and
// 1920. Made-up entries "(uji)" and synthetic prices only.
test.describe("widths 768, 1024, and 1920 (public-figma-v4 Task 16)", () => {
  const box = async (page: Page, selector: string) => {
    const found = await page.locator(selector).first().boundingBox();
    if (!found) throw new Error(`${selector} has no box`);
    return found;
  };
  const noSidewaysScroll = async (page: Page, width: number, label: string) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth), label).toBeLessThanOrEqual(width);
  // Visible links and buttons with a blue or yellow fill inside the window.
  const filledInView = (page: Page) =>
    page.locator("a, button").evaluateAll(
      (elements, fills) =>
        elements
          .filter((el) => {
            const rect = el.getBoundingClientRect();
            const inView = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
            return inView && getComputedStyle(el).visibility !== "hidden" && fills.includes(getComputedStyle(el).backgroundColor);
          })
          .map((el) => el.getAttribute("data-testid") ?? el.textContent?.trim() ?? ""),
      [rgb("#2563EB"), rgb(PUBLIC_THEME_OVERRIDES.accent)],
    );

  const seedHome = async () => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 234567, roomLengthM: 3, roomWidthM: 4 });
    await db().doc("siteSettings/kostProfile").set({
      gender: "campur",
      electricityIncluded: "termasuk",
      sharedFacilities: [],
      nearestCampus: null,
      distNearestCampusKm: null,
      officialDataFrom: "2026-12-01",
      updatedAt: new Date(),
    });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await seedFaq("jam_malam", "Ada jam malam? (uji)");
    await seedFaq("keamanan", "Bagaimana keamanannya? (uji)");
    for (const name of ["satu", "dua", "tiga"]) await seedFaq("lainnya", `Pertanyaan ${name} (uji)`);
  };

  for (const size of [
    { width: 1024, height: 768, content: 960, photo: 260, tile: 51, illustration: false },
    { width: 1280, height: 800, content: 1120, photo: 340, tile: 54, illustration: true },
    { width: 1920, height: 1080, content: 1120, photo: 340, tile: 54, illustration: true },
  ]) {
    test(`home at ${size.width} px: ${size.content} px of content in the middle, 12 columns 24 px apart, rows 64 px apart`, async ({
      page,
    }) => {
      await seedHome();
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/");
      await expect(page.getByTestId("status-grid")).toBeVisible();
      await expect(page.getByTestId("rooms-info-card")).toBeVisible();
      await expect(page.getByTestId("home-faq")).toBeVisible();
      await expect(page.getByTestId("most-asked")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      // Content width: the banner, and the header and footer rows, share x.
      const left = (size.width - size.content) / 2;
      const hero = await box(page, '[data-testid="hero-banner"]');
      expect([Math.round(hero.x), Math.round(hero.width)]).toEqual([left, size.content]);
      for (const selector of ["header > div", '[data-testid="catalog-footer"] > div']) {
        const row = await box(page, selector);
        expect(Math.round(row.x + 32), selector).toBe(left);
        expect(Math.round(row.width - 64), selector).toBe(size.content);
      }

      // Banner: the illustration only from 1280 px; electricity above price.
      const illustration = page.getByTestId("hero-facts").locator(':scope > span[aria-hidden="true"]');
      if (size.illustration) await expect(illustration).toBeVisible();
      else await expect(illustration).toBeHidden();
      const electricity = await box(page, '[data-testid="hero-fact-electricity"]');
      const price = await box(page, '[data-testid="hero-starting-price"]');
      expect(electricity.y + electricity.height).toBeLessThanOrEqual(price.y);

      // Card photo 260 px at 1024, 340 px from 1280; always 260 px high.
      const photo = await box(page, '[data-testid="room-card"] > div.relative');
      expect([Math.round(photo.width), Math.round(photo.height)]).toEqual([size.photo, 260]);

      // Status tiles: fixed width, 44 px high.
      const tile = await box(page, '[data-testid="status-tile"]');
      expect([Math.round(tile.width), Math.round(tile.height)]).toEqual([size.tile, 44]);

      // 12 columns, 24 px apart.
      const column = (size.content - 11 * 24) / 12;
      const span = (n: number) => n * column + (n - 1) * 24;
      const info = await box(page, '[data-testid="rooms-info-card"]');
      const list = await box(page, "#kamar");
      expect(Math.abs(info.width - span(4))).toBeLessThanOrEqual(1);
      expect(Math.abs(list.width - span(8))).toBeLessThanOrEqual(1);
      expect(Math.round(info.x - (list.x + list.width))).toBe(24);
      const location = await box(page, '[data-testid="site-location"]');
      const faq = await box(page, '[data-testid="home-faq"]');
      expect(Math.abs(location.width - span(6))).toBeLessThanOrEqual(1);
      expect(Math.abs(faq.width - span(6))).toBeLessThanOrEqual(1);
      expect(Math.abs(location.y - faq.y)).toBeLessThanOrEqual(1);

      // 64 px between the rows: status grid and facts, then most asked, then
      // Lokasi and the questions.
      const grid = await box(page, '[data-testid="status-grid"]');
      const facts = await box(page, '[data-testid="kost-facts"]');
      const mostAsked = await box(page, '[data-testid="catalog-most-asked"]');
      const rowBottom = Math.max(grid.y + grid.height, facts.y + facts.height);
      expect(Math.round(mostAsked.y - rowBottom)).toBe(64);
      expect(Math.round(location.y - (mostAsked.y + mostAsked.height))).toBe(64);

      // The search card lies 56 px over the bottom edge of the banner.
      const search = await box(page, '[data-testid="catalog-search-card"]');
      expect(Math.round(hero.y + hero.height - search.y)).toBe(56);

      await noSidewaysScroll(page, size.width, `${size.width}`);
    });
  }

  test("home at 768 px: outlined 'Cari kamar', no filled button on the first screen, half-width card, 8 tile columns, 4 facts in a row", async ({
    page,
  }) => {
    await seedHome();
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible();
    await expect(page.getByTestId("kost-facts")).toBeVisible();

    const submit = page.getByTestId("room-filter-form").getByRole("button", { name: "Cari kamar" });
    expect(await submit.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor])).toEqual([
      "rgb(255, 255, 255)",
      rgb("#2563EB"),
    ]);
    await page.evaluate(() => window.scrollTo(0, 0));
    expect(await filledInView(page)).toEqual([]);

    // No anchor navigation in the header; one card, half the content width
    // (two list columns 16 px apart).
    await expect(page.getByTestId("header-nav")).toBeHidden();
    const card = await box(page, '[data-testid="room-card"]');
    expect(Math.abs(card.width - (720 - 16) / 2)).toBeLessThanOrEqual(1);
    await expect(page.getByTestId("rooms-info-card")).toBeHidden();

    const tileColumns = await page
      .getByTestId("status-grid")
      .locator("ul")
      .last()
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(tileColumns).toBe(8);
    const factTops = await page
      .getByTestId("kost-fact")
      .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
    expect(factTops).toHaveLength(4);
    expect(new Set(factTops).size).toBe(1);

    // Lokasi across the row, then the questions with three entries.
    const location = await box(page, '[data-testid="site-location"]');
    const faq = await box(page, '[data-testid="home-faq"]');
    expect(Math.round(location.width)).toBe(720);
    expect(faq.y).toBeGreaterThanOrEqual(location.y + location.height);
    await expect(page.getByTestId("home-faq").locator("summary:visible")).toHaveCount(3);

    // The round 56 px launcher; no link columns in the footer.
    const launcher = await box(page, '[data-testid="chat-widget-toggle"]');
    expect([Math.round(launcher.width), Math.round(launcher.height)]).toEqual([56, 56]);
    await expect(page.getByTestId("footer-explore")).toBeHidden();
    await noSidewaysScroll(page, 768, "768");
  });

  test("room page at 768 px: no header, the gallery edge to edge, the sheet over it, cards one under the other, the full bar label", async ({
    page,
  }) => {
    await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456, roomLengthM: 3, roomWidthM: 4 });
    await seedFaq("jaminan", "Ada uang jaminan? (uji)");
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-know")).toBeVisible();

    await expect(page.locator("header")).toBeHidden();
    const photo = await box(page, '[data-testid="room-gallery-area"] > div');
    expect([Math.round(photo.x), Math.round(photo.y), Math.round(photo.width)]).toEqual([0, 0, 768]);
    // 16:10 (design.md 9.5: the owner kept the code ratio).
    expect(Math.round(photo.height)).toBe(480);
    await expect(page.getByTestId("room-back-button")).toBeVisible();
    await expect(page.getByTestId("room-share-button")).toBeVisible();

    const sheet = await box(page, '[data-testid="room-sheet"]');
    expect(Math.round(photo.y + photo.height - sheet.y)).toBe(28);
    expect([Math.round(sheet.x), Math.round(sheet.width)]).toEqual([0, 768]);

    const tileTops = await page
      .getByTestId("room-facts")
      .locator(":scope > div")
      .evaluateAll((tiles) => tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)));
    expect(tileTops).toHaveLength(4);
    expect(new Set(tileTops).size).toBe(1);

    // "Yang perlu diketahui", Lokasi, and Bagikan one under the other, 720 px wide.
    const parts = [
      await box(page, '[data-testid="room-know"]'),
      await box(page, '[data-testid="site-location"]'),
      await box(page, '[data-testid="share-room"]'),
    ];
    for (let at = 1; at < parts.length; at++) expect(parts[at].y, `part ${at}`).toBeGreaterThanOrEqual(parts[at - 1].y + parts[at - 1].height);
    for (const part of parts.slice(1)) expect([Math.round(part.x), Math.round(part.width)]).toEqual([24, 720]);

    // The bar sticks to the bottom with the full label.
    // The short phone label is in the DOM but hidden from 768 px.
    await expect(page.getByTestId("whatsapp-button").getByText("Tanya kamar ini lewat WhatsApp", { exact: true })).toBeVisible();
    await expect(page.getByTestId("whatsapp-button").getByText("Tanya lewat WhatsApp", { exact: true })).toBeHidden();
    const bar = await box(page, '[data-testid="whatsapp-bar"]');
    expect(Math.round(bar.y + bar.height)).toBe(1024);
    await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
    await noSidewaysScroll(page, 768, "768");
  });

  for (const size of [
    { width: 1024, height: 768, content: 960 },
    { width: 1920, height: 1080, content: 1120 },
  ]) {
    test(`room page at ${size.width} px: ${size.content} px of content in the middle, gallery 7 and card 5 of 12 columns`, async ({ page }) => {
      await seedRoom("E2E-V4-A", { status: "available", monthlyPrice: 123456 });
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto("/kamar/E2E-V4-A");
      await expect(page.getByTestId("room-summary-panel")).toBeVisible();
      const left = (size.width - size.content) / 2;
      const gallery = await box(page, '[data-testid="room-gallery-area"]');
      const card = await box(page, '[data-testid="room-summary-panel"]');
      const column = (size.content - 11 * 32) / 12;
      expect(Math.round(gallery.x)).toBe(left);
      expect(Math.abs(gallery.width - (7 * column + 6 * 32))).toBeLessThanOrEqual(1);
      expect(Math.abs(card.width - (5 * column + 4 * 32))).toBeLessThanOrEqual(1);
      expect(Math.round(card.x + card.width)).toBe(left + size.content);
      await noSidewaysScroll(page, size.width, `${size.width}`);
    });
  }

  for (const size of [
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1920, height: 1080 },
  ]) {
    test(`/biaya-dan-aturan at ${size.width} px has no sideways scroll and the shared content width [asumsi]`, async ({ page }) => {
      await seedFaq("jaminan", "Ada uang jaminan? (uji)");
      await page.setViewportSize(size);
      await page.goto("/biaya-dan-aturan");
      await expect(page.getByTestId("faq-heading")).toBeVisible();
      const main = await box(page, "main");
      const expected = size.width >= 1024 ? Math.min(size.width, 1184) : 960;
      expect(Math.round(main.width)).toBe(Math.min(expected, size.width));
      await noSidewaysScroll(page, size.width, `${size.width}`);
    });
  }
});

// public-figma-v4 Task 17 (R16.3, R17.1, R14.8; Figma 67:238, 67:306, 67:339;
// design.md 9.3): the still loading views and the v4 card of a failed or
// missing page. The failures come from a standalone server whose Firestore is
// unreachable (FIRESTORE_DOWN_SERVER); nothing real is touched.
test.describe("loading, failed, and not-found states (public-figma-v4 Task 17)", () => {
  let firestoreDown: StandaloneProcess | undefined;
  const startFirestoreDown = async () =>
    (firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    }));

  test.afterAll(async () => {
    await firestoreDown?.stop();
    firestoreDown = undefined;
  });

  // The card is streamed, and without JavaScript the public pages show only
  // their loading view (a limit already accepted, docs/STATUS.md). So "works
  // without JavaScript" is checked as: the retry is a plain <a href> to the
  // same URL in the server HTML, with no handler, and a click on it loads a
  // new document rather than navigating on the client.
  test("at 360 px a failed room page shows the header and the v4 card; 'Muat ulang' is a plain link to the same URL", async ({
    page,
    request,
  }) => {
    await startFirestoreDown();
    const url = `${serverUrl(FIRESTORE_DOWN_SERVER.port)}/kamar/E2E-V4-A`;
    const html = await (await request.get(url)).text();
    expect(html).toMatch(/<a href="\/kamar\/E2E-V4-A" data-testid="page-state-retry" class="[^"]*">Muat ulang<\/a>/);

    const response = await page.goto(url);
    expect(response?.status()).toBe(200);
    const failed = page.getByTestId("room-failed");
    await expect(failed).toBeVisible({ timeout: 30_000 });
    // The phone header shows only because the room failed (CSS has()).
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(failed.getByRole("heading", { level: 1 })).toHaveText("Data kamar belum bisa dimuat.");
    expect(await failed.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    const retry = failed.getByRole("link", { name: "Muat ulang" });
    await expect(retry).toHaveAttribute("href", "/kamar/E2E-V4-A");
    expect(Math.round((await retry.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(48);
    const [retryBox, cardBox] = [await retry.boundingBox(), await failed.boundingBox()];
    expect((retryBox?.width ?? 0) + 40).toBeGreaterThanOrEqual((cardBox?.width ?? 0) - 1);
    expect(await retry.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(rgb("#2563EB"));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    // A new document for the same URL: the marker set on this one is gone.
    await page.evaluate(() => {
      (window as unknown as { __v4Marker?: boolean }).__v4Marker = true;
    });
    await Promise.all([page.waitForEvent("load"), retry.click()]);
    await expect(page).toHaveURL(url);
    expect(await page.evaluate(() => (window as unknown as { __v4Marker?: boolean }).__v4Marker ?? false)).toBe(false);
    await expect(page.getByTestId("room-failed")).toBeVisible({ timeout: 30_000 });
  });

  test("at 360 px a failed catalogue shows the v4 card with an h2 and a retry to the same filtered URL", async ({ page }) => {
    await startFirestoreDown();
    await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/?ac=ya`);
    const failed = page.getByTestId("catalog-failed");
    await expect(failed).toBeVisible({ timeout: 30_000 });
    await expect(failed.getByRole("heading", { level: 2 })).toHaveText("Data kamar belum bisa dimuat.");
    expect(await failed.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    await expect(failed.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/?ac=ya");
    await expect(failed.getByRole("link", { name: "Kembali ke katalog" })).toHaveCount(0);
  });

  test("at 360 px the not-found room page shows the header and the card without a retry", async ({ page }) => {
    await page.goto("/kamar/ZZ-V4-404");
    await expect(page.getByRole("banner")).toBeVisible();
    const card = page.getByTestId("room-not-found-card");
    await expect(card).toBeVisible();
    await expect(card.getByRole("link", { name: "Muat ulang" })).toHaveCount(0);
    await expect(card.getByRole("link", { name: "Kembali ke katalog" })).toHaveAttribute("href", "/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("the loading views in the first HTML hold the still loading line and, on /, the still skeleton", async ({ request }) => {
    const home = await (await request.get("/")).text();
    expect(home).toContain('data-testid="catalog-loading"');
    expect(home).toMatch(/<div aria-hidden="true" data-testid="catalog-loading-skeleton"/);
    const room = await (await request.get("/kamar/E2E-V4-A")).text();
    for (const html of [home, room]) {
      expect(html).toMatch(/<p role="status" class="[^"]*"><svg[^>]*data-icon="loading"/);
      expect(html).not.toMatch(/class="[^"]*\banimate-[a-z]/);
    }
  });
});

// public-figma-v4 Task 12 (R15; design.md 6.6 [asumsi Task 12]): the chat
// widget in the v4 look. kost-ml is not started here, so every reply is the
// fallback of kost-web; nothing is asked of a real model.
test.describe("chat widget in the v4 look (public-figma-v4 Task 12, R15)", () => {
  const openChat = async (page: Page) => {
    await page.goto("/");
    await page.getByTestId("chat-widget-toggle").click();
    const panel = page.getByTestId("chat-widget-panel");
    await expect(panel).toBeVisible();
    return panel;
  };
  const insidePanel = (page: Page) =>
    page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('[data-testid="chat-widget-panel"]')!.getBoundingClientRect();
      const scroller = document.querySelector<HTMLElement>('[data-testid="chat-greeting"]')!.parentElement!;
      const outside = Array.from(scroller.querySelectorAll<HTMLElement>("div, p, li"))
        .filter((el) => el.getBoundingClientRect().right > panel.right + 0.5 || el.getBoundingClientRect().left < panel.left - 0.5)
        .map((el) => el.getAttribute("data-testid") ?? el.tagName);
      return { outside, scrolls: scroller.scrollWidth > scroller.clientWidth };
    });

  test("at 360 px the greeting and a long message without spaces wrap inside the panel; the close button is 44 px (R15.4, R15.5)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const panel = await openChat(page);
    expect(await insidePanel(page)).toEqual({ outside: [], scrolls: false });
    const close = panel.getByTestId("chat-widget-close");
    expect(await close.evaluate((el) => [Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)])).toEqual([
      44, 44,
    ]);
    const long = `Apakah-kamar-${"panjang".repeat(20)}-masih-ada?`;
    await panel.getByTestId("chat-input").fill(long);
    await panel.getByTestId("chat-submit").click();
    await expect(panel.getByTestId("chat-message-user")).toHaveText(long);
    await expect(panel.getByTestId("chat-message-assistant")).toBeVisible();
    expect(await insidePanel(page)).toEqual({ outside: [], scrolls: false });
    // The chatbot bubble has its 28 px avatar, hidden from screen readers.
    const avatar = panel.getByTestId("chat-message-assistant").locator('span[aria-hidden="true"]').first();
    expect(await avatar.evaluate((el) => Math.round(el.getBoundingClientRect().width))).toBe(28);
    // The fallback badge takes the light blue pair.
    const badge = panel.getByTestId("chat-reply-badge");
    await expect(badge).toHaveText("Jawaban cadangan");
    expect(await badge.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
      rgb("#E8EFFE"),
      rgb("#1D4ED8"),
    ]);
    // The prominent WhatsApp button is the outlined medium button, inside the bubble.
    const whatsapp = panel.getByTestId("chat-message-assistant").getByTestId("chat-whatsapp-link");
    expect(await whatsapp.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor])).toEqual([
      "rgb(255, 255, 255)",
      rgb("#2563EB"),
    ]);
    expect(Math.round((await whatsapp.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(44);
  });

  test("the empty send button stays pressable and shows the empty-message note; the input stays enabled (R15.9, Q9)", async ({ page }) => {
    const panel = await openChat(page);
    const submit = panel.getByTestId("chat-submit");
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(panel.getByTestId("chat-validation-error")).toHaveText("Tulis pertanyaan lebih dulu.");
    await expect(panel.getByTestId("chat-input")).toBeEnabled();
    await expect(panel.getByTestId("chat-message-user")).toHaveCount(0);
  });

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`the loading bubble shows three dots and the loading text; the dots ${reducedMotion === "reduce" ? "stay still" : "move"} with reduced motion ${reducedMotion} (R15.12, Q11)`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion });
      let release: () => void = () => {};
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route("**/api/chat", async (route) => {
        await held;
        await route.continue();
      });
      const panel = await openChat(page);
      await panel.getByTestId("chat-input").fill("Ada kamar kosong?");
      await panel.getByTestId("chat-submit").click();
      const loading = panel.getByTestId("chat-loading");
      await expect(loading).toBeVisible();
      await expect(loading).toHaveAttribute("role", "status");
      await expect(loading).toContainText("Sedang menyiapkan jawaban…");
      const dots = loading.locator(".chat-dot");
      await expect(dots).toHaveCount(3);
      expect(await dots.evaluateAll((items) => items.map((item) => getComputedStyle(item).animationName))).toEqual(
        reducedMotion === "reduce" ? ["none", "none", "none"] : ["chat-dot", "chat-dot", "chat-dot"],
      );
      expect(await dots.first().evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
      release();
      await expect(loading).toHaveCount(0);
      await expect(panel.getByTestId("chat-message-assistant")).toBeVisible();
    });
  }
});

test.describe("public status pill in the panel (public-figma-v4 Task 3)", () => {
  // panel-figma-v4 Task 1 ([turunan PF8], R1.1): the panel pill now takes the
  // public 12/16 weight-500 type and the light v4 "Terisi" colours; it kept
  // 13 px, weight 600, and the dark #3E4747/#FFFFFF pill before.
  test("the panel pill has the public 12 px type and the v4 'Terisi' colours (panel-figma-v4 PF8)", async ({ page, context }) => {
    await signInAsManager(context);
    // panel-figma-v4 Task 8 (design 9.2, panel part only): the rows of
    // /pengelola/kamar show the status segment, so the panel pill is read in
    // the "Kamar" card of the dashboard at 1280 px.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengelola");
    await expect(page.getByTestId("recent-rooms-card")).toBeVisible();
    const look = await pillLook(page, '[data-testid="recent-rooms-card"] span[data-status="occupied"]');
    expect(look.fontSize).toBe("12px");
    expect(look.fontWeight).toBe("500");
    expect(look.background).toBe(rgb("#E2E8F0"));
    expect(look.color).toBe(rgb("#334155"));
  });
});

// public-figma-v4 Task 21 (owner, 11 December 2026): the hidden title of the
// search card is an h2, so Lighthouse heading-order passes on /; room codes
// and the kost name are never machine-translated.
test.describe("heading order and translate='no' (public-figma-v4 Task 21)", () => {
  // Every heading level, hidden ones included, in document order.
  const headingLevels = (page: Page) =>
    page.locator('[data-theme="public"]').evaluate((root) =>
      Array.from(root.querySelectorAll("h1, h2, h3, h4, h5, h6")).map((el) => Number(el.tagName.slice(1))),
    );

  for (const width of [360, 1280]) {
    test(`at ${width} px no heading level is skipped on / or on the room page`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const url of ["/", "/kamar/E2E-V4-A"]) {
        await page.goto(url);
        if (url === "/") await expect(page.getByTestId("status-grid")).toBeVisible({ timeout: 30_000 });
        else await expect(page.getByTestId("room-sheet")).toBeVisible({ timeout: 30_000 });
        const levels = await headingLevels(page);
        expect(levels[0], url).toBe(1);
        for (let i = 1; i < levels.length; i += 1) {
          expect(levels[i] - levels[i - 1], `${url}: h${levels[i - 1]} then h${levels[i]}`).toBeLessThanOrEqual(1);
        }
      }
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 2, name: "Cari dengan kalimat", exact: true })).toHaveCount(1);
    });
  }

  test("marks room codes and the kost name translate='no' on / and on the room page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("status-grid")).toBeVisible({ timeout: 30_000 });
    const card = page.locator('[data-testid="room-card"][data-code="E2E-V4-A"]');
    await expect(card.getByTestId("card-code")).toHaveAttribute("translate", "no");
    await expect(card.locator('h3 span[translate="no"]')).toHaveText("E2E-V4-A");
    for (const code of ["E2E-V4-A", "E2E-V4-B", "E2E-V4-C"]) {
      await expect(page.locator(`[data-testid="status-tile"][data-code="${code}"] span[translate="no"]`)).toHaveText(code);
    }
    await expect(page.getByTestId("header-brand-name")).toHaveAttribute("translate", "no");
    await expect(page.getByTestId("footer-name")).toHaveAttribute("translate", "no");
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-code-plate")).toHaveAttribute("translate", "no");
    await expect(page.getByTestId("room-code-plate")).toHaveText("E2E-V4-A");
  });
});

// 15 December 2026: BotIcon for chatbot controls only (WhatsApp / "Tanya
// pengelola" stay MessageIcon) and exclusive <details name="home-faq"> in
// "Biaya & aturan".
test.describe("chatbot BotIcon and exclusive home-faq accordion (15 December 2026)", () => {
  test("chatbot controls use BotIcon while 'Tanya pengelola' and WhatsApp stay MessageIcon at 360 px and 1280 px", async ({
    page,
  }) => {
    await seedFaq("survei", "Kapan bisa survei? (uji)");

    // 360 px on /: phone header icon, floating launcher, chat panel header & greeting avatar use BotIcon;
    // bottom bar "Tanya pengelola", survey invite, and chat WhatsApp fallback stay MessageIcon.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("header-chatbot-icon")).toBeVisible();
    await expect(page.getByTestId("chat-widget-toggle")).toBeVisible();

    for (const testId of ["header-chatbot-icon", "chat-widget-toggle"]) {
      const el = page.getByTestId(testId);
      await expect(el.locator('svg[data-icon="bot"][aria-hidden="true"]'), testId).toHaveCount(1);
      await expect(el.locator('svg[data-icon="message"]'), testId).toHaveCount(0);
    }
    // 360 px geometry unchanged besides the icon.
    const headerIconBox = await page.getByTestId("header-chatbot-icon").boundingBox();
    expect(Math.round(headerIconBox?.width ?? 0)).toBe(44);
    expect(Math.round(headerIconBox?.height ?? 0)).toBe(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    for (const locator of [page.getByTestId("home-bar-ask-link"), page.getByTestId("survey-invite").getByRole("link")]) {
      await expect(locator.locator('svg[data-icon="message"]')).toHaveCount(1);
      await expect(locator.locator('svg[data-icon="bot"]')).toHaveCount(0);
    }

    // Open chat panel and verify header icon, greeting avatar, and fallback WhatsApp link icon.
    await page.getByTestId("chat-widget-toggle").click();
    const panel = page.getByTestId("chat-widget-panel");
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId("chat-widget-header").locator('svg[data-icon="bot"][aria-hidden="true"]')).toHaveCount(1);
    await expect(panel.getByTestId("chat-widget-header").locator('svg[data-icon="message"]')).toHaveCount(0);
    await expect(panel.getByTestId("chat-greeting").locator('svg[data-icon="bot"][aria-hidden="true"]')).toHaveCount(1);
    await panel.getByTestId("chat-input").fill("Berapa harga kamar?");
    await panel.getByTestId("chat-submit").click();
    const chatWa = panel.getByTestId("chat-message-assistant").getByTestId("chat-whatsapp-link");
    await expect(chatWa).toBeVisible();
    await expect(chatWa.locator('svg[data-icon="message"]')).toHaveCount(1);
    await expect(chatWa.locator('svg[data-icon="bot"]')).toHaveCount(0);
    await page.keyboard.press("Escape");

    // 1280 px on /: desktop header "Tanya chatbot" & launcher pill use BotIcon;
    // header "Tanya pengelola" and survey invite stay MessageIcon.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    for (const testId of ["header-chatbot-button", "chat-widget-toggle"]) {
      const el = page.getByTestId(testId);
      await expect(el).toBeVisible();
      await expect(el.locator('svg[data-icon="bot"][aria-hidden="true"]'), testId).toHaveCount(1);
      await expect(el.locator('svg[data-icon="message"]'), testId).toHaveCount(0);
    }
    const headerWa = page.getByTestId("header-whatsapp-link");
    await expect(headerWa.locator('svg[data-icon="message"]')).toHaveCount(1);
    await expect(headerWa.locator('svg[data-icon="bot"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);

    // Room page: compact (360 px) & desktop (1280 px) chatbot buttons use BotIcon; WhatsApp stays MessageIcon.
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("room-chatbot-button").locator('svg[data-icon="bot"]')).toHaveCount(1);
    await expect(page.getByTestId("whatsapp-button").locator('svg[data-icon="message"]')).toHaveCount(1);
    await expect(page.getByTestId("whatsapp-button").locator('svg[data-icon="bot"]')).toHaveCount(0);

    await page.setViewportSize({ width: 360, height: 800 });
    await expect(page.getByTestId("room-chatbot-button-compact").locator('svg[data-icon="bot"]')).toHaveCount(1);
    await expect(page.getByTestId("whatsapp-button").locator('svg[data-icon="message"]')).toHaveCount(1);
  });

  test("opening a second home-faq question closes the first, and all can be closed again (with and without JS)", async ({
    page,
    browser,
  }) => {
    for (const name of ["satu", "dua", "tiga", "empat", "lima"]) await seedFaq("lainnya", `Pertanyaan ${name} (uji)`);

    // Desktop 1280 px with JS
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const faq = page.getByTestId("home-faq");
    const details = faq.locator("details");
    const summaries = faq.locator("summary:visible");
    await expect(summaries).toHaveCount(5);
    expect(await details.evaluateAll((list) => list.map((d) => d.getAttribute("name")))).toEqual([
      "home-faq",
      "home-faq",
      "home-faq",
      "home-faq",
      "home-faq",
    ]);

    const openStates = () => details.evaluateAll((list) => list.map((d) => (d as HTMLDetailsElement).open));
    await summaries.nth(0).click();
    expect(await openStates()).toEqual([true, false, false, false, false]);

    await summaries.nth(1).click();
    expect(await openStates()).toEqual([false, true, false, false, false]);

    await summaries.nth(1).click();
    expect(await openStates()).toEqual([false, false, false, false, false]);

    // 360 px without JavaScript: native <details name="home-faq"> still enforces one open at a time.
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });
    try {
      const noJsPage = await context.newPage();
      await noJsPage.goto("/");
      const noJsFaq = noJsPage.getByTestId("home-faq");
      const noJsDetails = noJsFaq.locator("details");
      const noJsSummaries = noJsFaq.locator("summary:visible");
      await expect(noJsSummaries).toHaveCount(3);
      await noJsSummaries.nth(0).click();
      await expect(noJsDetails.nth(0)).toHaveAttribute("open", "");
      await noJsSummaries.nth(1).click();
      await expect(noJsDetails.nth(0)).not.toHaveAttribute("open");
      await expect(noJsDetails.nth(1)).toHaveAttribute("open", "");
      await noJsSummaries.nth(1).click();
      await expect(noJsDetails.nth(1)).not.toHaveAttribute("open");
      expect(await noJsPage.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    } finally {
      await context.close();
    }
  });

  // 15 December 2026: sticky public header always paints above page content
  // (including the room card's WhatsApp and chatbot buttons in WhatsappBar).
  test("at 1280 px the sticky header stays above room card buttons and page content on /kamar, /, and /biaya-dan-aturan", async ({
    page,
  }) => {
    await seedFaq("listrik", "Apakah listrik termasuk harga kamar? (uji)");
    await page.setViewportSize({ width: 1280, height: 800 });

    const expectHeaderControlsOnTop = async (label: string) => {
      const result = await page.evaluate(() => {
        const header = document.querySelector("header");
        const headerStyle = header ? getComputedStyle(header) : null;
        const check = (testId: string) => {
          const el = document.querySelector(`[data-testid="${testId}"]`);
          if (!el) return { found: false, isSelf: false, hitTestId: null as string | null };
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return {
            found: true,
            isSelf: hit === el || el.contains(hit),
            hitTestId: hit?.closest("[data-testid]")?.getAttribute("data-testid") ?? hit?.tagName ?? null,
          };
        };
        return {
          position: headerStyle?.position ?? null,
          bg: headerStyle?.backgroundColor ?? null,
          chatbot: check("header-chatbot-button"),
          manager: check("header-whatsapp-link"),
        };
      });
      expect(result.position, label).toBe("sticky");
      expect(result.bg, label).toBe("rgb(255, 255, 255)");
      expect(result.chatbot, `${label} chatbot button`).toEqual({
        found: true,
        isSelf: true,
        hitTestId: "header-chatbot-button",
      });
      expect(result.manager, `${label} manager button`).toEqual({
        found: true,
        isSelf: true,
        hitTestId: "header-whatsapp-link",
      });
    };

    // Room page: scroll so the room card's WhatsApp & chatbot buttons pass directly behind the header.
    await page.goto("/kamar/E2E-V4-A");
    await expect(page.getByTestId("whatsapp-button")).toBeVisible();
    await expect(page.getByTestId("header-chatbot-button")).toBeVisible();
    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="whatsapp-button"]');
      const header = document.querySelector("header");
      if (btn && header) {
        const y = btn.getBoundingClientRect().top + window.scrollY - header.getBoundingClientRect().height / 2 + 10;
        window.scrollTo(0, Math.max(0, Math.round(y)));
      }
    });
    await expectHeaderControlsOnTop("/kamar/E2E-V4-A (whatsapp-button behind header)");

    await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="room-chatbot-button"]');
      const header = document.querySelector("header");
      if (btn && header) {
        const y = btn.getBoundingClientRect().top + window.scrollY - header.getBoundingClientRect().height / 2 + 10;
        window.scrollTo(0, Math.max(0, Math.round(y)));
      }
    });
    await expectHeaderControlsOnTop("/kamar/E2E-V4-A (room-chatbot-button behind header)");

    // Catalogue / : scroll so the search card (relative z-10) passes behind the header.
    await page.goto("/");
    await expect(page.getByTestId("header-chatbot-button")).toBeVisible();
    await expect(page.getByTestId("status-grid")).toBeVisible();
    await page.evaluate(() => {
      const search = document.getElementById("catalog-search-card");
      if (search) window.scrollTo(0, Math.max(0, Math.round(search.getBoundingClientRect().top + window.scrollY - 20)));
    });
    await expectHeaderControlsOnTop("/ (search card behind header)");

    // FAQ page: scroll so topic cards pass behind the header.
    await page.goto("/biaya-dan-aturan");
    await expect(page.getByTestId("header-chatbot-button")).toBeVisible();
    await expect(page.getByTestId("faq-topic-group").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 260));
    await expectHeaderControlsOnTop("/biaya-dan-aturan (scrolled)");
  });
});
