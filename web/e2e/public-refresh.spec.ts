import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec public-refresh, on the standalone build with the emulators. Rooms are
// made up (codes E2E-R-...); the kost profile is set by the test; nothing
// reaches a real project.

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

const PANEL_ACCENT = rgb("#0E6B5E");
const PUBLIC_ACCENT = rgb(PUBLIC_THEME_OVERRIDES.accent);
const PUBLIC_PAGE = rgb(PUBLIC_THEME_OVERRIDES.page);
// public-redesign R2.5: the public pages also override the ink colours.
const PUBLIC_INK = rgb(PUBLIC_THEME_OVERRIDES.ink);
// public-redesign: the navy sign token (globals.css, locked by
// design-tokens.test.ts) and white text on it.
const SIGN = rgb("#123057");
const WHITE = "rgb(255, 255, 255)";
// public-figma-v4 (docs/tampilan.md): blue, strong blue, light blue, navy.
const BLUE = rgb("#2563EB");
const BLUE_STRONG = rgb("#1D4ED8");
const BLUE_SOFT = rgb("#E8EFFE");
const NAVY = rgb("#0F1E4A");

const SIZES = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

const GENERAL_TITLE = "Kost dekat kampus UPN Surabaya";

type Gender = "putra" | "putri" | "campur";
type Electricity = "termasuk" | "tidak" | "tidak_diketahui";

async function setKostProfile(gender: Gender, electricityIncluded: Electricity): Promise<void> {
  await db().doc("siteSettings/kostProfile").set({
    gender,
    electricityIncluded,
    sharedFacilities: [],
    nearestCampus: null,
    distNearestCampusKm: null,
    officialDataFrom: "2026-12-01",
    updatedAt: Timestamp.now(),
  });
}

// Two available rooms, one with AC in the front house and one without in the
// back house, so all four facts can show.
async function seedAllFactRooms(): Promise<void> {
  await seedRoom("E2E-R-02", { status: "available", hasAc: false, houseLocation: "back" });
}

// Three made-up verified FAQ entries, so /biaya-dan-aturan has its topic
// chips and entries.
async function seedFaqEntries(): Promise<void> {
  const entries = [
    { topic: "listrik", question: "Apakah listrik termasuk? (uji)", answer: "Jawaban uji listrik." },
    { topic: "jam_malam", question: "Apakah ada jam malam? (uji)", answer: "Jawaban uji jam malam." },
    { topic: "hewan", question: "Boleh membawa hewan? (uji)", answer: "Jawaban uji hewan." },
  ];
  for (const entry of entries) {
    await db()
      .collection("faqEntries")
      .doc()
      .set({ ...entry, status: "verified", active: true, sourceNote: "Uji E2E", updatedAt: new Date() });
  }
}

const hero = (page: Page) => page.getByTestId("catalog-hero");

