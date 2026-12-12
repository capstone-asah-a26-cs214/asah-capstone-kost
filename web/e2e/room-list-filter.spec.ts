import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, seedRoom } from "./helpers";
import { expectPhoneReady, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 8 (R10.1 to R10.11, R4.6; [turunan PF22]): the room
// list /pengelola/kamar with its status chips, against the standalone build
// and the emulators. Made-up rooms CONTOH-0x only.

test.beforeEach(async () => {
  await clearFirestore();
  // Catalogue: 3 available, 2 occupied, no unconfirmed. Plus an active
  // draft of each status and an inactive room, which are never filtered.
  await seedRoom("CONTOH-01", { status: "available" });
  await seedRoom("CONTOH-02", { status: "occupied" });
  await seedRoom("CONTOH-03", { status: "available" });
  await seedRoom("CONTOH-04", { status: "occupied" });
  await seedRoom("CONTOH-05", { status: "available" });
  await seedRoom("CONTOH-06", { status: "unconfirmed", verificationStatus: "draft" });
  await seedRoom("CONTOH-07", { status: "available", verificationStatus: "draft" });
  await seedRoom("CONTOH-08", { status: "occupied", isActive: false });
});

const chips = (page: Page) => page.getByTestId("room-list-chip");
// The list arrives streamed and hidden until React reveals it; read it once
// it shows.
async function catalogCodes(page: Page): Promise<(string | null)[]> {
  const list = page.getByRole("list", { name: "Daftar kamar" });
  await expect(list.getByTestId("room-row").first()).toBeVisible();
  return list.getByTestId("room-row").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code")));
}
const hiddenCodes = (page: Page) =>
  page
    .getByTestId("hidden-rooms")
    .getByTestId("room-row")
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code")));

test.describe("the status chips of the room list (panel-figma-v4 R10)", () => {
  test("are links with the number of catalogue rooms per status, and filter the catalogue rooms only (R10.2, R10.3, R10.5, R10.6)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    await expect(page.getByTestId("catalog-count")).toHaveText("5 kamar di katalog.");
    await expect(chips(page)).toHaveText(["Semua 5", "Tersedia 3", "Terisi 2", "Belum terkonfirmasi 0"]);
    expect(await chips(page).evaluateAll((items) => items.map((item) => item.getAttribute("href")))).toEqual([
      "/pengelola/kamar",
      "/pengelola/kamar?status=tersedia",
      "/pengelola/kamar?status=terisi",
      "/pengelola/kamar?status=belum",
    ]);
    // "Semua" is the current chip, in the Lembut look (Q1).
    const current = page.locator('[data-testid="room-list-chip"][aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveAttribute("data-status", "all");
    expect(await current.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(232, 239, 254)");
    expect(await catalogCodes(page)).toEqual(["CONTOH-01", "CONTOH-02", "CONTOH-03", "CONTOH-04", "CONTOH-05"]);

    await chips(page).filter({ hasText: "Terisi" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\?status=terisi$/);
    await expect(page.locator('[data-testid="room-list-chip"][aria-current="page"]')).toHaveAttribute("data-status", "occupied");
    await expect.poll(() => catalogCodes(page)).toEqual(["CONTOH-02", "CONTOH-04"]);
    // The numbers stay those of the whole catalogue.
    await expect(chips(page)).toHaveText(["Semua 5", "Tersedia 3", "Terisi 2", "Belum terkonfirmasi 0"]);
    // Drafts and the inactive room stay behind the one button, unfiltered.
    await expect(page.getByTestId("hidden-rooms-toggle")).toHaveText("Tampilkan kamar nonaktif (3)");
    await page.getByTestId("hidden-rooms-toggle").click();
    expect(await hiddenCodes(page)).toEqual(["CONTOH-06", "CONTOH-07", "CONTOH-08"]);
    await expect(page.getByTestId("draft-rooms").getByRole("heading", { name: "Kamar draf" })).toBeVisible();
    await expectPhoneReady(page);
  });

  test("says when the filter has no room, with a link to every room (R10.8)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar?status=belum");
    const empty = page.getByTestId("room-list-filter-empty");
    await expect(empty).toContainText("Tidak ada kamar katalog berstatus belum terkonfirmasi.");
    await expect(page.getByRole("list", { name: "Daftar kamar" })).toHaveCount(0);
    await expect(page.getByText("Belum ada kamar di katalog.")).toHaveCount(0);
    await expect(page.getByTestId("hidden-rooms-toggle")).toHaveText("Tampilkan kamar nonaktif (3)");
    await empty.getByRole("link", { name: "Lihat semua kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar$/);
    await expect.poll(() => catalogCodes(page)).toHaveLength(5);
  });

  for (const query of ["?status=apa", "?status=", "?status=Tersedia", "?status=tersedia&status=terisi"]) {
    test(`reads ${query} as Semua (R10.3)`, async ({ page, context }) => {
      await signInAsManager(context);
      await page.goto(`/pengelola/kamar${query}`);
      await expect(page.locator('[data-testid="room-list-chip"][aria-current="page"]')).toHaveAttribute("data-status", "all");
      expect(await catalogCodes(page)).toHaveLength(5);
    });
  }

  test("keeps each row's one link apart from its status segment, and never prefetches it (R10.7)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    const row = page.locator('[data-testid="room-row"][data-code="CONTOH-01"]');
    const link = row.getByTestId("room-row-link");
    await expect(link).toHaveAttribute("href", "/pengelola/kamar/CONTOH-01");
    await expect(row.getByRole("link")).toHaveCount(1);
    await expect(link.locator("button, input, [role=radio], a")).toHaveCount(0);
    await expect(row.getByRole("radiogroup", { name: "Status kamar CONTOH-01" })).toBeVisible();
    await expect(row).toContainText("Standar · AC · depan");
    await link.click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/CONTOH-01$/);
  });

  // K20, T13-2 ([turunan PF27]): the content is 704 px wide at 1024 px, too
  // narrow for the columns, so the rows are cards below 1200 px. The columns
  // squeezed the code to one letter per line, and the price lay over the
  // status segment, before.
  for (const width of [1024, 1100, 1152, 1200]) {
    test(`keeps every code on one line and the price off the status segment at ${width} px (T13-2)`, async ({ page, context }) => {
      await seedRoom("CONTOH-01", { status: "available", monthlyPrice: 1234567 });
      await signInAsManager(context);
      await page.setViewportSize({ width, height: 768 });
      await page.goto("/pengelola/kamar");
      await page.getByTestId("hidden-rooms-toggle").click();
      await expect(page.getByTestId("room-row")).toHaveCount(8);
      await expect(page.locator('[data-testid="room-row"][data-code="CONTOH-08"]')).toBeVisible();
      await expect(page.getByTestId("room-list-columns")).toBeVisible({ visible: width >= 1200 });
      await page.evaluate(() => document.fonts.ready);
      const rows = await page.getByTestId("room-row").evaluateAll((elements) =>
        elements.map((row) => {
          const box = row.getBoundingClientRect();
          const textBoxes = (element: Element) => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return Array.from(range.getClientRects());
          };
          const find = (id: string) => row.querySelector(`[data-testid="${id}"]`)!;
          const code = Array.from(row.querySelectorAll("a span")).find((span) => span.textContent === row.getAttribute("data-code"))!;
          const status = find("room-row-status").getBoundingClientRect();
          const prices = textBoxes(find("room-price"));
          return {
            code: row.getAttribute("data-code"),
            codeLines: new Set(textBoxes(code).map((line) => Math.round(line.top))).size,
            priceOverStatus: prices.some(
              (line) => line.right > status.left && line.left < status.right && line.bottom > status.top && line.top < status.bottom,
            ),
            outside: Array.from(row.querySelectorAll("p, span, button"))
              .flatMap(textBoxes)
              .filter((line) => line.width > 0 && (line.left < box.left || line.right > box.right + 0.5)).length,
            height: box.height,
          };
        }),
      );
      for (const row of rows) {
        expect(row, `${row.code} at ${width} px`).toMatchObject({ codeLines: 1, priceOverStatus: false, outside: 0 });
        // The broken rows were 354 px high; the card of a draft, the tallest,
        // is about 223 px.
        expect(row.height, `${row.code} at ${width} px`).toBeLessThan(240);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }

  test("lays the rows out as columns with a title row from 1200 px, without sideways scrolling (R10.1, R16)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/pengelola/kamar");
    const columns = page.getByTestId("room-list-columns");
    await expect(columns).toBeVisible();
    await expect(columns).toHaveAttribute("aria-hidden", "true");
    const row = page.locator('[data-testid="room-row"][data-code="CONTOH-01"]');
    const linkBox = await row.getByTestId("room-row-link").boundingBox();
    const statusBox = await row.getByTestId("room-row-status").boundingBox();
    const timeBox = await row.getByTestId("status-time").boundingBox();
    // One line: the status sits right of the link, the time right of the status.
    expect(linkBox && statusBox && timeBox).toBeTruthy();
    expect(statusBox!.x).toBeGreaterThan(linkBox!.x + linkBox!.width - 1);
    expect(timeBox!.x).toBeGreaterThan(statusBox!.x + statusBox!.width - 1);
    expect(Math.round(statusBox!.width)).toBe(304);
    await expect(page.getByRole("link", { name: "Tambah kamar" })).toHaveText("Tambah kamar", { useInnerText: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize({ width: 360, height: 780 });
    await expect(columns).toBeHidden();
    await expect(page.getByRole("link", { name: "Tambah kamar" })).toHaveText("Tambah", { useInnerText: true });
    await expectPhoneReady(page);
  });
});

// R10.4 and R11.13 ([turunan PF22]): the filter needs no script in the
// browser. The panel content is streamed behind Suspense (room-management
// R1.7), which a browser without JavaScript never reveals, and signing in
// needs JavaScript as well; so the proof is the server HTML itself: the
// chips are plain GET links, the server has already filtered the rows, and
// the status segments are sent disabled.
test.describe("the room list in the server HTML (panel-figma-v4 R10.4, R11.13)", () => {
  test("filters on the server through plain links, and sends the status segments disabled", async ({ context, request }) => {
    const account = await signInAsManager(context);
    const html = await (
      await request.get("/pengelola/kamar?status=tersedia", { headers: { cookie: `__session=${account.sessionCookie}` } })
    ).text();
    const chipLinks = [...html.matchAll(/<a[^>]*data-testid="room-list-chip"[^>]*>/g)].map(([tag]) => tag);
    expect(chipLinks).toHaveLength(4);
    for (const tag of chipLinks) expect(tag).toMatch(/href="\/pengelola\/kamar(\?status=(tersedia|terisi|belum))?"/);
    expect(chipLinks.filter((tag) => tag.includes('aria-current="page"'))).toEqual([
      expect.stringContaining('data-status="available"'),
    ]);
    // The available catalogue rooms and the unfiltered hidden rooms; never
    // the occupied catalogue rooms. React may send parts of the streamed list
    // out of order, so the codes are compared sorted.
    const rows = [...html.matchAll(/data-testid="room-row" data-code="([^"]+)"/g)].map(([, code]) => code);
    expect(rows.sort()).toEqual(["CONTOH-01", "CONTOH-03", "CONTOH-05", "CONTOH-06", "CONTOH-07", "CONTOH-08"]);
    // Five active rooms with a segment of three options, all disabled; the
    // inactive CONTOH-08 has its pill.
    const radios = [...html.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([tag]) => tag);
    expect(radios).toHaveLength(15);
    for (const radio of radios) expect(radio).toMatch(/\sdisabled=""/);
  });
});
