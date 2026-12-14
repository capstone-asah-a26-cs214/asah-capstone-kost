import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";

// price-prediction Tahap 2 E2E (keputusan pemilik repo 2 Desember 2026):
// - /pengelola/profil-kost requires manager session (307 without cookie).
// - Incomplete data shows "Data kamar belum cukup untuk perkiraan" with 0 calls to kost-ml.
// - Complete room + profile shows range, official price, position, disclaimer, and Simulasi badge.
// - What-if simulation calls POST /predict-price, updates delta + note, and writes 0 changes to Firestore.
// - New facility key ("Air panas") appears in both edit form and public /kamar/[code].
// - Public pages / and /kamar/[code] show ZERO price-prediction UI/text.
// - kost-ml down degrades cleanly to "Perkiraan harga pasar sedang tidak tersedia." while editing still works.

const REAL_CODE = "E2E-PRC-1";
const SIM_CODE = "E2E-PRC-SIM";

type SeenPredict = { method: string; url: string; body: Record<string, unknown> | null };
let server: Server | null = null;
const seenPredicts: SeenPredict[] = [];

async function startPredictStandIn(): Promise<void> {
  server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      } catch {
        parsed = null;
      }
      if (request.url === "/predict-price" && request.method === "POST") {
        seenPredicts.push({ method: request.method, url: request.url, body: parsed });
        const facilities = (parsed?.facilities ?? {}) as Record<string, number>;
        const hasAc = facilities.fac_room_ac === 1;
        const hasHotWater = facilities.fac_bath_air_panas === 1;
        const base = 902_345 + (hasAc ? 350_000 : 0) + (hasHotWater ? 150_000 : 0);
        const lower = Math.round(base * (1 - 0.171));
        const upper = Math.round(base * (1 + 0.171));
        response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(
          JSON.stringify({
            predicted_price: base,
            lower_bound: lower,
            upper_bound: upper,
            cv_mape_pct: 17.1,
            model_version: "4.0.0",
            resolved_subdistrict: "Rungkut",
            assumed_absent_features: ["fac_room_tv"],
          }),
        );
        return;
      }
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.listen(ML_STANDIN_PORT, "127.0.0.1", () => resolve());
  });
}

async function stopPredictStandIn(): Promise<void> {
  if (!server) return;
  const closing = server;
  server = null;
  closing.closeAllConnections();
  await new Promise<void>((resolve) => closing.close(() => resolve()));
}

test.beforeEach(async () => {
  await clearFirestore();
  seenPredicts.length = 0;
  await seedRoom(REAL_CODE, {
    monthlyPrice: 950_000,
    hasAc: false,
    facilities: ["bed", "wardrobe"],
    otherFacilities: [],
    dataSource: "manager",
    statusSource: "manager",
  });
  await seedRoom(SIM_CODE, {
    monthlyPrice: 1_100_000,
    roomLengthM: 3,
    roomWidthM: 4,
    hasAc: true,
    facilities: ["bed", "private_bathroom"],
    otherFacilities: [],
    dataSource: "simulated",
    statusSource: "simulated",
  });
});

test.afterEach(async () => {
  await stopPredictStandIn();
});

