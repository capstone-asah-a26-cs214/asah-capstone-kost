import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth } from "./panel-helpers";

test("the collapsed sentence search leaves no submit button box over the catalogue", async ({ page }) => {
  await clearFirestore();
  await seedRoom("UJI-FOLD", { status: "available" });
  await page.setViewportSize({ width: 768, height: 800 });
  await page.goto("/");
  const toggle = page.getByText("Cari dengan kalimat", { exact: true });
  const button = page.getByText("Terapkan kalimat", { exact: true });
  await expect(toggle).toBeVisible();
  const width = () => button.evaluate((element) => element.getBoundingClientRect().width);
  expect(await width()).toBe(0);
  await toggle.click();
  await expect(button).toBeEnabled();
  expect(await width()).toBeGreaterThan(0);
  await toggle.click();
  expect(await width()).toBe(0);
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
    const open = page.getByText("Cari dengan kalimat", { exact: true });
    const input = page.getByLabel("Kebutuhan kamar");
    const submit = page.getByRole("button", { name: "Terapkan kalimat" });
    await open.click();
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
    await open.click();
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
    await open.click();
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
