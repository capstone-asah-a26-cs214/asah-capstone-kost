import path from "node:path";
import { expect, test, type APIRequestContext, type Page, type Request } from "@playwright/test";
import sharp from "sharp";
import { makeExifPhoto, type ExifPhoto } from "../tests/fixtures/exif-photo";
import { rawExif } from "../tests/fixtures/exif-reader";
import { clearFirestore, db, metaContent, photoBucket, seedPhoto, seedRoom, updateRoomDocument } from "./helpers";
import { expectPhoneReady, MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";
import {
  MAX_PHOTO_BYTES_COPY,
  multipartBody,
  PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY,
  TINY_GIF,
} from "./photo-upload-helpers";

// room-management task 13: uploading a photo from the edit page on a 360 px
// phone screen, against the standalone build and the emulators. The photo
// is the generated test JPEG of tests/fixtures/exif-photo.ts: above 5 MB,
// stored on its side with EXIF Orientation 6, and with made-up GPS
// coordinates. Its GPS and orientation are checked with the raw reader of
// tests/fixtures/exif-reader.ts, which shares no code with the generator.
// Task 14 adds deleting, ordering, and describing photos, with photos
// seeded straight into the emulators. The room is made up.

const CODE = "E2E-RM-FOTO";
const UPLOAD_PATH = `/api/admin/rooms/${CODE}/photos`;

let photo: ExifPhoto;

test.beforeAll(async () => {
  photo = await makeExifPhoto();
});

test.beforeEach(async () => {
  await clearFirestore();
});

const uploadForm = (page: Page) => page.getByRole("form", { name: "Unggah foto" });
const isUpload = (request: Request) => request.method() === "POST" && new URL(request.url()).pathname === UPLOAD_PATH;

async function openRoom(page: Page): Promise<void> {
  await signInAsManager(page.context());
  await page.goto(`/pengelola/kamar/${CODE}`);
  await expect(uploadForm(page)).toBeVisible();
}

// Chromium does not hand a request body made of a file to Playwright
// (postDataBuffer() is null), so the page's fetch is wrapped before the page
// loads, and the "file" field of every FormData it sends is kept, as bytes.
async function recordSentFiles(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const kept: string[] = [];
    (window as unknown as { sentFiles: string[] }).sentFiles = kept;
    const original = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const body = init?.body;
      if (body instanceof FormData) {
        const file = body.get("file");
        if (file instanceof Blob) {
          const bytes = new Uint8Array(await file.arrayBuffer());
          let text = "";
          for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
          kept.push(btoa(text));
        }
      }
      return original(input, init);
    };
  });
}

async function sentFiles(page: Page): Promise<Buffer[]> {
  const kept = await page.evaluate(() => (window as unknown as { sentFiles: string[] }).sentFiles);
  return kept.map((text) => Buffer.from(text, "base64"));
}

async function storedObject(photoId: string, name: string): Promise<Buffer> {
  const [data] = await photoBucket().file(`rooms/${CODE}/${photoId}/${name}`).download();
  return data;
}

// The average colour of a band of rows of an upright image.
async function bandColour(image: Buffer, fromRow: number, toRow: number): Promise<number[]> {
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const sum = [0, 0, 0];
  let count = 0;
  for (let y = Math.floor(info.height * fromRow); y < Math.floor(info.height * toRow); y += 4) {
    for (let x = 0; x < info.width; x += 4) {
      const at = (y * info.width + x) * info.channels;
      for (let channel = 0; channel < 3; channel += 1) sum[channel] += data[at + channel];
      count += 1;
    }
  }
  return sum.map((value) => Math.round(value / count));
}