test("previews the agreed start without saving on edit or using ML (Q6A)", async ({ page, context }) => {
  await signInAsManager(context);
  const profile = db().doc("siteSettings/kostProfile");
  await page.goto("/pengelola/profil-kost");
  const date = page.getByLabel(/Tanggal mulai data resmi/);
  const preview = page.getByTestId("official-preview");
  await expect(date).toHaveValue("");
  await expect(date).toHaveAccessibleDescription(/sepakati tanggal mulai bersama pemilik/);
  await expect(preview).toBeEmpty();
  await page.getByLabel("Putri").check();
  await date.fill("2099-01-01");
  await page.getByRole("button", { name: "Simpan profil kost" }).click();
  await expect(date).toHaveAttribute("aria-invalid", "true");
  await expect(date).toHaveAccessibleDescription(/tidak boleh lebih lambat/);
  await expect(preview).toBeEmpty();
  await date.fill("2024-02-01");
  await expect(preview).toContainText("28 Maret 2024 (WIB)");
  await expectFitsPhoneWidth(page);
  await expectTouchTargets(page);
  expect((await profile.get()).exists).toBe(false);
  await page.getByRole("button", { name: "Simpan profil kost" }).click();
  await expect(page.getByText("Profil kost tersimpan.")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  await expect(date).toHaveValue("2024-02-01");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  await date.fill("");
  await expect(preview).toBeEmpty();
  expect((await profile.get()).data()?.officialDataFrom).toBe("2024-02-01");
  await page.getByRole("button", { name: "Simpan profil kost" }).click();
  await expect(page.getByText("Profil kost tersimpan.")).toBeVisible();
  expect((await profile.get()).data()?.officialDataFrom).toBeNull();
});

test("profil-kost redirects without session and full estimate + simulation flow works on 360px and 1280px", async ({
  page,
  context,
  request,
}) => {
  // Unauthenticated access to /pengelola/profil-kost redirects 307 to sign-in.
  const unauth = await request.get("/pengelola/profil-kost", { maxRedirects: 0 });
  expect(unauth.status()).toBe(307);
  expect(unauth.headers().location).toMatch(/\/pengelola\/masuk/);

  await startPredictStandIn();
  const account = await accountWithSession({ admin: true });
  await setSessionCookie(context, account.sessionCookie);

  // 1. Mobile viewport (360x800): incomplete room/profile shows missing list with 0 ML calls.
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/pengelola/kamar/${REAL_CODE}`);
  await expect(page.getByTestId("price-estimate-incomplete")).toBeVisible();
  await expect(page.getByTestId("price-context-note")).toContainText("Lengkapi panjang dan lebar");
  await expect(page.getByTestId("price-context")).toHaveCount(0);
  await expect(page.getByText("Data kamar belum cukup untuk perkiraan")).toBeVisible();
  expect(seenPredicts).toHaveLength(0);

  // 2. Fill /pengelola/profil-kost.
  await page.goto("/pengelola/profil-kost");
  await expect(page.getByRole("heading", { name: "Profil kost", exact: true })).toBeVisible();
  // panel-figma-v4 Task 12: three choices abreast keep their text inside the
  // box on a 360 px phone.
  await page.setViewportSize({ width: 360, height: 800 });
  const genderRows = page.locator("label:has(input[name='gender'])");
  await expect(genderRows).toHaveCount(3);
  for (const row of await genderRows.all()) {
    const [scroll, client, height] = await row.evaluate((el) => [
      el.scrollWidth,
      el.clientWidth,
      el.getBoundingClientRect().height,
    ]);
    expect(scroll).toBeLessThanOrEqual(client);
    expect(height).toBeGreaterThanOrEqual(44);
  }
  await page.getByLabel("Putri").check();
  await page.getByLabel("Tidak termasuk").check();
  await page.getByLabel("Kampus terdekat").selectOption("UPN_Veteran");
  await page.getByLabel("Jarak garis lurus (km)").fill("1,5");
  await page.getByLabel("Parkir motor").check();
  await page.getByRole("button", { name: "Simpan profil kost" }).click();
  await expect(page.getByText("Profil kost tersimpan.")).toBeVisible();

  // 3. Edit REAL_CODE: fill dimensions + new facility "Air panas", then save.
  await page.goto(`/pengelola/kamar/${REAL_CODE}`);
  await page.getByLabel("Panjang (m)").fill("3");
  await page.getByLabel("Lebar (m)").fill("4");
  await page.getByLabel("Air panas").check();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Perubahan tersimpan.")).toBeVisible();

  // Now estimate card is ready (display rounded to nearest Rp5.000, natural subdistrict wording).
  await expect(page.getByTestId("price-estimate-ready")).toBeVisible();
  await expect(page.getByTestId("price-estimate-ready")).toHaveAttribute("data-model-version", "4.0.0");
  await expect(page.getByTestId("price-estimate-range")).toHaveText("Rp870.000 – Rp1.230.000 per bulan");
  await expect(page.getByTestId("price-estimate-midpoint")).toHaveText(
    "Perkiraan tengah: Rp1.050.000 per bulan · Dibandingkan dengan iklan kost di sekitar Rungkut",
  );
  await expect(page.getByTestId("price-estimate-model-version")).toHaveText("versi model 4.0.0");
  await expect(page.getByTestId("price-estimate-ready")).not.toContainText("Model v4.0.0");
  await expect(page.getByTestId("price-estimate-disclaimer")).toContainText(
    "Perkiraan dari iklan Mamikos Surabaya (Nov 2026). Bukan harga resmi. Fasilitas lain dianggap tidak ada.",
  );
  await expect(page.getByTestId("price-simulation-note")).toContainText(
    "Bandingkan dengan biaya pemasangan dan listrik.",
  );
  expect(seenPredicts.length).toBeGreaterThanOrEqual(1);
  const comparison = page.getByTestId("price-context");
  await expect(comparison).toContainText("Rungkut · Non-AC");
  await expect(comparison).toContainText("252 iklan pada 12 November 2026");
  await expect(comparison).toContainText("Rp79.167");
  await expect(comparison).toContainText("Rp75.000");
  await expect(comparison).toContainText("Sewa bulanan ada di atas rentang tengah iklan");
  await expect(comparison).toContainText("sewa ada di dalam rentang tengah");
  await expect(comparison).toContainText("CV MAPE");
  const savedComparison = await comparison.innerText();

  // 4. What-if simulation: toggle AC checkbox and confirm 0 Firestore writes!
  const beforeRoomSnap = (await db().doc(`rooms/${REAL_CODE}`).get()).data();
  const beforeProfileSnap = (await db().doc("siteSettings/kostProfile").get()).data();
  const callsBeforeSim = seenPredicts.length;

  await page.locator('input[name="sim_hasAc"]').check();
  await expect(page.getByTestId("price-simulation-delta")).toBeVisible();
  await expect(page.getByTestId("price-simulation-delta")).toContainText("+Rp350.000");
  expect(seenPredicts.length).toBe(callsBeforeSim + 1);
  await expect(comparison).toHaveText(savedComparison, { useInnerText: true });

  const afterRoomSnap = (await db().doc(`rooms/${REAL_CODE}`).get()).data();
  const afterProfileSnap = (await db().doc("siteSettings/kostProfile").get()).data();
  expect(afterRoomSnap).toEqual(beforeRoomSnap);
  expect(afterProfileSnap).toEqual(beforeProfileSnap);

  // Check horizontal overflow at 360px.
  const overflow360 = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow360).toBeLessThanOrEqual(1);

  // 5. Desktop viewport (1280x800): simulated room shows Simulasi badge on the card.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(comparison).toBeVisible();
  await page.goto(`/pengelola/kamar/${SIM_CODE}`);
  await expect(page.getByTestId("price-estimate-ready")).toBeVisible();
  await expect(comparison).toHaveCount(0);
  await expect(page.getByTestId("price-context-note")).toContainText("kamar simulasi");
  await expect(page.getByTestId("price-estimate-simulated-badge")).toHaveText("Simulasi");

  // 6. Public pages show "Air panas" facility, NEVER any price-prediction UI/text.
  await context.clearCookies();
  await page.goto("/");
  await expect(comparison).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("Perkiraan harga pasar");
  await expect(page.locator("body")).not.toContainText("Mamikos");

  await page.goto(`/kamar/${REAL_CODE}`);
  await expect(comparison).toHaveCount(0);
  await expect(page.locator("body")).toContainText("Air panas");
  await expect(page.locator("body")).not.toContainText("Perkiraan harga pasar");
  await expect(page.locator("body")).not.toContainText("Mamikos");
  await expect(page.locator("body")).not.toContainText("Simulasi ubah fasilitas");

  // 7. kost-ml down: edit page still renders and lets manager save status/data, card shows unavailable.
  await stopPredictStandIn();
  await setSessionCookie(context, account.sessionCookie);
  await page.goto(`/pengelola/kamar/${REAL_CODE}`);
  await expect(page.getByTestId("price-context-note")).toContainText("Wilayah pembanding belum bisa dipastikan");
  await expect(comparison).toHaveCount(0);
  await page.goto(`/pengelola/kamar/${SIM_CODE}`);
  await expect(page.getByTestId("price-estimate-unavailable")).toBeVisible();
  await expect(page.getByText("Perkiraan harga pasar sedang tidak tersedia.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Simpan perubahan" })).toBeVisible();
});
