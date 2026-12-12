import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import sharp from "sharp";
import { addCalendarMonths, availableFromText } from "@/lib/available-from";
import { wibDateOf } from "@/lib/undo-status";
import { clearFirestore, db, seedPhoto, seedRoom, updateRoomDocument } from "./helpers";
import { expectPhoneReady, expectTouchTargets, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 11 (R13.1 to R13.13, R5.8, R15.2; K15, K16, Q4, Q5;
// [turunan PF25]): the edit page /pengelola/kamar/[code] in the v4 look,
// against the standalone build and the emulators. Made-up rooms CONTOH-0x
// only. rooms-panel.spec.ts keeps testing the room-management rules of this
// page (fields, messages, sources, status time, verification, activity).

const SESSION_MESSAGE = "Sesi pengelola tidak sah atau sudah berakhir. Silakan masuk lagi.";
const OLD_TIME = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
const TODAY = wibDateOf(new Date());
const SOON = addCalendarMonths(TODAY, 1);
const SECTIONS = ["status", "photos", "data", "facilities", "price", "verification", "activity", "source"];
const TITLES = [
  "Status kamar",
  "Foto kamar",
  "Data kamar",
  "Fasilitas kamar",
  "Perkiraan harga pasar",
  "Verifikasi",
  "Keaktifan",
  "Sumber data",
];

test.beforeEach(async () => {
  await clearFirestore();
});

const statusRadio = (page: Page, code: string, name: string) =>
  page.getByRole("radiogroup", { name: `Status kamar ${code}` }).getByRole("radio", { name, exact: true });
const verificationRadio = (page: Page, code: string, name: "Draf" | "Terverifikasi") =>
  page.getByRole("radiogroup", { name: `Verifikasi kamar ${code}` }).getByRole("radio", { name, exact: true });
const statusCard = (page: Page) => page.getByRole("region", { name: "Status kamar" });
const notice = (page: Page) => page.locator("[data-status-toast]");
const editForm = (page: Page) => page.getByRole("form", { name: "Data kamar" });
const saveBar = (page: Page) => page.locator("[data-panel-save-bar]");
const stored = async (code: string) => (await db().doc(`rooms/${code}`).get()).data() as Record<string, unknown>;

async function openEdit(page: Page, context: BrowserContext, code: string) {
  await signInAsManager(context);
  await page.goto(`/pengelola/kamar/${code}`);
  await expect(page.getByRole("heading", { level: 1, name: `Kamar ${code}` })).toBeVisible();
  // Hydrated: the segment is enabled.
  await expect(statusRadio(page, code, "Tersedia")).toBeEnabled();
}

// The part (data-edit-section) of every element the Tab key reaches, in
// order, with repeats of the same part dropped. One pass through the page:
// the Tab key goes round to the top again, so it stops at the first part
// seen before.
async function tabSections(page: Page, steps: number): Promise<string[]> {
  await page.locator("body").click({ position: { x: 1, y: 1 } });
  await page.evaluate(() => window.scrollTo(0, 0));
  const seen: string[] = [];
  for (let step = 0; step < steps; step += 1) {
    await page.keyboard.press("Tab");
    const section = await page.evaluate(() => {
      const active = document.activeElement;
      return active?.closest("[data-edit-section]")?.getAttribute("data-edit-section") ?? null;
    });
    if (!section || seen[seen.length - 1] === section) continue;
    if (seen.includes(section)) break;
    seen.push(section);
  }
  return seen;
}

test.describe("the edit page in the v4 look (panel-figma-v4 R13)", () => {
  test("at 360 px: the way back, eight cards in the order of Figma 28:438, the locked code, and no bottom tabs (R13.1, R13.9, R5.8)", async ({
    page,
    context,
  }) => {
    await seedRoom("CONTOH-01", { status: "available" });
    await openEdit(page, context, "CONTOH-01");
    await expect(page.locator("[data-panel-bottom-nav]")).toHaveCount(0);
    const back = page.getByRole("link", { name: "Kembali ke daftar kamar" });
    await expect(back).toHaveAttribute("href", "/pengelola/kamar");
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);

    await expect(page.locator("[data-edit-section] h2")).toHaveText(TITLES);
    expect(
      await page.locator("[data-edit-section]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-edit-section"))),
    ).toEqual(SECTIONS);
    await expect(page.getByTestId("price-estimate-internal")).toHaveText("Internal");

    // The code is a locked box with a lock icon, never a field (R3.1).
    const data = page.locator('[data-edit-section="data"]');
    await expect(data.getByTestId("room-code")).toHaveText("CONTOH-01");
    await expect(data.locator('[data-icon="lock"]')).toHaveCount(1);
    await expect(data).toContainText("Kode tidak bisa diubah setelah kamar dibuat.");
    await expect(page.getByLabel("Kode kamar")).toHaveCount(0);
    await expect(data.locator('[data-field-icon="monthlyPrice"] [data-icon="banknote"]')).toHaveCount(1);

    // The save bar is inside the form, for Data kamar and Fasilitas only.
    await expect(editForm(page).locator("[data-panel-save-bar]")).toHaveCount(1);
    await expect(saveBar(page).getByRole("button", { name: "Simpan perubahan" })).toBeVisible();
    await expect(saveBar(page).getByTestId("saved-time")).toContainText("Terakhir disimpan");
    await expectPhoneReady(page);
  });

  test('"Lihat publik" opens the public room page in a new tab for a room in the catalogue only (R13.1)', async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "available" });
    await seedRoom("CONTOH-02", { verificationStatus: "draft" });
    await openEdit(page, context, "CONTOH-01");
    const view = page.getByRole("link", { name: "Lihat publik (membuka tab baru)" });
    await expect(view).toHaveAttribute("href", "/kamar/CONTOH-01");
    await expect(view).toHaveAttribute("target", "_blank");
    await expect(view).toHaveCSS("background-color", "rgb(232, 239, 254)");
    expect((await view.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    const [tab] = await Promise.all([context.waitForEvent("page"), view.click()]);
    await expect(tab).toHaveURL(/\/kamar\/CONTOH-01$/);
    await tab.close();

    await page.goto("/pengelola/kamar/CONTOH-02");
    await expect(page.getByTestId("not-in-catalogue")).toHaveText("Belum tampil di katalog");
    await expect(page.getByRole("link", { name: /Lihat publik/ })).toHaveCount(0);
  });

  test("at 1280 px: Status, Foto, Data, and Fasilitas on the left, the other four on the right (K16)", async ({ page, context }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await seedRoom("CONTOH-01");
    await openEdit(page, context, "CONTOH-01");
    await expect(page.locator('[data-edit-section="price"] h2')).toBeVisible();
    const boxes = await page.locator("[data-edit-section]").evaluateAll((cards) =>
      cards.map((card) => {
        const box = card.getBoundingClientRect();
        return { section: card.getAttribute("data-edit-section"), left: box.left, top: box.top };
      }),
    );
    const left = boxes.slice(0, 4);
    const right = boxes.slice(4);
    expect(left.map((box) => box.section)).toEqual(SECTIONS.slice(0, 4));
    for (const box of left) expect(box.left).toBe(left[0].left);
    for (const box of right) expect(box.left).toBeGreaterThan(left[0].left + 300);
    // Both columns start at the same height.
    expect(Math.abs(right[0].top - left[0].top)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  for (const width of [360, 1280]) {
    test(`at ${width} px the Tab order follows the cards on the screen (K16, WCAG 2.4.3)`, async ({ page, context }) => {
      await page.setViewportSize({ width, height: 900 });
      await seedRoom("CONTOH-01", { status: "occupied", availableFrom: SOON });
      await updateRoomDocument("CONTOH-01", { photos: [await seedPhoto("CONTOH-01", "contoh-foto-1")] });
      await openEdit(page, context, "CONTOH-01");
      await expect(page.locator('[data-edit-section="price"] h2')).toBeVisible();
      const seen = await tabSections(page, 90);
      // Every part with something to focus, each once, in the order of the
      // cards (Sumber data has nothing to focus).
      const order = seen.map((section) => SECTIONS.indexOf(section));
      expect(order).toEqual([...order].sort((a, b) => a - b));
      expect(new Set(seen).size).toBe(seen.length);
      expect(seen.slice(0, 4)).toEqual(["status", "photos", "data", "facilities"]);
      expect(seen).toEqual(expect.arrayContaining(["verification", "activity"]));
    });
  }

  test("a status tap saves at once, Urungkan brings it back, and the public page follows (R13.2)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "available", statusUpdatedAt: OLD_TIME });
    await openEdit(page, context, "CONTOH-01");
    await statusRadio(page, "CONTOH-01", "Terisi").click();
    await expect.poll(async () => (await stored("CONTOH-01")).status).toBe("occupied");
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan. Katalog sudah diperbarui.");
    const publicPage = await context.newPage();
    await publicPage.goto("/kamar/CONTOH-01");
    await expect(publicPage.getByTestId("room-sheet").locator('[data-status="occupied"]').first()).toBeVisible();

    await notice(page).getByRole("button", { name: "Urungkan" }).click();
    await expect(notice(page)).toContainText("Status CONTOH-01 dikembalikan ke Tersedia.");
    await expect(statusRadio(page, "CONTOH-01", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await publicPage.reload();
    await expect(publicPage.getByTestId("room-sheet").locator('[data-status="available"]').first()).toBeVisible();
    await publicPage.close();
  });

  test('"Status masih benar" renews the time of an occupied room, keeps its date, and adds one same-status event (R13.13, K15)', async ({
    page,
    context,
  }) => {
    await seedRoom("CONTOH-01", { status: "occupied", availableFrom: SOON, statusUpdatedAt: OLD_TIME });
    await openEdit(page, context, "CONTOH-01");
    const button = statusCard(page).getByRole("button", { name: "Status masih benar" });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    await expect(button).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await button.click();
    await expect.poll(async () => ((await stored("CONTOH-01")).statusUpdatedAt as Timestamp).toMillis()).toBeGreaterThan(OLD_TIME.toMillis());
    expect(await stored("CONTOH-01")).toMatchObject({ status: "occupied", availableFrom: SOON });
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan. Katalog sudah diperbarui.");
    await expect(notice(page).getByRole("button", { name: "Urungkan" })).toHaveCount(0);
    await expect(statusCard(page).getByTestId("stored-available-from")).toHaveText(availableFromText(SOON));
    const events = await db().collection("roomStatusEvents").where("roomCode", "==", "CONTOH-01").get();
    expect(events.docs.map((event) => [event.get("kind"), event.get("from"), event.get("to")])).toEqual([["status", "occupied", "occupied"]]);
  });

  // panel-figma-v4 (PF35): rapid taps before router.refresh() finishes must
  // never send the stale page status or date back to Firestore.
  test("rapid taps: Status masih benar after a change, then a second change and Urungkan, keep the latest status and drop the old date (PF35)", async ({
    page,
    context,
  }) => {
    await seedRoom("CONTOH-03", { status: "occupied", availableFrom: SOON, statusUpdatedAt: OLD_TIME });
    await openEdit(page, context, "CONTOH-03");
    const confirmButton = statusCard(page).getByRole("button", { name: "Status masih benar" });

    let release = () => {};
    const sequenceDone = new Promise<void>((resolve) => {
      release = resolve;
    });
    let held = 0;
    await page.route(
      (url) => url.pathname === "/pengelola/kamar/CONTOH-03",
      async (route) => {
        if (route.request().method() === "GET" && route.request().headers()["rsc"]) {
          held += 1;
          await sequenceDone;
        }
        await route.continue();
      },
    );

    try {
      // 1) Terisi (with date) -> Tersedia, then immediately "Status masih benar" while refresh is held.
      await statusRadio(page, "CONTOH-03", "Tersedia").click();
      await expect(confirmButton).toBeEnabled();
      await confirmButton.click();
      await expect(notice(page).getByRole("button", { name: "Urungkan" })).toHaveCount(0);
      await expect(statusRadio(page, "CONTOH-03", "Tersedia")).toHaveAttribute("aria-checked", "true");
      expect(await stored("CONTOH-03")).toMatchObject({ status: "available", availableFrom: null });

      // 2) Immediately Tersedia -> Belum terkonfirmasi, then immediately "Urungkan" while refresh is still held.
      await statusRadio(page, "CONTOH-03", "Belum terkonfirmasi").click();
      const undo = notice(page).getByRole("button", { name: "Urungkan" });
      await expect(undo).toBeVisible();
      await undo.click();
      await expect(notice(page)).toContainText("Status CONTOH-03 dikembalikan ke Tersedia.");
      await expect(statusRadio(page, "CONTOH-03", "Tersedia")).toHaveAttribute("aria-checked", "true");
      expect(await stored("CONTOH-03")).toMatchObject({ status: "available", availableFrom: null });
      expect(held).toBeGreaterThan(0);
    } finally {
      release();
    }

    // After any held refreshes complete, the restored status must stay.
    await page.waitForLoadState("networkidle");
    await expect(statusRadio(page, "CONTOH-03", "Tersedia")).toHaveAttribute("aria-checked", "true");
    expect(await stored("CONTOH-03")).toMatchObject({ status: "available", availableFrom: null });
  });

  test("the date shows only for Terisi, is saved with Simpan tanggal, and a date out of range is refused and kept (R13.3, R13.4, Q4)", async ({
    page,
    context,
  }) => {
    await seedRoom("CONTOH-01", { status: "available" });
    await openEdit(page, context, "CONTOH-01");
    const card = statusCard(page);
    await expect(card.getByTestId("available-from-input")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Simpan tanggal" })).toHaveCount(0);

    await statusRadio(page, "CONTOH-01", "Terisi").click();
    const field = card.getByTestId("available-from-input");
    await expect(field).toBeVisible();
    const tooLate = addCalendarMonths(TODAY, 7);
    await field.fill(tooLate);
    await card.getByRole("button", { name: "Simpan tanggal" }).click();
    await expect(card.getByRole("alert")).toContainText("Tanggal tersedia harus antara");
    await expect(field).toHaveValue(tooLate);
    expect((await stored("CONTOH-01")).availableFrom ?? null).toBeNull();

    await field.fill(SOON);
    await card.getByRole("button", { name: "Simpan tanggal" }).click();
    await expect(card.getByRole("status")).toContainText("Tanggal tersimpan:");
    await expect.poll(async () => (await stored("CONTOH-01")).availableFrom).toBe(SOON);
    const publicPage = await context.newPage();
    await publicPage.goto("/kamar/CONTOH-01");
    await expect(publicPage.getByTestId("available-from").first()).toContainText(availableFromText(SOON));
    await publicPage.close();
  });

  test("typed values that are not saved stay through a status tap, Status masih benar, Simpan tanggal, and a verification tap; then Simpan perubahan saves them and the catalogue follows (R13.5, R13.10)", async ({
    page,
    context,
  }) => {
    await seedRoom("CONTOH-01", { status: "available", name: null, monthlyPrice: 750000, updatedAt: OLD_TIME });
    await openEdit(page, context, "CONTOH-01");
    const form = editForm(page);
    const savedBefore = await saveBar(page).getByTestId("saved-time").textContent();
    await form.getByLabel("Nama kamar (opsional)").fill("Kamar contoh");
    await form.getByLabel("Harga per bulan (rupiah)").fill("910000");
    await form.getByLabel("Meja belajar").check();

    await statusRadio(page, "CONTOH-01", "Terisi").click();
    await expect.poll(async () => (await stored("CONTOH-01")).status).toBe("occupied");
    await statusCard(page).getByRole("button", { name: "Status masih benar" }).click();
    await expect(notice(page).getByRole("button", { name: "Urungkan" })).toHaveCount(0);
    await statusCard(page).getByTestId("available-from-input").fill(SOON);
    await statusCard(page).getByRole("button", { name: "Simpan tanggal" }).click();
    await expect(statusCard(page).getByRole("status")).toContainText("Tanggal tersimpan:");
    await verificationRadio(page, "CONTOH-01", "Draf").click();
    await expect(page.getByRole("region", { name: "Verifikasi" }).getByRole("status")).toHaveText("Kamar dikembalikan ke draf.");
    await verificationRadio(page, "CONTOH-01", "Terverifikasi").click();
    await expect(page.getByRole("region", { name: "Verifikasi" }).getByRole("status")).toHaveText("Kamar ditandai terverifikasi.");

    await expect(form.getByLabel("Nama kamar (opsional)")).toHaveValue("Kamar contoh");
    await expect(form.getByLabel("Harga per bulan (rupiah)")).toHaveValue("910000");
    await expect(form.getByLabel("Meja belajar")).toBeChecked();
    expect(await stored("CONTOH-01")).toMatchObject({ name: null, monthlyPrice: 750000 });

    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.getByRole("status")).toHaveText("Perubahan tersimpan.");
    expect(await stored("CONTOH-01")).toMatchObject({ name: "Kamar contoh", monthlyPrice: 910000, status: "occupied", availableFrom: SOON });
    expect((await stored("CONTOH-01")).facilities).toContain("desk");
    await expect(saveBar(page).getByTestId("saved-time")).not.toHaveText(savedBefore ?? "");

    await page.goto("/kamar/CONTOH-01");
    await expect(page.getByTestId("room-price")).toHaveText("Rp910.000 per bulan");
    await expect(page.getByTestId("room-title")).toHaveText("Kamar contoh");
  });

  test("the notice sits above the save bar on a phone (R13.2)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "available" });
    await openEdit(page, context, "CONTOH-01");
    await statusRadio(page, "CONTOH-01", "Terisi").click();
    await expect(notice(page)).toContainText("Status CONTOH-01 disimpan.");
    await editForm(page).getByLabel("Tipe kamar").scrollIntoViewIfNeeded();
    const toast = (await notice(page).locator("div").first().boundingBox())!;
    const bar = (await saveBar(page).boundingBox())!;
    expect(bar.y + bar.height).toBeCloseTo(780, 0);
    expect(toast.y + toast.height).toBeLessThanOrEqual(bar.y);
  });

  // As room-list-filter.spec.ts: the panel content streams behind Suspense,
  // which a browser without JavaScript never reveals, so the proof is the
  // server HTML: every segment option and "Status masih benar" are sent
  // disabled, and the way back is a plain link.
  test("sends the segments disabled in the server HTML, with a plain link back (R13.11)", async ({ context, request }) => {
    await seedRoom("CONTOH-01", { status: "occupied", availableFrom: SOON });
    const account = await signInAsManager(context);
    const html = await (
      await request.get("/pengelola/kamar/CONTOH-01", { headers: { cookie: `__session=${account.sessionCookie}` } })
    ).text();
    const radios = [...html.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([tag]) => tag);
    expect(radios.filter((tag) => tag.includes("data-status="))).toHaveLength(3);
    expect(radios.filter((tag) => tag.includes("data-verification="))).toHaveLength(2);
    for (const radio of radios) expect(radio).toMatch(/\sdisabled=""/);
    expect(html).toMatch(/<button type="button" disabled=""[^>]*>Status masih benar<\/button>/);
    expect(html).toMatch(/<button type="submit" disabled=""[^>]*>Simpan tanggal<\/button>/);
    const back = html.match(/<a[^>]*data-testid="back-to-rooms"[^>]*>/)?.[0] ?? "";
    expect(back).toContain('href="/pengelola/kamar"');
  });

  test("every action of the page is refused without a session, and no document changes (R15.2)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "occupied", availableFrom: SOON, statusUpdatedAt: OLD_TIME });
    await updateRoomDocument("CONTOH-01", {
      photos: [await seedPhoto("CONTOH-01", "contoh-foto-1"), await seedPhoto("CONTOH-01", "contoh-foto-2")],
    });
    await seedRoom("CONTOH-02", { isActive: false });
    const before = await stored("CONTOH-01");
    const otherBefore = await stored("CONTOH-02");

    await openEdit(page, context, "CONTOH-01");
    await context.clearCookies();

    // The status segment and "Status masih benar": the layout's notice.
    await statusRadio(page, "CONTOH-01", "Tersedia").click();
    await expect(notice(page).getByRole("alert")).toHaveText(SESSION_MESSAGE);
    await expect(statusRadio(page, "CONTOH-01", "Terisi")).toHaveAttribute("aria-checked", "true");
    await notice(page).getByRole("button", { name: "Tutup notifikasi" }).click();
    await statusCard(page).getByRole("button", { name: "Status masih benar" }).click();
    await expect(notice(page).getByRole("alert")).toHaveText(SESSION_MESSAGE);

    // Simpan tanggal.
    await statusCard(page).getByTestId("available-from-input").fill(TODAY);
    await statusCard(page).getByRole("button", { name: "Simpan tanggal" }).click();
    await expect(statusCard(page).getByRole("alert")).toHaveText(SESSION_MESSAGE);

    // The photos: upload (route handler), order, alternative text, delete.
    const photo = await sharp({ create: { width: 800, height: 600, channels: 3, background: { r: 40, g: 110, b: 150 } } })
      .jpeg()
      .toBuffer();
    const upload = page.getByRole("form", { name: "Unggah foto" });
    await upload.getByLabel(/Pilih foto/).setInputFiles({ name: "contoh.jpg", mimeType: "image/jpeg", buffer: photo });
    await upload.getByRole("button", { name: "Unggah foto" }).click();
    await expect(upload.getByRole("alert")).toHaveText(SESSION_MESSAGE);
    const photos = page.locator('[data-edit-section="photos"]');
    await photos.getByRole("button", { name: "Turunkan foto 1" }).click();
    await expect(photos.getByRole("alert").first()).toContainText(SESSION_MESSAGE);
    const altForm = photos.getByRole("form", { name: "Teks alternatif foto 1" });
    await altForm.getByRole("textbox").fill("Kasur dan lemari");
    await altForm.getByRole("button", { name: "Simpan teks" }).click();
    await expect(photos.getByRole("alert").first()).toContainText(SESSION_MESSAGE);
    await photos.getByRole("button", { name: "Hapus foto 2" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Ya, hapus" }).click();
    await expect(photos.getByRole("alert").first()).toContainText(SESSION_MESSAGE);

    // Simpan perubahan.
    await editForm(page).getByLabel("Tipe kamar").fill("Besar");
    await editForm(page).getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editForm(page).getByRole("alert")).toHaveText(SESSION_MESSAGE);
    await expect(editForm(page).getByLabel("Tipe kamar")).toHaveValue("Besar");

    // The verification segment goes back to the stored choice.
    await verificationRadio(page, "CONTOH-01", "Draf").click();
    await expect(page.getByRole("region", { name: "Verifikasi" }).getByRole("alert")).toHaveText(SESSION_MESSAGE);
    await expect(verificationRadio(page, "CONTOH-01", "Terverifikasi")).toHaveAttribute("aria-checked", "true");

    // Nonaktifkan, after its confirmation.
    const activity = page.getByRole("region", { name: "Keaktifan" });
    await activity.getByRole("button", { name: "Nonaktifkan" }).click();
    await page.getByRole("dialog", { name: "Nonaktifkan kamar CONTOH-01?" }).getByRole("button", { name: "Ya, nonaktifkan" }).click();
    await expect(activity.getByRole("alert")).toHaveText(SESSION_MESSAGE);

    expect(await stored("CONTOH-01")).toEqual(before);

    // Aktifkan kembali, on an inactive room.
    await openEdit(page, context, "CONTOH-02");
    await context.clearCookies();
    const inactive = page.getByRole("region", { name: "Keaktifan" });
    await inactive.getByRole("button", { name: "Aktifkan kembali" }).click();
    await expect(inactive.getByRole("alert")).toHaveText(SESSION_MESSAGE);
    expect(await stored("CONTOH-02")).toEqual(otherBefore);
  });

  test("touch targets of 44 px and no sideways scroll at 360 px for an occupied room with photos (R13.11)", async ({ page, context }) => {
    await seedRoom("CONTOH-01", { status: "occupied", availableFrom: SOON });
    await updateRoomDocument("CONTOH-01", { photos: [await seedPhoto("CONTOH-01", "contoh-foto-1")] });
    await openEdit(page, context, "CONTOH-01");
    await expect(page.locator('[data-edit-section="price"] h2')).toBeVisible();
    await expectTouchTargets(page);
    await expectPhoneReady(page);
  });
});
