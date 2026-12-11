import { expect, test, type Locator, type Page } from "@playwright/test";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectPhoneReady, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 10 (R12.1 to R12.5, R5.8; [turunan PF24]): the add-room
// page /pengelola/kamar/baru in the v4 look, against the standalone build and
// the emulators. The fields, their checks, and their messages are the ones of
// room-management (rooms-panel.spec.ts keeps testing them); this file tests
// the cards, the chips, the sticky save bar, and the two columns, and checks
// the three refusals again at 1280 px. Made-up rooms CONTOH-0x only.

const SOFT = "rgb(232, 239, 254)"; // primary-soft
const STRONG = "rgb(29, 78, 216)"; // primary-strong
const WHITE = "rgb(255, 255, 255)";

test.beforeEach(async () => {
  await clearFirestore();
});

const fieldError = (page: Page, field: string) => page.locator(`[data-field-error="${field}"]`);
const saveBar = (page: Page) => page.locator("[data-panel-save-bar]");
const card = (page: Page, name: string) => page.locator(`[data-form-card="${name}"]`);
// The chip label around a radio.
const chipOf = (radio: Locator) => radio.locator("xpath=ancestor::label[1]");

async function openForm(page: Page) {
  await page.goto("/pengelola/kamar/baru");
  await expect(page.getByRole("heading", { level: 1, name: "Tambah kamar" })).toBeVisible();
}

