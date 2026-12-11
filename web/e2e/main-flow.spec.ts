import { expect, test, type Page } from "@playwright/test";
import type { Timestamp } from "firebase-admin/firestore";
import sharp from "sharp";
import { formatRupiah, formatWibDate, formatWibShortDate } from "@/lib/room-format";
import { whatsappRoomUrl } from "@/lib/whatsapp";
import { E2E_SITE, SERVERS } from "./env";
import { clearFirestore, db } from "./helpers";
import { expectFitsPhoneWidth } from "./panel-helpers";
import { accountWithPassword, sessionCookieOf, signInWith } from "./sign-in-helpers";

// public-catalog task 13: the main flow of project-foundation 21.8 (R8.1,
// R8.2; admin-auth R6.3; room-management R10.4), on a 360 px phone screen
// against the standalone build and the emulators, through the screens only:
// the manager signs in, adds a room, uploads a photo, verifies the room and
// makes it available; the catalogue and the room page show it; the room
// becomes occupied, then a draft again; the manager signs out. The room, the
// account, and the photo are made up; the price is not Rp600 ribu (R6.3),
// and wa.me is never reached.

const CODE = "E2E-ALUR";
const ROOM_TYPE = "Standar";
const PRICE = 825000;
const KOST_NAME = "Kost Umik Susi";
const SIGN_IN_URL = /\/pengelola\/masuk$/;
const NOT_FOUND_TEXT = "Kamar atau halaman tidak ditemukan.";
const EMPTY_TEXT = "Belum ada kamar yang bisa ditampilkan.";

// panel-figma-v4 Task 11 (R13.2, R13.6): the status and verification
// segments of the edit page, saved on tap.
const statusSegment = (page: Page) => page.getByRole("radiogroup", { name: `Status kamar ${CODE}` });
const verification = (page: Page) => page.getByRole("region", { name: "Verifikasi" });
const verificationRadio = (page: Page, name: "Draf" | "Terverifikasi") =>
  page.getByRole("radiogroup", { name: `Verifikasi kamar ${CODE}` }).getByRole("radio", { name, exact: true });
const card = (page: Page) => page.locator(`[data-testid="room-card"][data-code="${CODE}"]`);

async function storedRoom(): Promise<Record<string, unknown>> {
  return (await db().doc(`rooms/${CODE}`).get()).data() as Record<string, unknown>;
}

async function saveStatus(page: Page, label: "Tersedia" | "Terisi"): Promise<void> {
  const option = statusSegment(page).getByRole("radio", { name: label, exact: true });
  await option.click();
  await expect(option).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("[data-status-toast]")).toContainText(`Status ${CODE} disimpan. Katalog sudah diperbarui.`);
  await expect
    .poll(async () => (await db().doc(`rooms/${CODE}`).get()).get("status"))
    .toBe(label === "Tersedia" ? "available" : "occupied");
}

test.beforeEach(async () => {
  await clearFirestore();
});

