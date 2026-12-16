import { expect, test, type Page } from "@playwright/test";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";
import { startStandalone } from "./standalone-process";

test.use({ javaScriptEnabled: false });

test.beforeEach(async () => {
  await clearFirestore();
  const photo = await seedPhoto("UJI-A", "uji-foto");
  await seedRoom("UJI-A", { status: "available", photos: [photo] });
  await seedRoom("UJI-B", { status: "available", hasAc: false });
  await db().collection("faqEntries").add({
    topic: "listrik",
    question: "Bagaimana biaya listrik simulasi?",
    answer: "Keterangan listrik untuk simulasi.",
    active: true,
    status: "verified",
    sourceNote: "Uji E2E",
    updatedAt: new Date(),
  });
});

async function expectContent(page: Page, ...ids: string[]) {
  for (const id of ids) await expect(page.getByTestId(id).first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/Memuat .+…/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("without scripts a data service failure still shows the explanation and retry links", async ({ page }) => {
  const server = await startStandalone({
    port: FIRESTORE_DOWN_SERVER.port,
    publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
    env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
  });
  try {
    for (const [path, id] of [
      ["/kamar/UJI-A", "room-failed"],
      ["/biaya-dan-aturan", "public-faq-failed"],
      ["/?ac=ya", "catalog-failed"],
    ]) {
      await page.goto(serverUrl(FIRESTORE_DOWN_SERVER.port) + path);
      await expectContent(page, id);
      await expect(page.getByTestId(id).getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", path);
    }
  } finally {
    await server.stop();
  }
});

for (const width of [360, 768, 1024, 1280]) {
  test(`read the catalogue, filter by GET, open a room and follow the rules link without scripts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("room-card")).toHaveCount(2);
    await expectContent(page, "room-card", "status-grid", "most-asked", "site-location", "home-faq", "share-catalog", "catalog-footer");
    const question = page.getByTestId("home-faq").locator("summary").first();
    const answer = page.getByTestId("home-faq").getByText("Keterangan listrik untuk simulasi.", { exact: true });
    await question.click();
    await expect(answer).toBeVisible();
    await question.press("Enter");
    await expect(answer).toBeHidden();

    const form = page.getByTestId("room-filter-form");
    if (width < 768) {
      await expect(form).toBeHidden();
      await page.getByTestId("mobile-filter-toggle").click();
      await expect(form).toBeVisible();
    }
    await form.locator('select[name="ac"]').selectOption("ya");
    await form.locator('button[type="submit"]').click();
    await page.waitForURL((url) => url.searchParams.get("ac") === "ya");
    const card = page.getByTestId("room-card");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("UJI-A");
    await card.click();
    await expect(page).toHaveURL(/\/kamar\/UJI-A/);
    await expectContent(page, "gallery", "room-code-plate", "room-facts", "room-know", "whatsapp-button", "catalog-footer");
    await expect(page.getByTestId("gallery-photo").first().locator("img")).toBeVisible();
    await page.getByTestId("room-faq-link").click();
    await expect(page).toHaveURL(/\/biaya-dan-aturan/);
    await expectContent(page, "faq-heading", "public-faq-entry", "catalog-footer");
    await expect(page.getByTestId("public-faq-entry")).toContainText("Keterangan listrik untuk simulasi.");

    await page.goto("/kamar/UJI-HILANG");
    await expectContent(page, "room-not-found");
    await expect(page.getByRole("link", { name: "Kembali ke katalog" })).toHaveAttribute("href", "/");
  });

  test(`read panel content with a valid session and no scripts at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 });
    await signInAsManager(context);
    for (const [path, id] of [
      ["", width < 1024 ? "dashboard-header" : "dashboard-add-room"],
      ["/kamar", "room-row"],
      ["/kamar/UJI-A", "room-code"],
      ["/bagikan", "share-text"],
      ["/ringkasan", "owner-summary"],
      ["/indikator", "indicator-filter-form"],
      ["/poster", "poster-sheet"],
      ["/faq", "faq-summary"],
      ["/lainnya", "lainnya-rows"],
      ["/perawatan", "maintenance-form"],
      ["/chatbot", "chat-answers-note"],
    ]) {
      await page.goto(`/pengelola${path}`);
      await expectContent(page, id);
      if (width < 1024 && path === "/kamar/UJI-A") {
        await expect(page.getByRole("link", { name: "Kembali ke daftar kamar" })).toBeVisible();
      } else {
        await expect(page.getByRole("navigation", { name: "Navigasi panel" })).toBeVisible();
      }
    }
    await page.goto("/pengelola/kamar/baru");
    await expect(page.getByRole("heading", { name: "Tambah kamar", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Kode kamar", { exact: true })).toBeVisible();
    await page.goto("/pengelola/profil-kost");
    await expect(page.locator("main form")).toBeVisible();
    await page.goto("/pengelola/kamar/UJI-HILANG");
    await expect(page.getByRole("heading", { name: "Kamar tidak ditemukan." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ke daftar kamar" })).toHaveAttribute("href", "/pengelola/kamar");
  });
}