test.describe("uploading a room photo from the edit page (room-management task 13)", () => {
  test("sends the test photo as an upright JPEG of at most 1600 px without GPS, and stores it small, upright, and without GPS (R7.1, R7.2, R7.6, R7.8)", async ({
    page,
  }) => {
    // The test photo must really carry what the test says it removes:
    // otherwise "no GPS" below would pass on nothing.
    expect(photo.bytes.length).toBeGreaterThan(MAX_PHOTO_BYTES_COPY);
    expect(rawExif(photo.bytes)).toEqual({ hasExif: true, orientation: 6, hasGps: true });
    const original = await sharp(photo.bytes).metadata();
    expect([original.width, original.height, original.orientation]).toEqual([4000, 3000, 6]);

    await seedRoom(CODE);
    await recordSentFiles(page);
    await openRoom(page);
    const form = uploadForm(page);
    await expect(page.getByTestId("photo-count")).toHaveText("0 dari 8 foto");
    await expect(form.getByRole("note")).toHaveText("Foto tidak boleh menampilkan penghuni, barang pribadi, atau dokumen.");
    await expect(form.getByLabel("Teks alternatif (opsional)")).toHaveAttribute("placeholder", `Foto kamar ${CODE}`);
    const fileInput = form.getByLabel(/Pilih foto/);
    await expect(fileInput).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    expect(await fileInput.getAttribute("capture")).toBeNull();
    // The page is not loaded again for the new photo (R7.6).
    await page.evaluate(() => ((window as unknown as { samePage: boolean }).samePage = true));

    // The picker names the chosen file in Indonesian (R7.11, K20).
    const fileName = form.getByTestId("photo-file-name");
    await expect(fileName).toHaveText("Belum ada foto dipilih.");
    await fileInput.setInputFiles(photo.path);
    await expect(fileName).toHaveText(`Foto dipilih: ${path.basename(photo.path)}`);
    const request = page.waitForRequest(isUpload);
    await form.getByRole("button", { name: "Unggah foto" }).click();
    expect((await request).headers()["content-type"]).toMatch(/^multipart\/form-data; boundary=/);
    await expect(form.getByRole("status")).toHaveText("Foto tersimpan.", { timeout: 30_000 });
    // The form is emptied after the upload, and the text says so.
    await expect(fileName).toHaveText("Belum ada foto dipilih.");
    const files = await sentFiles(page);
    expect(files).toHaveLength(1);
    const [sent] = files;
    await expect(page.getByTestId("photo-count")).toHaveText("1 dari 8 foto");
    await expect(page.getByTestId("photo")).toHaveCount(1);
    expect(await page.evaluate(() => (window as unknown as { samePage?: boolean }).samePage)).toBe(true);

    // What the browser sent: a new JPEG, upright, at most 1600 px, with no
    // GPS and no orientation tag left, never the original (R7.2, R7.8).
    expect(sent.length).toBeLessThan(photo.bytes.length);
    expect(sent.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    expect(rawExif(sent).hasGps).toBe(false);
    expect([null, 1]).toContain(rawExif(sent).orientation);
    const sentMeta = await sharp(sent).metadata();
    expect([sentMeta.format, sentMeta.width, sentMeta.height]).toEqual(["jpeg", 1200, 1600]);

    // What is stored: the entry, with no alt text (R7.1), and the three
    // objects in the emulator bucket, small, upright, and without GPS.
    const stored = (await db().doc(`rooms/${CODE}`).get()).get("photos") as Array<{ id: string; altText: string | null }>;
    expect(stored).toHaveLength(1);
    expect(stored[0].altText).toBeNull();
    const expected: Record<string, [string, number, number]> = {
      "thumb.webp": ["webp", 480, 640],
      "large.webp": ["webp", 1200, 1600],
      "og.jpg": ["jpeg", 1200, 630],
    };
    for (const [name, [format, width, height]] of Object.entries(expected)) {
      const object = await storedObject(stored[0].id, name);
      const meta = await sharp(object).metadata();
      expect([meta.format, meta.width, meta.height], name).toEqual([format, width, height]);
      expect(rawExif(object).hasGps, name).toBe(false);
      expect([null, 1], name).toContain(rawExif(object).orientation);
    }
    // Upright: red at the top and blue at the bottom, as the photo is shown.
    const large = await storedObject(stored[0].id, "large.webp");
    const [topRed, , topBlue] = await bandColour(large, 0.05, 0.4);
    const [bottomRed, , bottomBlue] = await bandColour(large, 0.6, 0.95);
    expect(topRed).toBeGreaterThan(topBlue + 80);
    expect(bottomBlue).toBeGreaterThan(bottomRed + 80);

    await expectPhoneReady(page);
  });

  // room-management task 17: a styled "Pilih foto" button in place of the
  // browser's own file input (R7.11, K20).
  test("shows a Pilih foto button whose file input the keyboard and screen readers still reach (R7.11)", async ({ page }) => {
    await seedRoom(CODE);
    await openRoom(page);
    const form = uploadForm(page);
    const picker = form.getByTestId("photo-picker");
    const fileInput = form.getByLabel("Pilih foto", { exact: true });
    await expect(picker).toHaveText("Pilih foto");
    await expect(fileInput).toHaveAttribute("type", "file");
    expect((await picker.boundingBox())!.height).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET_PX);
    // The browser's own control is hidden to the eye only, never removed
    // from the page, and its description is the file name text.
    expect(await fileInput.evaluate((input) => getComputedStyle(input).display)).not.toBe("none");
    const described = (await fileInput.getAttribute("aria-describedby"))?.split(" ") ?? [];
    expect(described).toContain(await form.getByTestId("photo-file-name").getAttribute("id"));
    await expect(form.getByTestId("photo-file-name")).toHaveText("Belum ada foto dipilih.");

    // The keyboard reaches the input: one Shift+Tab back from the alt text
    // field, and the button shows the focus line.
    await form.getByLabel("Teks alternatif (opsional)").focus();
    await page.keyboard.press("Shift+Tab");
    await expect(fileInput).toBeFocused();
    expect(await picker.evaluate((label) => getComputedStyle(label).outlineStyle)).not.toBe("none");
    await expectPhoneReady(page);
  });

  test("sends nothing for a file the browser cannot read, and names the formats (R7.3)", async ({ page }) => {
    await seedRoom(CODE);
    await openRoom(page);
    const uploads: Request[] = [];
    page.on("request", (request) => (isUpload(request) ? uploads.push(request) : undefined));
    const form = uploadForm(page);
    await form.getByLabel(/Pilih foto/).setInputFiles({ name: "rusak.jpg", mimeType: "image/jpeg", buffer: Buffer.from("bukan foto") });
    await form.getByRole("button", { name: "Unggah foto" }).click();
    await expect(form.getByRole("alert")).toHaveText("Berkas ini tidak bisa dibaca. Pilih foto JPEG, PNG, atau WebP.");
    expect(uploads).toEqual([]);
    expect((await db().doc(`rooms/${CODE}`).get()).get("photos")).toEqual([]);
    await expectPhoneReady(page);
  });

  test("shows the server's own message for a file above 5 MB (413) and for a GIF (415) (R7.4)", async ({ page }) => {
    await seedRoom(CODE);
    await openRoom(page);
    const form = uploadForm(page);
    // The browser would make every photo small, so the test swaps the body
    // for one the server must refuse and sends it to the real server.
    // Above 5 MB by 4 KiB, still inside the body limit: the route's check of
    // the file itself answers (project-foundation 11.3).
    const swaps = [
      { data: photo.bytes.subarray(0, MAX_PHOTO_BYTES_COPY + 4096), filename: "besar.jpg", contentType: "image/jpeg", status: 413, message: "Foto paling besar 5 MB. Perkecil foto, lalu unggah lagi." },
      { data: TINY_GIF, filename: "foto.jpg", contentType: "image/jpeg", status: 415, message: "Format foto harus JPEG, PNG, atau WebP." },
    ];
    for (const swap of swaps) {
      let status = 0;
      await page.route(`**${UPLOAD_PATH}`, async (route) => {
        const { body, contentType } = multipartBody(swap, "");
        const headers: Record<string, string> = { ...route.request().headers(), "content-type": contentType };
        delete headers["content-length"];
        const response = await route.fetch({ postData: body, headers });
        status = response.status();
        await route.fulfill({ response });
      });
      await form.getByLabel(/Pilih foto/).setInputFiles(photo.path);
      await form.getByRole("button", { name: "Unggah foto" }).click();
      await expect(form.getByRole("alert")).toHaveText(swap.message, { timeout: 30_000 });
      expect(status).toBe(swap.status);
      await page.unroute(`**${UPLOAD_PATH}`);
    }
    expect((await db().doc(`rooms/${CODE}`).get()).get("photos")).toEqual([]);
    await expectPhoneReady(page);
  });

  test("on a 503 says the photo may be stored, and the reload button shows the photo that was (R7.5, T53)", async ({ page }) => {
    await seedRoom(CODE);
    await openRoom(page);
    const form = uploadForm(page);
    // The upload reaches the server and is stored, but the browser gets the
    // 503 the route gives when the result is not known.
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**${UPLOAD_PATH}`, async (route) => {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await held;
      await route.fulfill({
        status: 503,
        contentType: "application/json; charset=utf-8",
        body: JSON.stringify({ error: { code: "SERVICE_UNAVAILABLE", message: PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY } }),
      });
    });
    await form.getByLabel(/Pilih foto/).setInputFiles(photo.path);
    await form.getByLabel("Teks alternatif (opsional)").fill("Jendela menghadap timur");
    await form.getByRole("button", { name: "Unggah foto" }).click();
    // The loading state while the upload runs (R7.4).
    await expect(form.getByRole("status")).toHaveText("Mengunggah foto…", { timeout: 30_000 });
    await expect(form.getByRole("button", { name: "Mengunggah foto…" })).toBeDisabled();
    release();
    await expect(form.getByRole("alert")).toHaveText(PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY);
    await expect(page.getByTestId("photo-count")).toHaveText("0 dari 8 foto");
    await expectPhoneReady(page);

    await form.getByRole("button", { name: "Muat ulang daftar foto" }).click();
    await expect(page.getByTestId("photo-count")).toHaveText("1 dari 8 foto");
    await expect(page.getByTestId("photo")).toContainText("Jendela menghadap timur");
    await expect(form.getByRole("alert")).toHaveCount(0);
    const stored = (await db().doc(`rooms/${CODE}`).get()).get("photos") as Array<{ altText: string | null }>;
    expect(stored.map((entry) => entry.altText)).toEqual(["Jendela menghadap timur"]);
  });

  test("says the upload did not arrive when the connection is lost, with the reload button (K7)", async ({ page }) => {
    await seedRoom(CODE);
    await openRoom(page);
    const form = uploadForm(page);
    await page.route(`**${UPLOAD_PATH}`, (route) => route.abort("internetdisconnected"));
    await form.getByLabel(/Pilih foto/).setInputFiles(photo.path);
    await form.getByRole("button", { name: "Unggah foto" }).click();
    await expect(form.getByRole("alert")).toHaveText(
      "Unggahan tidak sampai ke server. Periksa sambungan, lalu muat ulang daftar foto sebelum mencoba lagi.",
      { timeout: 30_000 },
    );
    await expect(form.getByRole("button", { name: "Muat ulang daftar foto" })).toBeVisible();
    await expectPhoneReady(page);
  });

  test("turns the form off at 8 photos and says why (R7.7)", async ({ page }) => {
    const photos = [];
    for (let index = 1; index <= 8; index += 1) photos.push(await seedPhoto(CODE, `e2e-rm-foto-${index}`));
    await seedRoom(CODE, { photos });
    await openRoom(page);
    const form = uploadForm(page);
    await expect(page.getByTestId("photo-count")).toHaveText("8 dari 8 foto");
    await expect(form).toContainText("Batas 8 foto sudah tercapai. Hapus satu foto untuk menambah yang baru.");
    await expect(form.getByLabel(/Pilih foto/)).toBeDisabled();
    await expect(form.getByRole("button", { name: "Unggah foto" })).toBeDisabled();
    await expectPhoneReady(page);
  });
});

const PHOTO_IDS = ["e2e-rm-urut-1", "e2e-rm-urut-2", "e2e-rm-urut-3"] as const;

async function seedRoomWithPhotos(ids: readonly string[]): Promise<void> {
  const photos = [];
  for (const id of ids) photos.push(await seedPhoto(CODE, id));
  await seedRoom(CODE, { photos, verificationStatus: "verified", isActive: true });
}

const storedOrder = async () =>
  ((await db().doc(`rooms/${CODE}`).get()).get("photos") as Array<{ id: string }>).map((entry) => entry.id);

const listedOrder = (page: Page) =>
  page.getByTestId("photo").evaluateAll((items) => items.map((item) => item.getAttribute("data-photo-id")));

// The cover of the public room page and its link preview image, read from
// the page as a visitor gets it (R8.6; project-foundation 18.3).
async function publicCover(request: APIRequestContext): Promise<{ cover: string | null; ogImage: string | null }> {
  const html = await (await request.get(`/kamar/${CODE}`)).text();
  const cover = html.match(/<img[^>]+src="(\/foto\/[^"]+\/large\.webp)"/)?.[1] ?? null;
  return { cover, ogImage: metaContent(html, "property", "og:image") };
}

test.describe("deleting, ordering, and describing photos (room-management task 14)", () => {
  test("moves a photo up and down with buttons, and the cover and preview image follow (R8.4 to R8.6, R8.8)", async ({
    page,
    request,
  }) => {
    await seedRoomWithPhotos(PHOTO_IDS);
    await openRoom(page);
    await expect(page.getByText("Foto pertama dipakai sebagai sampul dan gambar pratinjau tautan.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Naikkan foto 1" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Turunkan foto 3" })).toBeDisabled();
    expect((await publicCover(request)).cover).toBe(`/foto/${CODE}/${PHOTO_IDS[0]}/large.webp`);
    await expectPhoneReady(page);

    await page.getByRole("button", { name: "Naikkan foto 2" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Urutan foto tersimpan.");
    await expect.poll(() => listedOrder(page)).toEqual([PHOTO_IDS[1], PHOTO_IDS[0], PHOTO_IDS[2]]);
    expect(await storedOrder()).toEqual([PHOTO_IDS[1], PHOTO_IDS[0], PHOTO_IDS[2]]);
    const moved = await publicCover(request);
    expect(moved.cover).toBe(`/foto/${CODE}/${PHOTO_IDS[1]}/large.webp`);
    expect(moved.ogImage).toMatch(new RegExp(`/foto/${CODE}/${PHOTO_IDS[1]}/og\\.jpg$`));

    await page.getByRole("button", { name: "Turunkan foto 1" }).click();
    await expect.poll(() => listedOrder(page)).toEqual([...PHOTO_IDS]);
    expect(await storedOrder()).toEqual([...PHOTO_IDS]);
    expect((await publicCover(request)).cover).toBe(`/foto/${CODE}/${PHOTO_IDS[0]}/large.webp`);
  });

  test("deletes a photo only after a confirmation; it is no longer served and the next photo becomes the cover (R8.1, R8.6; KP5)", async ({
    page,
    request,
  }) => {
    await seedRoomWithPhotos(PHOTO_IDS.slice(0, 2));
    await openRoom(page);
    await page.getByRole("button", { name: "Hapus foto 1" }).click();
    const dialog = page.getByRole("dialog", { name: "Hapus foto 1?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Foto berikutnya menjadi sampul.");
    await dialog.getByRole("button", { name: "Batal" }).click();
    await expect(dialog).toBeHidden();
    expect(await storedOrder()).toEqual(PHOTO_IDS.slice(0, 2));

    await page.getByRole("button", { name: "Hapus foto 1" }).click();
    await dialog.getByRole("button", { name: "Ya, hapus" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Foto dihapus.");
    await expect.poll(() => listedOrder(page)).toEqual([PHOTO_IDS[1]]);
    await expect(page.getByTestId("photo-count")).toHaveText("1 dari 8 foto");
    expect(await storedOrder()).toEqual([PHOTO_IDS[1]]);
    // Not served to anyone any more, and gone from the bucket.
    for (const name of ["thumb.webp", "large.webp", "og.jpg"]) {
      expect((await request.get(`/foto/${CODE}/${PHOTO_IDS[0]}/${name}`)).status(), name).toBe(404);
      const [exists] = await photoBucket().file(`rooms/${CODE}/${PHOTO_IDS[0]}/${name}`).exists();
      expect(exists, name).toBe(false);
    }
    const after = await publicCover(request);
    expect(after.cover).toBe(`/foto/${CODE}/${PHOTO_IDS[1]}/large.webp`);
    expect(after.ogImage).toMatch(new RegExp(`/foto/${CODE}/${PHOTO_IDS[1]}/og\\.jpg$`));
    await expectPhoneReady(page);
  });

  test("saves the alternative text of a photo, and an emptied text as none (R8.7)", async ({ page }) => {
    await seedRoomWithPhotos(PHOTO_IDS.slice(0, 1));
    await openRoom(page);
    const form = page.getByRole("form", { name: "Teks alternatif foto 1" });
    const field = form.getByLabel("Teks alternatif foto 1");
    await expect(field).toHaveAttribute("placeholder", `Foto kamar ${CODE}`);
    await field.fill("  Kamar dengan jendela besar  ");
    await form.getByRole("button", { name: "Simpan teks" }).click();
    await expect(page.getByRole("main").getByRole("status")).toHaveText("Teks alternatif tersimpan.");
    const altOf = async () => ((await db().doc(`rooms/${CODE}`).get()).get("photos") as Array<{ altText: string | null }>)[0].altText;
    expect(await altOf()).toBe("Kamar dengan jendela besar");
    await expect(page.getByTestId("photo")).toContainText("Kamar dengan jendela besar");
    await expect(page.getByRole("img", { name: "Kamar dengan jendela besar" })).toBeVisible();

    await page.getByRole("form", { name: "Teks alternatif foto 1" }).getByLabel("Teks alternatif foto 1").fill("");
    await page.getByRole("form", { name: "Teks alternatif foto 1" }).getByRole("button", { name: "Simpan teks" }).click();
    await expect.poll(altOf).toBeNull();
    await expect(page.getByRole("img", { name: `Foto kamar ${CODE}` })).toBeVisible();
    await expectPhoneReady(page);
  });

  test("refuses a stale order with a reload button, and keeps the stored photos when an action fails (R8.4, R8.9)", async ({ page }) => {
    await seedRoomWithPhotos(PHOTO_IDS.slice(0, 2));
    await openRoom(page);
    // A third photo arrives from elsewhere after the page was read.
    const third = await seedPhoto(CODE, PHOTO_IDS[2]);
    const stored = (await db().doc(`rooms/${CODE}`).get()).get("photos") as unknown[];
    await updateRoomDocument(CODE, { photos: [...stored, third] });

    await page.getByRole("button", { name: "Naikkan foto 2" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText("Daftar foto sudah berubah. Muat ulang daftar foto, lalu atur urutannya lagi.");
    expect(await storedOrder()).toEqual([...PHOTO_IDS]);
    await expect.poll(() => listedOrder(page)).toEqual(PHOTO_IDS.slice(0, 2));
    await expectPhoneReady(page);
    await page.getByRole("button", { name: "Muat ulang daftar foto" }).click();
    await expect.poll(() => listedOrder(page)).toEqual([...PHOTO_IDS]);

    // The answer does not arrive: a message, and the list as stored.
    await page.route(`**/pengelola/kamar/${CODE}`, (route) =>
      route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback(),
    );
    await page.getByRole("button", { name: "Hapus foto 3" }).click();
    await page.getByRole("dialog", { name: "Hapus foto 3?" }).getByRole("button", { name: "Ya, hapus" }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Permintaan tidak sampai ke server");
    await expect.poll(() => listedOrder(page)).toEqual([...PHOTO_IDS]);
    expect(await storedOrder()).toEqual([...PHOTO_IDS]);
  });
});