test.describe("the add-room page in the v4 look (panel-figma-v4 R12)", () => {
  test("at 360 px: a way back, chips over native radios, a banknote at the price, and no bottom tabs (R12.1, R12.2, R5.8, K14)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await openForm(page);
    await expect(page.locator("[data-panel-bottom-nav]")).toHaveCount(0);
    const back = page.getByRole("link", { name: "Kembali ke daftar kamar" });
    await expect(back).toHaveAttribute("href", "/pengelola/kamar");
    const backBox = (await back.boundingBox())!;
    expect(backBox.height).toBeGreaterThanOrEqual(44);
    expect(backBox.width).toBeGreaterThanOrEqual(44);

    // The three cards, in the order of Figma 82:496.
    expect(
      await page.locator("[data-form-card]").evaluateAll((cards) => cards.map((item) => item.getAttribute("data-form-card"))),
    ).toEqual(["data", "facilities", "source"]);
    await expect(card(page, "data").getByRole("heading", { level: 2 })).toHaveText("Data kamar");
    await expect(card(page, "facilities").getByRole("heading", { level: 2 })).toHaveText("Fasilitas kamar");
    await expect(card(page, "source")).toContainText("Sumber data dan sumber status: pengelola.");

    // Letak and Pendingin: native radios inside chip labels, 44 px, none
    // chosen at first; the chosen chip is Lembut, the other stays white.
    for (const [group, labels] of [
      ["Letak kamar", ["Rumah depan", "Rumah belakang"]],
      ["Pendingin", ["Ada AC", "Tanpa AC"]],
    ] as const) {
      const fieldset = card(page, "data").getByRole("group", { name: group });
      await expect(fieldset.getByRole("radio")).toHaveCount(2);
      for (const label of labels) {
        const radio = fieldset.getByRole("radio", { name: label });
        await expect(radio).not.toBeChecked();
        const chip = chipOf(radio);
        expect((await chip.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(chip).toHaveCSS("background-color", WHITE);
      }
      await fieldset.getByRole("radio", { name: labels[0] }).check();
      const chosen = chipOf(fieldset.getByRole("radio", { name: labels[0] }));
      const other = chipOf(fieldset.getByRole("radio", { name: labels[1] }));
      // The chip's colours change with a short transition, so the check waits.
      await expect(chosen).toHaveCSS("background-color", SOFT);
      await expect(chosen).toHaveCSS("border-top-color", STRONG);
      await expect(other).toHaveCSS("background-color", WHITE);
    }

    // The keyboard reaches a chip's radio and the ring shows around the chip.
    await page.getByRole("radio", { name: "Tanpa AC" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("radio", { name: "Ada AC" })).toBeChecked();

    // The banknote icon at the price (K14), never the bolt of the frame.
    const price = page.locator('[data-field-icon="monthlyPrice"]');
    await expect(price.locator('svg[data-icon="banknote"]')).toHaveCount(1);
    await expect(page.locator('main svg[data-icon="bolt"]')).toHaveCount(0);
    const priceInput = page.getByLabel("Harga per bulan (rupiah)");
    const iconBox = (await price.boundingBox())!;
    const inputBox = (await priceInput.boundingBox())!;
    const textStart = await priceInput.evaluate((element) => parseFloat(getComputedStyle(element).paddingLeft));
    // The typed text starts to the right of the icon.
    expect(inputBox.x + textStart).toBeGreaterThanOrEqual(iconBox.x + iconBox.width);

    await expectPhoneReady(page);
  });

  test("keeps the save bar at the bottom of the screen and never over a focused field (R12.1, R16.4)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await openForm(page);
    const bar = saveBar(page);
    await expect(bar.getByRole("button", { name: "Simpan kamar" })).toBeVisible();
    await expect(bar).toContainText("Kamar baru tersimpan sebagai draf. Foto ditambahkan sesudah kamar tersimpan.");
    // The button is inside the form it submits.
    await expect(page.locator("form").locator("[data-panel-save-bar]")).toHaveCount(1);
    const viewport = page.viewportSize()!;
    const atTop = (await bar.boundingBox())!;
    expect(Math.round(atTop.y + atTop.height)).toBe(viewport.height);

    // Tab through the form: no focused control ends under the bar.
    await page.getByLabel("Kode kamar").focus();
    const covered: string[] = [];
    for (let step = 0; step < 40; step += 1) {
      await page.keyboard.press("Tab");
      const state = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        const bar = document.querySelector("[data-panel-save-bar]");
        if (!active || !bar || bar.contains(active)) return { done: true, covered: null };
        const target = (active.closest("label") as HTMLElement | null) ?? active;
        const box = target.getBoundingClientRect();
        const barTop = bar.getBoundingClientRect().top;
        return { done: false, covered: box.bottom > barTop + 0.5 ? (target.textContent || target.outerHTML).slice(0, 60) : null };
      });
      if (state.covered) covered.push(state.covered);
      if (state.done) break;
    }
    expect(covered, "focused controls under the save bar").toEqual([]);
    // The last controls before the bar: "Tambah fasilitas lainnya" is reached.
    await page.getByRole("button", { name: "Tambah fasilitas lainnya" }).focus();
    const added = (await page.getByRole("button", { name: "Tambah fasilitas lainnya" }).boundingBox())!;
    const barNow = (await bar.boundingBox())!;
    expect(added.y + added.height).toBeLessThanOrEqual(barNow.y + 0.5);
  });

  test("at 1280 px puts Data kamar on the left and Fasilitas with Sumber data on the right (R12.1)", async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await signInAsManager(context);
    await openForm(page);
    const back = page.getByRole("link", { name: "Kembali ke daftar kamar" });
    await expect(back).toHaveText("Kembali ke daftar kamar");
    const data = (await card(page, "data").boundingBox())!;
    const facilities = (await card(page, "facilities").boundingBox())!;
    const source = (await card(page, "source").boundingBox())!;
    expect(facilities.x).toBeGreaterThan(data.x + data.width);
    expect(Math.abs(facilities.y - data.y)).toBeLessThanOrEqual(1);
    expect(source.x).toBe(facilities.x);
    expect(source.y).toBeGreaterThan(facilities.y + facilities.height);
    const button = (await saveBar(page).getByRole("button", { name: "Simpan kamar" }).boundingBox())!;
    expect(Math.round(button.width)).toBe(260);
    await expect(saveBar(page)).toBeInViewport();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(1280);
  });

  test("at 1280 px still refuses empty data, a negative price, and a used code, each at its field, keeping the values (R12.3, R12.4)", async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await seedRoom("CONTOH-01", { roomType: "Standar", status: "available" });
    const before = (await db().doc("rooms/CONTOH-01").get()).data();
    await signInAsManager(context);
    await openForm(page);
    const save = saveBar(page).getByRole("button", { name: "Simpan kamar" });

    await save.click();
    await expect(fieldError(page, "code")).toHaveText("Kode kamar wajib diisi.");
    await expect(fieldError(page, "roomType")).toHaveText("Tipe kamar wajib diisi.");
    await expect(fieldError(page, "houseLocation")).toContainText("Pilih letak kamar");
    await expect(fieldError(page, "hasAc")).toHaveText("Pilih apakah kamar ber-AC atau tidak.");
    await expect(saveBar(page).getByRole("alert")).toHaveText("Ada isian yang perlu diperbaiki. Lihat pesan di setiap kolom.");

    await page.getByLabel("Kode kamar").fill("CONTOH-02");
    await page.getByLabel("Tipe kamar").fill("Standar");
    await page.getByLabel("Harga per bulan (rupiah)").fill("-1");
    await page.getByRole("radio", { name: "Rumah depan" }).check();
    await page.getByRole("radio", { name: "Tanpa AC" }).check();
    await save.click();
    await expect(fieldError(page, "monthlyPrice")).toHaveText("Harga per bulan tidak boleh negatif.");
    await expect(page.getByLabel("Harga per bulan (rupiah)")).toHaveValue("-1");

    // A used code: the server's create() refuses it; the first room stays.
    await page.getByLabel("Kode kamar").fill("CONTOH-01");
    await page.getByLabel("Harga per bulan (rupiah)").fill("");
    await save.click();
    await expect(fieldError(page, "code")).toContainText("CONTOH-01");
    await expect(fieldError(page, "code")).toContainText("sudah dipakai");
    await expect(page.getByLabel("Kode kamar")).toHaveValue("CONTOH-01");
    await expect(page.getByLabel("Tipe kamar")).toHaveValue("Standar");
    await expect(page.getByRole("radio", { name: "Rumah depan" })).toBeChecked();
    expect((await db().doc("rooms/CONTOH-01").get()).data()).toEqual(before);
    expect((await db().collection("rooms").get()).size).toBe(1);
  });

  test("keeps every value and shows the failure in the bar when the save does not get through (R12.5)", async ({
    page,
    context,
  }) => {
    await signInAsManager(context);
    await openForm(page);
    await page.getByLabel("Kode kamar").fill("CONTOH-03");
    await page.getByLabel("Tipe kamar").fill("Standar");
    await page.getByRole("radio", { name: "Rumah belakang" }).check();
    await page.getByRole("radio", { name: "Ada AC" }).check();
    await page.getByRole("checkbox", { name: "Kasur" }).check();
    await page.route("**/pengelola/kamar/baru", (route) =>
      route.request().method() === "POST" ? route.abort("connectionreset") : route.continue(),
    );
    await saveBar(page).getByRole("button", { name: "Simpan kamar" }).click();
    await expect(saveBar(page).getByRole("alert")).toContainText("belum pasti kamar ini tersimpan");
    await expect(page.getByLabel("Kode kamar")).toHaveValue("CONTOH-03");
    await expect(page.getByLabel("Tipe kamar")).toHaveValue("Standar");
    await expect(page.getByRole("radio", { name: "Rumah belakang" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "Ada AC" })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: "Kasur" })).toBeChecked();
    expect((await db().collection("rooms").get()).size).toBe(0);
  });
});
