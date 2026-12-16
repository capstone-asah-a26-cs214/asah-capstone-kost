import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth } from "./panel-helpers";

test("the mobile chat button stays fully on screen at the same size beside search, after scrolling and back at the top", async ({ page }) => {
  await clearFirestore();
  await seedRoom("UJI-SEARCH", { status: "available" });
  await page.goto("/");
  const card = page.getByTestId("catalog-search-card");
  const launcher = page.getByTestId("chat-widget-toggle");
  await expect(card.getByLabel("Kebutuhan kamar")).toBeEnabled();
  await expect(launcher).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  for (const width of [320, 360, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const checkLauncher = async () => {
      await expect(launcher).toBeInViewport({ ratio: 1 });
      await expect.poll(() => launcher.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const bar = document.querySelector('[data-sticky-bar]')?.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return {
          width: rect.width,
          height: rect.height,
          right: window.innerWidth - rect.right,
          gap: Math.round((bar?.height ? bar.top : window.innerHeight) - rect.bottom),
          clickable: el.contains(hit),
        };
      }), { message: `launcher at ${width}px` }).toEqual({
        width: 56, height: 56, right: 16, gap: width < 768 ? 12 : 16, clickable: true,
      });
    };
    await expect(card).toBeInViewport();
    await checkLauncher();
    const controls = card.locator("input:visible, button:visible, select:visible, summary:visible");
    const edges = await controls.evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().right));
    expect(Math.max(...edges)).toBeLessThan(width - 16 - 56);
    await page.getByTestId("site-location").scrollIntoViewIfNeeded();
    await expect(card).not.toBeInViewport();
    await checkLauncher();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(card).toBeInViewport();
    await checkLauncher();
  }
});