test("main flow at 360 px: sign in, add and publish a room, see it in the catalogue, change it, sign out (project-foundation 21.8)", async ({
  page,
  context,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await context.route(/^https:\/\/wa\.me\//, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
  const origin = new URL(baseURL as string).origin;

  // 1. The manager signs in through the form (admin-auth).
  const account = await accountWithPassword({ admin: true });
  await page.goto("/pengelola/masuk");
  await signInWith(page, account.email, account.password);
  await expect(page).toHaveURL(/\/pengelola$/);
  expect(await sessionCookieOf(context, origin)).toBeTruthy();

  // 2. Adds a labelled test room (room-management).
  await page.goto("/pengelola/kamar");
  await page.getByRole("link", { name: "Tambah kamar" }).click();
  await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
  await page.getByLabel("Kode kamar").fill(CODE);
  await page.getByLabel("Tipe kamar").fill(ROOM_TYPE);
  await page.getByLabel("Harga per bulan (rupiah)").fill("825.000");
  await page.getByLabel("Rumah depan").check();
  await page.getByLabel("Ada AC").check();
  await page.getByLabel("Kasur").check();
  await page.getByLabel("Meja belajar").check();
  await page.getByRole("button", { name: "Simpan kamar" }).click();
  await expect(page).toHaveURL(new RegExp(`/pengelola/kamar/${CODE}$`));
  expect(await storedRoom()).toMatchObject({ verificationStatus: "draft", monthlyPrice: PRICE, status: "unconfirmed" });
  // A draft is not public yet.
  expect((await page.request.get(`/kamar/${CODE}`, { headers: { "User-Agent": "WhatsApp/2.23.20.0 A" } })).status()).toBe(404);

  // 3. Uploads one test photo, made here.
  const photo = await sharp({ create: { width: 1200, height: 900, channels: 3, background: { r: 40, g: 110, b: 150 } } })
    .jpeg()
    .toBuffer();
  const upload = page.getByRole("form", { name: "Unggah foto" });
  await upload.getByLabel(/Pilih foto/).setInputFiles({ name: "foto-uji-alur.jpg", mimeType: "image/jpeg", buffer: photo });
  await upload.getByRole("button", { name: "Unggah foto" }).click();
  await expect(upload.getByRole("status")).toHaveText("Foto tersimpan.", { timeout: 30_000 });
  const [entry] = (await storedRoom()).photos as Array<{ id: string }>;
  expect(entry?.id).toBeTruthy();

  // 4. Marks it verified, then available.
  await verificationRadio(page, "Terverifikasi").click();
  await expect(verification(page).getByRole("status")).toHaveText("Kamar ditandai terverifikasi.");
  await saveStatus(page, "Tersedia");
  const available = await storedRoom();
  expect(available).toMatchObject({ verificationStatus: "verified", status: "available" });
  const statusIso = (available.statusUpdatedAt as Timestamp).toDate().toISOString();

  // 5. The catalogue shows the card in the available group, with its photo,
  // price, and date (R8.1).
  await page.goto("/");
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toHaveAttribute("data-status", "available");
  await expect(card(page).locator('[data-status="available"]')).toHaveText("Tersedia");
  await expect(card(page).getByTestId("card-price")).toHaveText(`${formatRupiah(PRICE)} per bulan`);
  // public-figma-v4 Task 7: AC is a chip of the v4 card, not part of the facts.
  await expect(card(page).getByTestId("card-facts")).toHaveText(`Rumah depan, Diperbarui ${formatWibShortDate(statusIso)}`);
  await expect(card(page).getByTestId("card-ac")).toHaveText("AC");
  await expect(card(page).getByTestId("card-facilities")).toHaveText("Kasur, Meja belajar");
  const thumb = card(page).getByRole("img", { name: `Foto kamar ${CODE}` });
  await expect(thumb).toHaveAttribute("src", new RegExp(`/foto/${CODE}/${entry.id}/thumb\\.webp$`));
  await expect.poll(() => thumb.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBeGreaterThan(0);
  await expectFitsPhoneWidth(page);

  // 6. The room page shows the same values, the WhatsApp link with the code,
  // the type, and the template, and the QR Code.
  await card(page).click();
  await expect(page).toHaveURL(new RegExp(`/kamar/${CODE}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Kamar ${CODE} ${ROOM_TYPE}`);
  await expect(page.getByTestId("room-price")).toHaveText(`${formatRupiah(PRICE)} per bulan`);
  await expect(page.locator("dl dd")).toHaveText(["Rumah depan", "AC", "Belum dicatat"]);
  await expect(page.getByTestId("facility")).toHaveText(["Kasur", "Meja belajar"]);
  await expect(page.getByTestId("status-note")).toHaveText(`Diperbarui ${formatWibDate(statusIso)}`);
  await expect(page.getByTestId("gallery-photo")).toHaveCount(1);
  await expect(page.getByTestId("gallery-photo").first()).toHaveAttribute("data-photo-id", entry.id);
  const whatsapp = page.getByTestId("whatsapp-button");
  const roomUrl = `${SERVERS[0].publicBaseUrl}/kamar/${CODE}`;
  const chatUrl = whatsappRoomUrl(
    E2E_SITE.whatsappNumber,
    KOST_NAME,
    { code: CODE, roomType: ROOM_TYPE },
    SERVERS[0].publicBaseUrl,
  ) as string;
  await expect(whatsapp).toHaveAttribute("href", chatUrl);
  const chatText = new URL(chatUrl).searchParams.get("text") ?? "";
  expect(chatText).toContain(`kamar ${CODE} (${ROOM_TYPE}) di ${KOST_NAME}`);
  expect(chatText.split("\n").at(-1)).toBe(roomUrl);
  const shareRoomUrl = `${roomUrl}?dari=tautan`;
  await expect(page.getByTestId("share-room").getByRole("img", { name: `QR Code untuk ${shareRoomUrl}` })).toBeVisible();
  await expect(page.getByTestId("share-room").getByLabel("Tautan kamar ini")).toHaveValue(shareRoomUrl);
  await expectFitsPhoneWidth(page);

  // 7. Occupied: the catalogue shows Terisi after a reload (R8.2).
  await page.goto(`/pengelola/kamar/${CODE}`);
  await saveStatus(page, "Terisi");
  // public-figma-v4 Task 7 (Q4): without a filter an occupied room is no
  // longer a card; its status grid tile says Terisi, and a filter that
  // matches it shows its card with the Terisi pill.
  await page.goto("/");
  const tile = page.locator(`[data-testid="status-tile"][data-code="${CODE}"]`);
  await expect(tile).toHaveAttribute("data-status", "occupied");
  await expect(tile).toHaveAccessibleName(`Kamar ${CODE}, terisi`);
  await expect(card(page)).toHaveCount(0);
  await page.goto("/?rumah=depan");
  await expect(card(page)).toHaveAttribute("data-status", "occupied");
  await expect(card(page).locator('[data-status="occupied"]')).toHaveText("Terisi");
  await expect(card(page)).not.toContainText("Tersedia");

  // 8. Back to a draft: the room leaves the catalogue and its page is not
  // found (R8.2).
  await page.goto(`/pengelola/kamar/${CODE}`);
  await verificationRadio(page, "Draf").click();
  await expect(verification(page).getByRole("status")).toHaveText("Kamar dikembalikan ke draf.");
  await expect(verificationRadio(page, "Draf")).toHaveAttribute("aria-checked", "true");
  await page.goto("/");
  await expect(page.getByTestId("catalog-empty")).toHaveText(EMPTY_TEXT);
  await expect(card(page)).toHaveCount(0);
  await page.goto(`/kamar/${CODE}`);
  await expect(page.getByRole("heading", { name: NOT_FOUND_TEXT })).toBeVisible();

  // 9. Signs out: the panel cannot be opened again without signing in.
  // panel-figma-v4 Task 4: on a phone "Keluar" is a row of Lainnya, reached
  // from the room list by the bottom tab.
  await page.goto("/pengelola/kamar");
  await page.getByRole("navigation", { name: "Navigasi panel" }).getByRole("link", { name: "Lainnya" }).click();
  await expect(page).toHaveURL(/\/pengelola\/lainnya$/);
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(SIGN_IN_URL);
  expect(await sessionCookieOf(context, origin)).toBeUndefined();
  await page.goto("/pengelola/kamar");
  await expect(page).toHaveURL(SIGN_IN_URL);
  await expect(page.getByRole("heading", { name: "Masuk pengelola" })).toBeVisible();
  await expect(page.getByTestId("room-row")).toHaveCount(0);
});