// Opens / and waits until the parts that still stream (Lokasi) have replaced
// their fallbacks. The opening itself is in the first HTML (revision 1).
async function openCatalog(page: Page): Promise<void> {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  // public-figma-v4 Task 5: the banner has no fact list and no button now.
  await expect(hero(page).getByTestId("hero-sign")).toBeVisible();
  await expect(page.getByTestId("site-location")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

// R2.2: links and buttons whose computed background is the public accent,
// counted screen by screen while the page is scrolled one viewport height at
// a time. Returns the largest count and the labels of that screen. The chat
// launcher is counted like any other button (tasks 4 to 7 left it out until
// task 8 made it ink).
async function accentButtonsPerScreen(page: Page): Promise<{ max: number; labels: string[] }> {
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const viewportHeight = page.viewportSize()?.height ?? 800;
  let worst = { max: 0, labels: [] as string[] };
  for (let y = 0; ; y += viewportHeight) {
    const top = Math.min(y, Math.max(0, scrollHeight - viewportHeight));
    await page.evaluate((to) => window.scrollTo(0, to), top);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    const labels = await page.evaluate(
      (accent) => {
        const found: string[] = [];
        for (const el of Array.from(document.querySelectorAll<HTMLElement>("a, button"))) {
          const style = getComputedStyle(el);
          if (style.backgroundColor !== accent || style.visibility === "hidden" || style.display === "none") continue;
          const box = el.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;
          if (box.bottom <= 0 || box.top >= window.innerHeight || box.right <= 0 || box.left >= window.innerWidth) continue;
          found.push((el.innerText || el.getAttribute("aria-label") || el.tagName).trim());
        }
        return found;
      },
      PUBLIC_ACCENT,
    );
    if (labels.length > worst.max) worst = { max: labels.length, labels };
    if (top + viewportHeight >= scrollHeight) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return worst;
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-R-01", { status: "available" });
});

// Started only by the test that needs it, stopped after this file.
let firestoreDown: StandaloneProcess | undefined;

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.describe("public page tokens (R2.5, R2.6)", () => {
  test("the public pages use the Arah 2 page and accent, with ink underlined links and an ink focus line (public-redesign R2.3, R2.4)", async ({
    page,
  }) => {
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

    // public-figma-v4 Task 9 (R13.1; design.md 6.2 Lokasi [asumsi] (c))
    // replaced "an ink underlined link": "Buka di Google Maps" is the
    // outlined button (white, 1.5 px blue edge, blue text, at least 44 px);
    // the focus line stays ink 3 px.
    await page.goto("/");
    const mapsLink = page.getByTestId("site-location").getByRole("link", { name: "Buka di Google Maps" });
    await expect(mapsLink).toBeVisible();
    const look = await mapsLink.evaluate((el) => {
      const style = getComputedStyle(el);
      return { color: style.color, edge: style.borderTopColor, ground: style.backgroundColor, height: el.getBoundingClientRect().height };
    });
    expect(look.color).toBe(rgb("#2563EB"));
    expect(look.edge).toBe(rgb("#2563EB"));
    expect(look.ground).toBe(WHITE);
    expect(look.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press("Tab");
    await mapsLink.focus();
    expect(await mapsLink.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
    // transition-colors also moves the outline colour; read it once settled.
    await expect.poll(() => mapsLink.evaluate((el) => getComputedStyle(el).outlineColor)).toBe(PUBLIC_INK);
    expect(await mapsLink.evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineWidth])).toEqual([
      "solid",
      "3px",
    ]);
  });

  test("'Belum terkonfirmasi' is a grey dashed pill on the public pages and stays yellow in the panel (public-redesign R3)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-R-09", { status: "unconfirmed" });
    const pillLook = (pill: ReturnType<Page["locator"]>) =>
      pill.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          color: style.color,
          borderStyle: style.borderTopStyle,
          borderColor: style.borderTopColor,
          text: (el as HTMLElement).innerText.trim(),
          icons: el.querySelectorAll("svg").length,
        };
      });
    const publicLook = {
      background: rgb(PUBLIC_THEME_OVERRIDES["unconfirmed-bg"]),
      color: rgb(PUBLIC_THEME_OVERRIDES["unconfirmed-ink"]),
      borderStyle: "dashed",
      borderColor: rgb(PUBLIC_THEME_OVERRIDES["unconfirmed-line"]),
      text: "Belum terkonfirmasi",
      icons: 1,
    };

    // public-figma-v4 Task 7 (Q4): the unconfirmed card shows with a matching filter.
    await page.goto("/?rumah=depan");
    const cardPill = page.locator('[data-theme="public"] [data-testid="room-card"][data-code="E2E-R-09"] [data-status="unconfirmed"]');
    await expect(cardPill).toBeVisible();
    expect(await pillLook(cardPill)).toEqual(publicLook);

    await page.goto("/kamar/E2E-R-09");
    const roomPill = page.locator('[data-theme="public"] main [data-status="unconfirmed"]').first();
    await expect(roomPill).toBeVisible();
    expect(await pillLook(roomPill)).toEqual(publicLook);

    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    // The pill in the room's row, not the count box above the list.
    const panelPill = page.locator('[data-code="E2E-R-09"] [data-status="unconfirmed"]').first();
    await expect(panelPill).toBeVisible();
    expect(await pillLook(panelPill)).toEqual({
      background: rgb("#FFF6D6"),
      color: rgb("#5F4700"),
      borderStyle: "dashed",
      borderColor: rgb("#9A7300"),
      text: "Belum terkonfirmasi",
      icons: 1,
    });
    // The light ring is only for pills on the public sign board (owner, 10 December 2026).
    expect(await panelPill.evaluate((el) => getComputedStyle(el).boxShadow)).not.toContain("201, 214, 232");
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

test.describe("mirror test on the first screen at 360 px (R1)", () => {
  const cases: { name: string; profile: [Gender, Electricity] | null; title: string; electricity: boolean }[] = [
    { name: "men's kost, electricity included", profile: ["putra", "termasuk"], title: "Kost putra dekat kampus UPN Surabaya", electricity: true },
    { name: "women's kost, electricity not included", profile: ["putri", "tidak"], title: "Kost putri dekat kampus UPN Surabaya", electricity: false },
    { name: "mixed kost, electricity unknown", profile: ["campur", "tidak_diketahui"], title: GENERAL_TITLE, electricity: false },
    { name: "no profile", profile: null, title: GENERAL_TITLE, electricity: false },
  ];

  for (const item of cases) {
    // public-figma-v4 Task 5 replaced "title, facts, and one primary button
    // above the fold": the AC and house facts and the button are gone; the
    // count pill, the title, and the electricity fact stay above the fold.
    // public-figma-v4 Task 8 (design.md 6.2 [asumsi] (d)) replaced "count
    // pill, title, and electricity fact above the fold": below 768 px the
    // electricity fact is the listrik item of "Kenapa di sini", no longer a
    // line of the banner, so only the pill and the title are checked on the
    // first screen; the banner shows no link to /biaya-dan-aturan.
    test(`${item.name}: count pill and title above the fold, electricity in "Kenapa di sini", no button (public-figma-v4 R5.1–R5.3, R10.5)`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await seedAllFactRooms();
      if (item.profile) await setKostProfile(...item.profile);

      const response = await page.goto("/");
      expect(response?.status()).toBe(200);
      const title = page.getByRole("heading", { level: 1 });
      await expect(title).toHaveText(item.title);

      const pill = hero(page).getByTestId("hero-chip-available");
      await expect(pill).toHaveText(/^2 kamar tersedia/);
      await expect(pill).toBeVisible();
      await expect(hero(page).getByTestId("hero-chip-ac")).toHaveCount(0);
      await expect(hero(page).getByTestId("hero-chip-houses")).toHaveCount(0);
      await expect(hero(page).getByText(/putra|putri|campur/i)).toHaveCount(item.title === GENERAL_TITLE ? 0 : 1);

      await expect(page.getByTestId("hero-fact-electricity")).toBeHidden();
      await expect(hero(page).locator('a[href="/biaya-dan-aturan"]:visible')).toHaveCount(0);
      // No FAQ is seeded: "Kenapa di sini" holds the electricity item only
      // when the profile says it is included, and is not rendered otherwise.
      const electricity = page.locator('[data-testid="kost-fact"][data-topic="listrik"]');
      await expect(electricity).toHaveCount(item.electricity ? 1 : 0);
      await expect(page.getByTestId("kost-facts")).toHaveCount(item.electricity ? 1 : 0);
      if (item.electricity) await expect(electricity).toHaveText("Listrik termasuk harga kamar");
      // R1.5: no note about the charge for high-wattage appliances.
      expect(await hero(page).innerText()).not.toMatch(/watt|setrika|biaya tambahan|tambahan biaya/i);
      if (item.electricity) expect(await electricity.innerText()).not.toMatch(/watt|setrika|biaya tambahan|tambahan biaya/i);

      // public-figma-v4: the banner holds no button and no link to WhatsApp.
      await expect(hero(page).locator("button")).toHaveCount(0);
      await expect(hero(page).locator('a[href*="wa.me"]')).toHaveCount(0);
      // The starting price waits for the bottom bar below 768 px (Task 10).
      await expect(hero(page).getByTestId("hero-starting-price")).toBeHidden();

      // Mirror test: pill and title on the first screen.
      for (const locator of [pill, title]) {
        const box = await locator.boundingBox();
        expect(box).not.toBeNull();
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(800);
      }
    });
  }

  // Replaces "the primary button reads 'Lihat semua kamar' when no room is
  // available": no button now; without an available room there is no pill
  // and no starting price (public-figma-v4 R5.2, R6.5).
  test("without an available room the banner has no count pill and no starting price (public-figma-v4 R5.2, R6.5)", async ({ page }) => {
    await clearFirestore();
    await seedRoom("E2E-R-03", { status: "occupied", monthlyPrice: 123456 });
    await seedRoom("E2E-R-04", { status: "unconfirmed", monthlyPrice: 123456 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await openCatalog(page);
    await expect(page.getByTestId("hero-chip-available")).toHaveCount(0);
    await expect(page.getByTestId("hero-starting-price")).toHaveCount(0);
  });

  // Replaces "the available fact keeps text, a check icon, and a green that
  // differs from the button": the count is a yellow pill with ink text and a
  // check icon on the blue banner (public-figma-v4 R2.4, R5.1).
  test("the count pill is yellow with ink text and a check icon on the blue banner (public-figma-v4 R2.4, R5.1)", async ({ page }) => {
    await openCatalog(page);
    const available = page.getByTestId("hero-chip-available");
    await expect(available).toHaveText(/^1 kamar tersedia/);
    await expect(available.locator("svg")).toHaveCount(1);
    expect(await available.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(PUBLIC_ACCENT);
    expect(await available.evaluate((el) => getComputedStyle(el).color)).toBe(PUBLIC_INK);
    expect(await available.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(await hero(page).getByTestId("hero-sign").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
  });
});

// Revision 1 (owner, 9 December 2026): the opening is read before the page is
// sent, so its title and facts are in the first HTML and nothing is reserved.
test.describe("the opening is in the first HTML, without reserved space (R1.1a, R1.9, R1.12)", () => {
  const GENDERED_TITLE = "Kost putra dekat kampus UPN Surabaya";

  test("the response for / carries the gendered title once and the facts before any streamed part", async ({
    request,
  }) => {
    await seedAllFactRooms();
    await setKostProfile("putra", "termasuk");
    const response = await request.get("/");
    expect(response.status()).toBe(200);
    const html = await response.text();

    const title = html.match(/<h1 id="catalog-hero-title"[^>]*>([^<]*)<\/h1>/g) ?? [];
    expect(title).toHaveLength(1);
    expect(title[0]).toContain(`>${GENDERED_TITLE}</h1>`);
    // React puts streamed boundary content in <div hidden id="S:n"> parts
    // after the shell; the opening comes before the first of them. (The
    // metadata outlet of Next.js is a <div hidden> without an id and is not
    // one of them.)
    const firstStreamed = html.indexOf('<div hidden id="S:');
    const end = firstStreamed === -1 ? html.length : firstStreamed;
    // public-figma-v4 Task 5: the count pill and the starting price replace
    // the fact list and the button, and are in the first HTML too (R5.1, R6.1).
    for (const marker of [
      'id="catalog-hero-title"',
      'data-testid="hero-chip-available"',
      'data-testid="hero-fact-electricity"',
      'data-testid="hero-starting-price"',
    ]) {
      const at = html.indexOf(marker);
      expect(at, marker).toBeGreaterThan(-1);
      expect(at, marker).toBeLessThan(end);
    }
    expect(html).not.toContain('data-testid="hero-available-cta"');
    expect(html).not.toContain("min-h-[166px]");
    expect(html).not.toContain("min-h-[2lh]");
  });

  // public-figma-v4 Task 5 replaced the fact list and the button of this
  // test with the count pill, the electricity fact, and (at 1280 px) the
  // starting price card.
  test("with JavaScript off the gendered title, the count pill, the electricity fact, and the starting price show", async ({ browser }) => {
    await seedAllFactRooms();
    await setKostProfile("putra", "termasuk");
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
    try {
      const page = await context.newPage();
      const response = await page.goto("/");
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(GENDERED_TITLE);
      await expect(hero(page).getByTestId("hero-chip-available")).toHaveText("2 kamar tersedia sekarang");
      await expect(hero(page).getByTestId("hero-fact-electricity")).toContainText("Listrik termasuk harga kamar");
      await expect(hero(page).getByTestId("hero-starting-price")).toBeVisible();
      await expect(hero(page).getByTestId("hero-starting-price")).toHaveText(/^Mulai dariRp[\d.]+\/bln$/);
    } finally {
      await context.close();
    }
  });

  for (const size of SIZES) {
    test(`at ${size.width} px the title and the facts are only as tall as their content`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedAllFactRooms();
      await setKostProfile("putra", "termasuk");
      await openCatalog(page);

      const heights = await hero(page).evaluate((root) => {
        const title = root.querySelector("h1") as HTMLElement;
        const range = document.createRange();
        range.selectNodeContents(title);
        const facts = root.querySelector('[data-testid="hero-facts"]') as HTMLElement;
        // public-figma-v4: the decorative circle of the right side is placed
        // absolutely and takes no room, so only the boxes in the flow count.
        const children = Array.from(facts.children)
          .filter((el) => getComputedStyle(el).position !== "absolute")
          .reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
        return {
          title: title.getBoundingClientRect().height,
          titleText: range.getBoundingClientRect().height,
          lineHeight: parseFloat(getComputedStyle(title).lineHeight),
          facts: facts.getBoundingClientRect().height,
          children,
        };
      });
      // No minimum height: the title box is its lines, the facts box its list.
      const lines = Math.round(heights.title / heights.lineHeight);
      expect(Math.abs(heights.title - lines * heights.lineHeight)).toBeLessThan(1);
      expect(Math.abs(heights.title - heights.titleText)).toBeLessThan(heights.lineHeight / 2);
      expect(Math.abs(heights.facts - heights.children)).toBeLessThan(1);
    });
  }

  // public-figma-v4 R5.5, R6.5: same meaning; the button of the old opening
  // is gone, so the test checks there is no pill and no starting price.
  test("with Firestore out of reach the opening has the general title, no count pill, and no starting price", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    await page.setViewportSize({ width: 360, height: 800 });
    const response = await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/`, { timeout: 60_000 });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(GENERAL_TITLE);
    await expect(hero(page).getByTestId("hero-chip-available")).toHaveCount(0);
    await expect(hero(page).getByTestId("hero-facts")).toHaveCount(0);
    await expect(hero(page).getByTestId("hero-starting-price")).toHaveCount(0);
    await expect(page.getByTestId("catalog-failed")).toBeVisible({ timeout: 30_000 });
  });
});

// public-redesign R6.6, R6.7 (Q3, owner 10 December 2026): the footer is the
// navy sign board with white and light-blue text; any link in it is white and
// underlined. Computed colours, so the contrast pairs of docs/tampilan.md
// (surface/sign 13,24; sign-ink-2/sign 9,00) are the colours on screen.
test.describe("catalogue footer and panel titles (public-redesign R6.6, R6.7)", () => {
  // public-figma-v4 Task 9 (R13.5; design.md 6.2 Kaki [asumsi]) replaced "the
  // footer is navy (sign) with white and light-blue (sign-ink-2) text": the
  // footer is v4 navy with white name and address, the locked note in
  // primary-soft, and from 1024 px light-blue underlined links.
  for (const size of [SIZES[0], SIZES[3]]) {
    test(`at ${size.width} px the footer is navy with white text and a light-blue note`, async ({ page }) => {
      await page.setViewportSize(size);
      await openCatalog(page);
      const footer = page.locator('[data-theme="public"] [data-testid="catalog-footer"]');
      await expect(footer).toBeVisible();
      expect(await footer.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#0F1E4A"));
      const colours = await footer
        .locator("p:visible")
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
      expect(colours.slice(0, 3)).toEqual([WHITE, WHITE, rgb("#E8EFFE")]);
      const links = await footer.locator("a:visible").evaluateAll((els) =>
        els.map((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine]),
      );
      expect(links.length).toBe(size.width >= 1024 ? 5 : 0);
      for (const link of links) expect(link).toEqual([rgb("#E8EFFE"), "underline"]);
    });
  }

  test("each information panel starts with one navy pictogram and its title", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openCatalog(page);
    const root = page.locator('[data-theme="public"]');
    // public-figma-v4 Task 10 removed "ask-manager-title" with the ask block.
    await expect(root.locator("#ask-manager-title")).toHaveCount(0);
    for (const id of ["most-asked-title", "site-location-title", "share-catalog-title"]) {
      const title = root.locator(`#${id}`);
      await expect(title.getByTestId("panel-pictogram")).toHaveCount(1);
      await expect(title.getByTestId("panel-pictogram")).toHaveAttribute("aria-hidden", "true");
      expect(await title.getByTestId("panel-pictogram").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(SIGN);
    }
    await expect(root.getByRole("heading", { name: "Lokasi", exact: true })).toBeVisible();
  });
});

// public-redesign Task 4 (R1.1, R1.7, R1.8, R10.4): the sign board replaces
// the Langit field and the two-house drawing of public-refresh R3 and R4. The
// drawing tests went with the drawing (design.md 10); these check the board,
// the button on its edge, and that the opening has no motion.
test.describe("the sign board of the opening (public-redesign R1)", () => {
  // public-figma-v4 Task 4 replaced the header half of this test ("the header
  // has a navy rule", 4 px `sign`) with the v4 header: a 1 px `card-line`
  // rule and a blue logo box.
  // public-figma-v4 Task 5 replaced the board half ("the board is navy",
  // pictograms of the fact list) with the blue banner whose decorative
  // shapes are hidden from screen readers.
  test("the banner is blue, the header has a thin card-line rule and a blue logo box, and there is no drawing", async ({ page }) => {
    await openCatalog(page);
    const sign = page.locator('[data-theme="public"] [data-testid="hero-sign"]');
    await expect(sign).toBeVisible();
    expect(await sign.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    expect(await hero(page).getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
    const header = page.locator('[data-theme="public"] header').first();
    expect(await header.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("1px");
    expect(await header.evaluate((el) => getComputedStyle(el).borderBottomColor)).toBe(rgb(PUBLIC_THEME_OVERRIDES["card-line"]));
    const logoBox = header.locator('a[href="/"] > span').first();
    expect(await logoBox.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    await expect(page.getByTestId("hero-houses")).toHaveCount(0);
    await expect(page.getByTestId("hero-backdrop")).toHaveCount(0);
    // Every decorative circle of the banner is hidden from screen readers.
    const shapes = sign.locator("span.pointer-events-none");
    expect(await shapes.count()).toBeGreaterThan(0);
    expect(await shapes.evaluateAll((all) => all.every((el) => el.getAttribute("aria-hidden") === "true"))).toBe(true);
  });

  // public-figma-v4 Task 7 (R2.6, Q11) replaced "no element of the opening
  // moves, and the route line is the only scroll motion" and "with reduced
  // motion the route line is still and drawn in full": the route line is
  // gone, so nothing on the catalogue is tied to the scroll, with or without
  // reduced motion, and no route line is left in the page.
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`no element of the opening moves and nothing moves with the scroll, with reduced motion ${reducedMotion} (R1.8, public-figma-v4 R2.6)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await seedAllFactRooms();
      await openCatalog(page);
      // public-figma-v4 Task 5: the count pill replaces the removed button here.
      for (const testId of ["catalog-hero", "hero-sign", "hero-chip-available"]) {
        expect(await page.getByTestId(testId).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
      }
      expect(await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
      await expect(page.getByTestId("status-grid")).toBeVisible();
      await expect(page.locator('[data-testid="route-group"], [data-testid="route-line"], .route-line')).toHaveCount(0);
      const timelines = await page.evaluate(
        () =>
          Array.from(document.querySelectorAll<HTMLElement | SVGElement>("*")).filter(
            (el) => getComputedStyle(el).getPropertyValue("animation-timeline") !== "auto",
          ).length,
      );
      expect(timelines).toBe(0);
    });
  }

  for (const size of SIZES) {
    // public-figma-v4 Task 5 replaced "the accent button sits half on the
    // board edge and covers no text": the banner has no button now; its text
    // stays inside it and the price card sits right of the title from 768 px.
    test(`at ${size.width} px the banner holds its text and no button, with the price card beside the title from 768 px (public-figma-v4 R5.4, R6.4)`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedAllFactRooms();
      await setKostProfile("putra", "termasuk");
      await openCatalog(page);
      const banner = page.getByTestId("hero-sign");
      await expect(banner.locator("a.min-h-12, button")).toHaveCount(0);
      const sign = await banner.boundingBox();
      expect(sign).not.toBeNull();
      if (!sign) return;
      const texts = banner.locator("h1, p");
      for (let i = 0; i < (await texts.count()); i += 1) {
        const box = await texts.nth(i).boundingBox();
        if (!box) continue;
        expect(box.y, `${await texts.nth(i).innerText()} starts inside the banner`).toBeGreaterThanOrEqual(sign.y);
        expect(box.y + box.height, `${await texts.nth(i).innerText()} ends inside the banner`).toBeLessThanOrEqual(sign.y + sign.height);
      }
      const price = page.getByTestId("hero-starting-price");
      if (size.width >= 768) {
        await expect(price).toBeVisible();
        const title = await page.locator("#catalog-hero-title").boundingBox();
        const priceBox = await price.boundingBox();
        expect(title && priceBox).toBeTruthy();
        if (title && priceBox) expect(priceBox.x).toBeGreaterThanOrEqual(title.x + title.width);
      } else {
        await expect(price).toBeHidden();
      }
    });
  }

  // public-figma-v4 Task 8 replaced "the focus of the link on the blue
  // banner is a white 3 px line": below 768 px the banner has no link now
  // (the electricity line and the FAQ link left it), and from 768 px the link
  // of the electricity fact sits on its white card, where the ring is ink.
  test("the focus of the link in the white electricity card of the banner is an ink 3 px line (public-figma-v4 R3.6)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await setKostProfile("putra", "termasuk");
    await openCatalog(page);
    const link = page.locator('[data-theme="public"] [data-testid="hero-electricity-faq-link"]');
    // Reach the link with the keyboard: focus it, step back, and step in.
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const ring = await link.evaluate((el) => ({
      focused: el === document.activeElement && el.matches(":focus-visible"),
      outline: getComputedStyle(el).outlineColor,
      width: getComputedStyle(el).outlineWidth,
    }));
    expect(ring.focused).toBe(true);
    // transition-colors also moves the outline colour, from the link colour
    // to ink; read it once the transition has ended.
    await expect.poll(() => link.evaluate((el) => getComputedStyle(el).outlineColor)).toBe(PUBLIC_INK);
    expect(ring.width).toBe("3px");
  });
});

// public-figma-v4 Task 7 (R8, design.md 6.3) replaced "at W px a room is one
// row with its photo, navy plate, house, and ink price" (public-redesign
// R6.1): the v4 card has the photo on top (phone, tablet) or on the left
// (desktop), a white code plate over the photo, the house in the facts, a
// blue price, and the soft "Lihat kamar" at every width; no route line.
test.describe("room card and filter (public-figma-v4 R8)", () => {
  for (const size of [SIZES[0], SIZES[1], SIZES[3]]) {
    test(`at ${size.width} px a room is one v4 card with its photo, white plate over the photo, house, and blue price`, async ({ page }) => {
      await page.setViewportSize(size);
      await openCatalog(page);
      const card = page.locator('[data-theme="public"] [data-testid="room-card"][data-code="E2E-R-01"]');
      await expect(card).toBeVisible();
      const photo = await card.getByTestId("photo-placeholder").boundingBox();
      const plateBox = await card.getByTestId("card-code").boundingBox();
      const price = await card.getByTestId("card-price").boundingBox();
      const box = await card.boundingBox();
      expect(photo && plateBox && price && box).toBeTruthy();
      if (!photo || !plateBox || !price || !box) return;
      // 180 px high on top below 1024 px; 340 x 260 on the left from 1024 px.
      const desktop = size.width >= 1024;
      expect(Math.round(photo.height)).toBe(desktop ? 260 : 180);
      if (desktop) {
        expect(Math.round(photo.width)).toBe(340);
        expect(price.x).toBeGreaterThanOrEqual(photo.x + photo.width);
      } else {
        expect(price.y).toBeGreaterThanOrEqual(photo.y + photo.height);
      }
      // The plate sits over the photo, at its top right.
      expect(plateBox.x).toBeGreaterThanOrEqual(photo.x);
      expect(plateBox.x + plateBox.width).toBeLessThanOrEqual(photo.x + photo.width + 0.5);
      expect(plateBox.y).toBeGreaterThanOrEqual(photo.y);
      expect(plateBox.y + plateBox.height).toBeLessThanOrEqual(photo.y + photo.height);
      const plate = card.getByTestId("card-code");
      await expect(plate).toHaveText("E2E-R-01");
      expect(await plate.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
        WHITE,
        rgb("#2563EB"),
      ]);
      expect(await plate.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(SIGN);
      await expect(card.getByTestId("card-go")).toBeVisible();
      await expect(card.getByTestId("card-facts")).toContainText("Rumah depan");
      expect(await card.getByTestId("card-price").locator("span").first().evaluate((el) => getComputedStyle(el).color)).toBe(
        rgb("#2563EB"),
      );
      await expect(page.locator('[data-testid="route-line"]')).toHaveCount(0);
    });
  }

  // public-figma-v4 Task 6 replaced "the selected filter segment and the
  // apply button are ink, not accent": the "Cari kamar" button is blue from
  // 768 px, and each select row has the control-line edge (R3.4, R7.4).
  test("the 'Cari kamar' button is blue at 1280 px and every select row has the control-line edge, never accent", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openCatalog(page);
    const form = page.locator('[data-theme="public"]').getByTestId("room-filter-form");
    await expect(form).toBeVisible();
    const apply = form.getByRole("button", { name: "Cari kamar" });
    expect(await apply.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    expect(await apply.evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
    const rows = form.locator("div:has(> span > select)");
    await expect(rows).toHaveCount(3);
    for (const row of await rows.all()) {
      expect(await row.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(rgb(PUBLIC_THEME_OVERRIDES["control-line"]));
      expect(await row.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(PUBLIC_ACCENT);
    }
  });
});

test.describe("one accent button per screen (R2.2, R2.3)", () => {
  for (const size of SIZES) {
    test(`catalogue / at ${size.width}x${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedAllFactRooms();
      await seedRoom("E2E-R-03", { status: "occupied", houseLocation: "back" });
      await setKostProfile("putri", "termasuk");
      await openCatalog(page);
      const result = await accentButtonsPerScreen(page);
      expect(result.max, `accent buttons on one screen: ${result.labels.join(" | ")}`).toBeLessThanOrEqual(1);
    });
  }

  for (const size of SIZES) {
    test(`room page /kamar/E2E-R-01 at ${size.width}x${size.height} (R5.1)`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedAllFactRooms();
      await setKostProfile("putra", "termasuk");
      const response = await page.goto("/kamar/E2E-R-01");
      expect(response?.status()).toBe(200);
      await expect(page.getByTestId("whatsapp-button").first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const result = await accentButtonsPerScreen(page);
      expect(result.max, `accent buttons on one screen: ${result.labels.join(" | ")}`).toBeLessThanOrEqual(1);
    });
  }

  for (const size of SIZES) {
    test(`costs and rules /biaya-dan-aturan at ${size.width}x${size.height} (R5.2)`, async ({ page }) => {
      await page.setViewportSize(size);
      await seedFaqEntries();
      const response = await page.goto("/biaya-dan-aturan");
      expect(response?.status()).toBe(200);
      await expect(page.locator("#tanya-pengelola")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const result = await accentButtonsPerScreen(page);
      expect(result.max, `accent buttons on one screen: ${result.labels.join(" | ")}`).toBeLessThanOrEqual(1);
    });
  }

  // public-figma-v4 Task 15 (Figma 66:167; design.md 9.2 (b), (f)) replaced
  // "the label sits on the navy board" and "the yellow Tanya pengelola": the
  // label is ink-3 in a heading block without a ground, and the button blue.
  test("on /biaya-dan-aturan the label sits in the heading block and the bottom block is a white card with the blue button (R2.3, R5.2; public-figma-v4 Task 15)", async ({
    page,
  }) => {
    await seedFaqEntries();
    await page.goto("/biaya-dan-aturan");
    // Read colours only once the streamed part sits inside the public wrapper:
    // React first parks streamed HTML in a hidden node outside it, where the
    // panel values apply (public-redesign Task 1, log-1697).
    const publicWrapper = page.locator('[data-theme="public"]');
    // PD8: a comma instead of the middle dot.
    const label = publicWrapper.getByText(/^Informasi umum, /);
    await expect(label).toBeVisible();
    await expect(publicWrapper.getByText(/^Informasi umum · /)).toHaveCount(0);
    expect(await label.evaluate((el) => getComputedStyle(el).color)).toBe(rgb("#5A6A80"));
    await expect(publicWrapper.getByTestId("faq-sign-board")).toHaveCount(0);
    expect(await publicWrapper.getByTestId("faq-heading").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
      "rgba(0, 0, 0, 0)",
    );
    const block = publicWrapper.locator("#tanya-pengelola");
    await expect(block).toBeVisible();
    expect(await block.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    const ask = block.getByRole("link", { name: "Tanya pengelola" });
    expect(await ask.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    const rooms = block.getByRole("link", { name: "Lihat semua kamar" });
    expect(await rooms.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
  });

  // public-figma-v4 Task 11 (R14.4, R14.5) replaced "the room page keeps the
  // accent for the WhatsApp button only": the WhatsApp button is the one blue
  // fill, on the white bar, with the price in blue.
  test("the room page has the blue WhatsApp button as its one fill, on a white bar with a blue price (public-figma-v4 R14.4)", async ({
    page,
  }) => {
    await page.goto("/kamar/E2E-R-01");
    const button = page.getByTestId("whatsapp-button").first();
    await expect(button).toBeVisible();
    await expect.poll(() => button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
    expect(await button.evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
    const publicWrapper = page.locator('[data-theme="public"]');
    expect(await publicWrapper.getByTestId("room-sheet").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
    expect(await publicWrapper.getByTestId("whatsapp-bar").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
    expect(await publicWrapper.getByTestId("whatsapp-bar").locator("p").first().evaluate((el) => getComputedStyle(el).color)).toBe(
      rgb("#2563EB"),
    );
    // No accent fill and no navy board on the page.
    expect(
      await page.evaluate(
        (accent) => Array.from(document.querySelectorAll("main *")).filter((el) => getComputedStyle(el).backgroundColor === accent).length,
        PUBLIC_ACCENT,
      ),
    ).toBe(0);
    await expect(publicWrapper.getByTestId("room-sign-board")).toHaveCount(0);
    const check = publicWrapper.getByTestId("facility").first().locator("svg");
    await expect(publicWrapper.getByTestId("facility").first()).toBeVisible();
    expect(await check.evaluate((el) => getComputedStyle(el).color)).toBe(rgb("#2563EB"));
  });

  // public-figma-v4 Task 10 (FV12) replaced "…; the ask block is a white card
  // with one accent button": the ask block is gone from /, and the phone
  // bottom bar holds "Tanya pengelola" as the blue fill with white text.
  test("the header logo and header buttons are not accent; the phone bottom bar holds one blue Tanya pengelola", async ({
    page,
  }) => {
    await openCatalog(page);
    const header = page.locator("header");
    const accentInHeader = await header.evaluate(
      (el, accent) =>
        Array.from(el.querySelectorAll<HTMLElement>("*")).filter((node) => getComputedStyle(node).backgroundColor === accent)
          .length,
      PUBLIC_ACCENT,
    );
    expect(accentInHeader).toBe(0);
    // public-figma-v4 R4.1: the phone header has the chatbot icon instead of
    // the WhatsApp link; "Tanya pengelola" shows from 768 px.
    await expect(page.getByTestId("header-chatbot-icon")).toBeVisible();
    await expect(page.getByTestId("header-whatsapp-link")).toBeHidden();

    await expect(page.locator('[data-theme="public"] #tanya-pengelola')).toHaveCount(0);
    const bar = page.locator('[data-theme="public"] [data-testid="home-bottom-bar"]');
    await expect(bar).toBeVisible();
    expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
    const askLink = bar.getByRole("link", { name: "Tanya pengelola" });
    await expect(askLink).toHaveCount(1);
    expect(await askLink.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color])).toEqual([
      rgb("#2563EB"),
      WHITE,
    ]);
  });
});

// public-figma-v4 Task 10 (FV12) replaced "the catalogue ask button from 1024
// px (R2.2a)", where the catalogue's "Tanya pengelola" was outlined on white:
// from 768 px / has no ask block and no bottom bar, and the header holds the
// outlined "Tanya pengelola" (public-figma-v4 R4); /biaya-dan-aturan has the
// blue button since Task 15.
test.describe("the catalogue ask link from 768 px (public-figma-v4 Task 10)", () => {
  for (const size of [SIZES[1], SIZES[2], SIZES[3], SIZES[4]]) {
    test(`at ${size.width} px there is no ask block and no bottom bar; the header holds the outlined Tanya pengelola`, async ({ page }) => {
      await page.setViewportSize(size);
      await openCatalog(page);
      await expect(page.locator('[data-theme="public"] #tanya-pengelola')).toHaveCount(0);
      await expect(page.getByTestId("home-bottom-bar")).toBeHidden();
      const askLink = page.getByRole("banner").getByTestId("header-whatsapp-link");
      await expect(askLink).toBeVisible();
      const look = await askLink.evaluate((el) => {
        const style = getComputedStyle(el);
        return { background: style.backgroundColor, color: style.color, border: style.borderTopColor };
      });
      expect(look).toEqual({ background: WHITE, color: rgb("#2563EB"), border: rgb("#2563EB") });
    });
  }

  // public-figma-v4 Task 15 (Figma 66:417; design.md 9.2 (f)) replaced "it
  // keeps the accent": the FAQ "Tanya pengelola" is the blue Biru button.
  test("on /biaya-dan-aturan at 1280 px it is the blue Biru button (public-figma-v4 Task 15)", async ({ page }) => {
    await seedFaqEntries();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/biaya-dan-aturan");
    const askLink = page.locator('[data-theme="public"] #tanya-pengelola').getByRole("link", { name: "Tanya pengelola" });
    await expect(askLink).toBeVisible();
    expect(await askLink.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(rgb("#2563EB"));
  });
});

test.describe("chat widget (R2.2, R2.3, R5.3)", () => {
  for (const size of [SIZES[0], SIZES[1], SIZES[3]]) {
    // public-figma-v4 Task 12 (R15.1, R15.5, R15.9, R15.13; design.md 6.6
    // [asumsi Task 12]) replaced "the launcher is navy with a white edge, the
    // header is a navy sign, … the send button is ink" (public-redesign R9).
    test(`at ${size.width} px the launcher is outlined and turns navy when open, the header is blue, the open panel has no accent fill, and the send button is soft when empty and blue with text (public-figma-v4 R15)`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await openCatalog(page);
      const launcher = page.getByTestId("chat-widget-toggle");
      await expect(launcher).toBeVisible();
      const look = (el: Element) => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          color: style.color,
          borderWidth: style.borderTopWidth,
          borderColor: style.borderTopColor,
          boxShadow: style.boxShadow,
          size: [Math.round(el.getBoundingClientRect().height)],
        };
      };
      await expect.poll(() => launcher.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(WHITE);
      const closed = await launcher.evaluate(look);
      expect(closed.color).toBe(BLUE);
      // 1.5 px is drawn as 1 px at a device pixel ratio of 1.
      expect(["1px", "1.5px"]).toContain(closed.borderWidth);
      expect(closed.borderColor).toBe(BLUE);
      expect(closed.boxShadow).not.toBe("none");
      expect(closed.size).toEqual([56]);

      await launcher.click();
      await expect.poll(() => launcher.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(NAVY);
      expect(await launcher.evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
      const panel = page.getByTestId("chat-widget-panel");
      await expect(panel).toBeVisible();
      // The open panel counts as one screen (R2.2).
      const accents = await panel.evaluate((root, accent) => {
        const found: string[] = [];
        for (const el of Array.from(root.querySelectorAll<HTMLElement>("a, button"))) {
          const box = el.getBoundingClientRect();
          if (box.width === 0 || box.height === 0) continue;
          if (getComputedStyle(el).backgroundColor === accent) found.push(el.getAttribute("aria-label") ?? el.innerText.trim());
        }
        return found;
      }, PUBLIC_ACCENT);
      expect(accents).toEqual([]);
      // R15.9 (Q9): soft while empty, blue with text, 48 px round.
      const submit = panel.getByTestId("chat-submit");
      await expect.poll(() => submit.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLUE_SOFT);
      expect(await submit.evaluate((el) => [getComputedStyle(el).color, Math.round(el.getBoundingClientRect().width)])).toEqual([
        BLUE_STRONG,
        48,
      ]);
      await panel.getByTestId("chat-input").fill("Ada kamar kosong?");
      await expect.poll(() => submit.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLUE);
      expect(await submit.evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
      await panel.getByTestId("chat-input").fill("");

      // R15.1, R15.5: the header is blue with a white title, a white
      // underlined "Chat pengelola" link, and a white 44 px close button.
      const header = panel.getByTestId("chat-widget-header");
      expect(await header.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLUE);
      expect(await panel.locator("h2").evaluate((el) => getComputedStyle(el).color)).toBe(WHITE);
      const managerLink = header.getByTestId("chat-manager-link");
      await expect(managerLink).toHaveCount(1);
      expect(
        await managerLink.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine]),
      ).toEqual([WHITE, "underline"]);
      const close = header.getByTestId("chat-widget-close");
      const closeStyle = await close.evaluate((el) => ({
        color: getComputedStyle(el).color,
        width: el.getBoundingClientRect().width,
        height: el.getBoundingClientRect().height,
      }));
      expect(closeStyle).toEqual({ color: WHITE, width: 44, height: 44 });

      // R9.5: the privacy "Info" stays ink and underlined.
      const info = panel.getByTestId("chat-privacy-notice").locator("summary span").last();
      expect(await info.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine])).toEqual([
        PUBLIC_INK,
        "underline",
      ]);

      // Size: full screen below 768 px, 380 px wide from 768 px (R9.1).
      const panelBox = await panel.boundingBox();
      if (size.width < 768) {
        expect(Math.round(panelBox?.width ?? 0)).toBe(size.width);
        expect(Math.round(panelBox?.height ?? 0)).toBe(size.height);
      } else {
        expect(Math.round(panelBox?.width ?? 0)).toBe(380);
      }
    });
  }
});