test("shows both search methods, fills the example without sending, and sends only one request on Enter", async ({ page }) => {
  await clearFirestore();
  await seedRoom("UJI-SEARCH", { status: "available" });
  const sent: string[] = [];
  let release!: () => void;
  const responseReady = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/parse-room-query", async (route) => {
    sent.push(route.request().postDataJSON().query);
    await responseReady;
    await route.fulfill({ json: { data: {
      status: "parsed", ac: true, bathroom: "inside", price_limit: null, operator: null, available_only: false,
    } } });
  });
  await page.goto("/");
  const card = page.getByTestId("catalog-search-card");
  const field = card.getByLabel("Kebutuhan kamar");
  const example = card.getByRole("button", { name: "AC, kamar mandi dalam" });
  const submit = card.getByRole("button", { name: "Cari", exact: true });
  for (const width of [360, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(field).toBeEnabled();
    await expect(field).toBeVisible();
    await expect(card.locator("form")).toHaveCount(2);
    if (width < 768) {
      await expect(card.getByTestId("mobile-filter-toggle")).toBeVisible();
      await expect(card.getByTestId("room-filter-form")).toBeHidden();
    } else {
      await expect(card.getByTestId("room-filter-form")).toBeVisible();
    }
    for (const el of [field, example, submit]) {
      expect((await el.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const launcher = page.getByTestId("chat-widget-toggle");
    await expect(launcher).toBeVisible();
    await expect.poll(async () => {
      const chat = await launcher.boundingBox();
      const rightEdges = await card.locator("button:visible, select:visible").evaluateAll(
        (nodes) => nodes.map((node) => node.getBoundingClientRect().right),
      );
      return chat !== null && rightEdges.every((right) => right <= chat.x);
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  expect(await field.getAttribute("name")).toBeNull();
  for (const invalid of ["", "x".repeat(201)]) {
    await field.fill(invalid);
    await submit.click();
    await expect(card.getByRole("alert")).toContainText("1–200");
  }
  await example.click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("AC, kamar mandi dalam");
  await expect(card.getByRole("alert")).toHaveCount(0);
  expect(sent).toEqual([]);
  try {
    await field.press("Enter");
    await expect(card.getByRole("status")).toHaveText("Memahami pencarian…");
    await expect(submit).toBeDisabled();
    await expect(example).toBeDisabled();
    await expect.poll(() => sent).toEqual(["AC, kamar mandi dalam"]);
  } finally {
    release();
  }
  await expect(page).toHaveURL(/\/\?ac=ya&kmd=1#kamar$/);
  await expect(page.getByTestId("catalog-criteria")).toHaveText("AC · Kamar mandi dalam · Semua status");
  expect(sent).toHaveLength(1);
});

test("interprets private-bathroom budgets without exposing the search and keeps GET filters on ambiguity or outage", async ({
  page,
}) => {
  await clearFirestore();
  for (const [code, monthlyPrice] of [["UJI-A", 975_000], ["UJI-B", 1_000_000], ["UJI-C", 850_000]] as const) {
    await seedRoom(code, {
      status: "available", monthlyPrice, facilities: ["private_bathroom"], hasAc: true,
      verificationStatus: code === "UJI-C" ? "draft" : "verified",
    });
  }
  await seedRoom("UJI-D", { status: "available", facilities: ["bed"] });
  const bodies: string[] = [];
  let offline = false;
  const server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (chunk) => parts.push(chunk));
    req.on("end", () => {
      if (req.url !== "/parse-room-query" || req.method !== "POST") {
        res.writeHead(404).end();
        return;
      }
      const body = Buffer.concat(parts).toString("utf8");
      bodies.push(body);
      const { query } = JSON.parse(body);
      res.writeHead(offline ? 503 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(query.includes("atau") ? {
        status: "ambiguous", ac: null, bathroom: null, price_limit: null, operator: null, available_only: false,
      } : {
        status: "parsed", ac: null, bathroom: "inside", price_limit: 1_000_000,
        operator: query.includes("maksimal") ? "lte" : "lt", available_only: false,
      }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(ML_STANDIN_PORT, "127.0.0.1", resolve);
  });
  try {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const input = page.getByLabel("Kebutuhan kamar");
    const submit = page.getByRole("button", { name: "Cari", exact: true });
    await expect(input).toBeEnabled();
    await input.fill("contoh@example.test");
    await submit.click();
    await expect(page.getByText(/Tulis kebutuhan kamar/)).toBeVisible();
    expect(bodies).toHaveLength(0);
    const query = "kamar toilet dalam di bawah 1 juta";
    await input.fill(query);
    await submit.click();
    await expect(page).toHaveURL(/\/?\?kmd=1&harga=1000000&batas=lt#kamar$/);
    await expect(page.getByTestId("catalog-criteria")).toContainText("Kamar mandi dalam · Di bawah Rp1.000.000/bulan");
    const cards = page.getByTestId("room-list").getByTestId("room-card");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute("data-code", "UJI-A");
    expect(bodies).toEqual([JSON.stringify({ query })]);
    await expectFitsPhoneWidth(page);
    await input.fill("AC atau non AC");
    await submit.click();
    await expect(page.getByText(/Perjelas pilihan/)).toBeVisible();
    await expect(cards).toHaveCount(1);
    await page.setViewportSize({ width: 1280, height: 800 });
    await input.fill("kamar toilet dalam maksimal 1 juta");
    await submit.click();
    await expect(page).toHaveURL(/batas=lte#kamar$/);
    await expect(cards).toHaveCount(2);
    await expect(page.getByTestId("catalog-criteria")).toContainText("Maksimal Rp1.000.000/bulan");
    offline = true;
    await input.fill("kamar AC");
    await submit.click();
    await expect(page.getByText(/Pencarian dengan kalimat belum tersedia/)).toBeVisible();
    await expect(cards).toHaveCount(2);
    const form = page.getByTestId("room-filter-form");
    await form.getByLabel("Pendingin").selectOption("tidak");
    await form.getByRole("button", { name: "Cari kamar" }).click();
    await expect(page.getByTestId("filter-empty")).toBeVisible();
    expect(page.url()).toContain("harga=1000000");
    await page.getByRole("link", { name: "Hapus batas harga" }).click();
    await expect(page).toHaveURL(/ac=tidak&kmd=1#kamar$/);
    expect(page.url()).not.toMatch(/toilet|harga=|query=/);
    expect((await db().collection("chatAnswers").get()).empty).toBe(true);
    expect((await db().collection("chatEvents").get()).empty).toBe(true);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
