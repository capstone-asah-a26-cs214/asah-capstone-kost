import { createServer, type Server } from "node:http";
import { expect, test, type Page, type Request } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { formatWibDateTime, formatWibShortDateTime } from "@/lib/room-format";
import { FIRESTORE_DOWN_SERVER, ML_STANDIN_PORT, serverUrl } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectPhoneReady, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-management task 9 onwards: the room screens of the manager panel on a
// 360 px phone screen, against the standalone build and the emulators. Every
// room is made up (codes E2E-RM-...), none is a room of Kost Umik Susi, and
// no price is Rp600 ribu (R10.5).

// A fixed status time, so the page can be checked against its WIB text.
const OLD_STATUS_TIME = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
const OLD_STATUS_TEXT = "1 Januari 2026 pukul 07.00 WIB";
const OLD_STATUS_SHORT_TEXT = "1 Jan, 07.00";

async function rowCodes(page: Page): Promise<string[]> {
  return page.getByTestId("room-row").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code") ?? ""));
}

// Firestore pointed at a closed port; started once for the failure views.
let firestoreDown: StandaloneProcess | undefined;

async function firestoreDownServer(): Promise<string> {
  firestoreDown ??= await startStandalone({
    port: FIRESTORE_DOWN_SERVER.port,
    publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
    env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
  });
  return serverUrl(FIRESTORE_DOWN_SERVER.port);
}

test.afterAll(async () => {
  await firestoreDown?.stop();
  firestoreDown = undefined;
});

test.beforeEach(async () => {
  await clearFirestore();
});

test.describe("the room list /pengelola/kamar (room-management task 9)", () => {
  test("with no rooms, says so and links to the add-room page (R1.5, R1.8)", async ({ page, context }) => {
    await signInAsManager(context);
    const response = await page.goto("/pengelola/kamar");
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
    await expect(page.getByText("Belum ada kamar.")).toBeVisible();
    await expect(page.getByTestId("room-row")).toHaveCount(0);
    await page.getByRole("link", { name: "Tambah kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
    await page.goto("/pengelola/kamar");
    await expectPhoneReady(page);
  });

  test("lists every room by code with all its fields, labels simulated rooms, and keeps unconfirmed apart from available (R1.1 to R1.4, R1.10)", async ({
    page,
    context,
  }) => {
    // Seeded out of order; the page orders by code.
    const photo = await seedPhoto("E2E-RM-C", "e2e-rm-foto-1");
    await seedRoom("E2E-RM-C", {
      name: "Kamar sudut",
      roomType: "Standar",
      monthlyPrice: 900000,
      status: "available",
      statusUpdatedAt: OLD_STATUS_TIME,
      verificationStatus: "verified",
      photos: [photo],
    });
    await seedRoom("E2E-RM-A", {
      roomType: "Ekonomi",
      monthlyPrice: null,
      status: "unconfirmed",
      statusUpdatedAt: OLD_STATUS_TIME,
      verificationStatus: "draft",
      isActive: false,
    });
    await seedRoom("E2E-RM-B", {
      roomType: "Standar",
      monthlyPrice: 750000,
      status: "occupied",
      statusUpdatedAt: OLD_STATUS_TIME,
      dataSource: "simulated",
      statusSource: "simulated",
    });

    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    // Catalogue rooms by code, then the inactive one in its own section
    // (R1.1, changed in task 16), behind the closed button of R12.2 (8
    // December 2026), opened here.
    await expect(page.getByTestId("hidden-rooms-toggle")).toHaveText("Tampilkan kamar nonaktif (1)");
    await expect(page.locator('[data-code="E2E-RM-A"]')).toBeHidden();
    await page.getByTestId("hidden-rooms-toggle").click();
    await expect(page.locator('[data-code="E2E-RM-A"]')).toBeVisible();
    expect(await rowCodes(page)).toEqual(["E2E-RM-B", "E2E-RM-C", "E2E-RM-A"]);

    const a = page.locator('[data-code="E2E-RM-A"]');
    await expect(a).toContainText("Ekonomi");
    await expect(a).toContainText("Harga belum diisi");
    await expect(a).toContainText("Belum terkonfirmasi");
    await expect(a).toContainText("Draf");
    // Its section says it is inactive; the row has no activity label, and a
    // short WIB time with the full one in its title (R1.2, task 17).
    await expect(page.getByTestId("inactive-rooms").locator('[data-code="E2E-RM-A"]')).toHaveCount(1);
    await expect(a).not.toContainText("Tidak aktif");
    await expect(a.getByTestId("status-time")).toHaveText(`Diperbarui ${OLD_STATUS_SHORT_TEXT}`);
    await expect(a.getByTestId("status-time")).toHaveAttribute("title", OLD_STATUS_TEXT);
    await expect(a).not.toContainText("Status diperbarui");
    await expect(a).toContainText("Belum ada foto");
    // Unconfirmed never reads or looks like available (R1.4, R4.5).
    await expect(a).not.toContainText("Tersedia");
    const unconfirmed = a.locator('[data-status="unconfirmed"]');
    await expect(unconfirmed).toHaveText("Belum terkonfirmasi");
    expect(await unconfirmed.getAttribute("class")).not.toMatch(/available/);
    await expect(unconfirmed.locator('[data-icon="check"]')).toHaveCount(0);
    await expect(a.getByTestId("simulated-badge")).toHaveCount(0);

    const b = page.locator('[data-code="E2E-RM-B"]');
    await expect(b).toContainText("Rp750.000 per bulan");
    // panel-figma-v4 Task 8 (R10.7): a catalogue row shows its status as the
    // checked option of the status segment, not as a pill.
    await expect(b.getByRole("radio", { name: "Terisi" })).toHaveAttribute("aria-checked", "true");
    // A small label only; the note box stays on the edit page (R1.3, task 17).
    // The label reads "Simulasi" since public-catalog task 9a.
    await expect(b.getByTestId("simulated-label")).toHaveText("Simulasi");
    await expect(b).not.toContainText("Data simulasi");
    await expect(b.getByTestId("simulated-badge")).toHaveCount(0);
    await expect(b.getByRole("note")).toHaveCount(0);
    await expect(b).not.toContainText("Status hunian simulasi.");
    await expect(b).not.toContainText("bukan data Kost Umik Susi");

    const c = page.locator('[data-code="E2E-RM-C"]');
    // panel-figma-v4 Task 8 ([turunan PF22]): the name follows the code, and
    // the type opens the facts line "tipe · AC · rumah".
    await expect(c).toContainText("E2E-RM-C · Kamar sudut");
    await expect(c).toContainText("Standar · AC · depan");
    await expect(c).toContainText("Rp900.000 per bulan");
    // A verified room carries no verification label; only drafts are marked
    // (R1.2, K17, follow-up of task 17).
    await expect(c).not.toContainText("Terverifikasi");
    await expect(c.getByTestId("verification")).toHaveCount(0);
    // An active room has no "Aktif" label either (R1.2, task 17).
    await expect(c).not.toContainText("Aktif");
    // Code and name share one line (K17, task 17; panel-figma-v4 Task 8).
    await expect(c.locator("p").first()).toHaveText("E2E-RM-C · Kamar sudut");
    expect(await c.getByRole("radio", { name: "Tersedia" }).getAttribute("class")).toMatch(/bg-available-bg/);
    await expect(c.getByTestId("simulated-label")).toHaveCount(0);
    // The cover is the thumbnail of the first photo, served with the session.
    const thumb = c.getByRole("img", { name: "Foto kamar E2E-RM-C" });
    await expect(thumb).toHaveAttribute("src", "/foto/E2E-RM-C/e2e-rm-foto-1/thumb.webp");
    await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await expectPhoneReady(page);

    // Each row opens the edit page of its room (R1.8), through its one link
    // (panel-figma-v4 R10.7).
    await expect(b.getByTestId("room-row-link")).toHaveAttribute("href", "/pengelola/kamar/E2E-RM-B");
  });

  // room-management task 16: the layout of docs/tampilan.md (R1.1, R1.11,
  // R1.12, R10.7; K16 to K18).
  test("counts only the catalogue's rooms in the chips, marks active drafts, and puts inactive rooms last in their own section (R1.1, R1.11, R1.12; panel-figma-v4 R10.6)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-T1", { status: "available" });
    await seedRoom("E2E-RM-T2", { status: "available", dataSource: "simulated", statusSource: "simulated" });
    await seedRoom("E2E-RM-U1", { status: "unconfirmed" });
    await seedRoom("E2E-RM-O1", { status: "occupied" });
    await seedRoom("E2E-RM-D1", { status: "available", verificationStatus: "draft" });
    await seedRoom("E2E-RM-D2", { status: "occupied", verificationStatus: "draft" });
    await seedRoom("E2E-RM-X1", { status: "available", isActive: false });
    await seedRoom("E2E-RM-X2", { status: "unconfirmed", verificationStatus: "draft", isActive: false });

    await signInAsManager(context);
    await page.goto("/pengelola/kamar");

    // The chip numbers equal the active verified rooms per status in the
    // emulator's documents, which are the catalogue's rooms (K16). Since
    // panel-figma-v4 Task 8 (R10.6) the numbers sit in the status chips; the
    // count boxes and their draft line left this page, and the drafts are
    // counted by the hidden-rooms button below.
    const docs = (await db().collection("rooms").get()).docs.map((doc) => doc.data());
    const shown = docs.filter((data) => data.isActive === true && data.verificationStatus === "verified");
    const chips: Record<string, string> = {};
    for (const chip of await page.getByTestId("room-list-chip").all()) {
      chips[(await chip.getAttribute("data-status")) ?? ""] = (await chip.getByTestId("room-list-chip-count").innerText()).trim();
    }
    expect(chips).toEqual({
      all: String(shown.length),
      available: String(shown.filter((data) => data.status === "available").length),
      occupied: String(shown.filter((data) => data.status === "occupied").length),
      unconfirmed: String(shown.filter((data) => data.status === "unconfirmed").length),
    });
    expect(chips).toEqual({ all: "4", available: "2", occupied: "1", unconfirmed: "1" });
    await expect(page.getByTestId("room-list-chip")).toHaveText(["Semua 4", "Tersedia 2", "Terisi 1", "Belum terkonfirmasi 1"]);
    await expect(page.getByTestId("catalog-count")).toHaveText("4 kamar di katalog.");
    await expect(page.getByTestId("room-count")).toHaveCount(0);
    await expect(page.getByTestId("draft-count")).toHaveCount(0);
    // Between the title and the list only the count line, the chips, and the
    // hint (R1.11, task 17; panel-figma-v4 R10.1).
    await expect(page.getByText(/termasuk draf/)).toHaveCount(0);
    await expect(page.getByTestId("room-list-hint")).toHaveText(
      "Ketuk status untuk mengubah langsung. Ketuk baris untuk ubah data dan foto.",
    );
    // No row carries an activity label (R1.2, task 17).
    for (const row of await page.getByTestId("room-row").all()) {
      await expect(row).not.toContainText("Aktif");
      await expect(row).not.toContainText("Tidak aktif");
    }

    // Catalogue rooms by code are the only visible rows; the active drafts by
    // code, then "Tidak aktif" by code, sit behind the button (R1.1, K18;
    // R12.1, R12.2, 8 December 2026).
    await expect(page.locator('[data-testid="room-row"]:visible')).toHaveCount(4);
    await expect(page.getByTestId("hidden-rooms-toggle")).toHaveText("Tampilkan kamar nonaktif (4)");
    await page.getByTestId("hidden-rooms-toggle").click();
    expect(await rowCodes(page)).toEqual([
      "E2E-RM-O1",
      "E2E-RM-T1",
      "E2E-RM-T2",
      "E2E-RM-U1",
      "E2E-RM-D1",
      "E2E-RM-D2",
      "E2E-RM-X1",
      "E2E-RM-X2",
    ]);
    const inactive = page.getByTestId("inactive-rooms");
    await expect(inactive.getByRole("heading", { name: "Tidak aktif" })).toBeVisible();
    expect(await inactive.getByTestId("room-row").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-code")))).toEqual([
      "E2E-RM-X1",
      "E2E-RM-X2",
    ]);
    // panel-figma-v4 [turunan PF1]: #F1F5F9 (was #EEEBE5, rgb 238, 235, 229).
    expect(await inactive.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgb(241, 245, 249)");

    // An active draft is dashed and says so in words (R1.12); a verified
    // room and an inactive draft do not.
    for (const code of ["E2E-RM-D1", "E2E-RM-D2"]) {
      const row = page.locator(`[data-code="${code}"]`);
      await expect(row.getByTestId("not-in-catalog")).toHaveText("Belum tampil di katalog");
      expect(await row.evaluate((element) => getComputedStyle(element).borderTopStyle)).toBe("dashed");
    }
    for (const code of ["E2E-RM-T1", "E2E-RM-X2"]) {
      await expect(page.locator(`[data-code="${code}"]`).getByTestId("not-in-catalog")).toHaveCount(0);
    }
    expect(await page.locator('[data-code="E2E-RM-T1"]').evaluate((element) => getComputedStyle(element).borderTopStyle)).toBe(
      "solid",
    );

    // Only a draft is marked, and "Draf" carries no check icon, so it does
    // not look like the available status (R1.2, R1.4, K17). A verified row
    // has no verification label at all (follow-up of task 17).
    await expect(page.getByTestId("verification").locator("svg")).toHaveCount(0);
    await expect(page.locator('[data-code="E2E-RM-T1"]').getByTestId("verification")).toHaveCount(0);
    await expect(page.locator('[data-code="E2E-RM-T1"]')).not.toContainText("Terverifikasi");
    await expect(page.locator('[data-code="E2E-RM-D1"]').getByTestId("verification")).toHaveText("Draf");
    for (const label of await page.getByTestId("verification").all()) await expect(label).toHaveText("Draf");
    const t2 = page.locator('[data-code="E2E-RM-T2"]');
    await expect(t2.getByTestId("simulated-label")).toHaveText("Simulasi");
    // The short label fits inside its row at 360 px (task 9a); since
    // panel-figma-v4 Task 8 it sits on the line of the status time, under
    // the status segment.
    const rowBox = await t2.boundingBox();
    const labelBox = await t2.getByTestId("simulated-label").boundingBox();
    const timeBox = await t2.getByTestId("status-time").boundingBox();
    expect(labelBox && rowBox && labelBox.x + labelBox.width <= rowBox.x + rowBox.width).toBe(true);
    expect(Math.abs((labelBox?.y ?? 0) + (labelBox?.height ?? 0) / 2 - ((timeBox?.y ?? 0) + (timeBox?.height ?? 0) / 2))).toBeLessThan(6);

    await expectPhoneReady(page);
  });

  test("says there is no draft and shows no inactive section when there is none (R1.11, K16, K18)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-T1", { status: "available" });
    await seedRoom("E2E-RM-O1", { status: "occupied" });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar");
    // panel-figma-v4 Task 8: the draft line left with the count boxes; no
    // draft and no inactive room means no "Kamar draf", no "Tidak aktif",
    // and no button (R12.3, R10.5).
    await expect(page.getByTestId("room-row").first()).toBeVisible();
    await expect(page.getByTestId("draft-rooms")).toHaveCount(0);
    await expect(page.getByTestId("inactive-rooms")).toHaveCount(0);
    await expect(page.getByTestId("hidden-rooms")).toHaveCount(0);
    await expect(page.getByTestId("room-list-chip-count")).toHaveText(["2", "1", "1", "0"]);
    await expectPhoneReady(page);
  });

  test("shows a loading view before the rooms are read (R1.7)", async ({ context, request }) => {
    const account = await signInAsManager(context);
    await seedRoom("E2E-RM-A");
    const html = await (await request.get("/pengelola/kamar", { headers: { cookie: `__session=${account.sessionCookie}` } })).text();
    expect(html).toContain("Memuat daftar kamar…");
    expect(html).toContain("E2E-RM-A");
  });

  // panel-figma-v4 Task 4: the panel header became the panel navigation.
  test("is reached from the panel navigation (R1.9)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola");
    await page.getByRole("navigation", { name: "Navigasi panel" }).getByRole("link", { name: "Kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar$/);
    await expect(page.getByRole("heading", { name: "Kamar", exact: true })).toBeVisible();
  });

  test("with Firestore out of reach, shows a failure with a retry link and never the empty text (R1.6)", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    const base = await firestoreDownServer();
    await signInAsManager(context);
    const response = await page.goto(`${base}/pengelola/kamar`);
    expect(response?.status()).toBe(200);
    // Next.js has a route announcer with role alert of its own, outside main.
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Daftar kamar belum bisa dimuat", { timeout: 30_000 });
    await expect(alert).toContainText("Layanan data sedang tidak bisa dihubungi.");
    await expect(alert.getByRole("link", { name: "Muat ulang" })).toHaveAttribute("href", "/pengelola/kamar");
    await expect(page.getByText("Belum ada kamar.")).toHaveCount(0);
    await expect(page.getByTestId("room-row")).toHaveCount(0);
    await expectPhoneReady(page);
  });
});

// Server Action requests of a page: POSTs to the page with a Next-Action header.
function actionRequests(page: Page): Request[] {
  const seen: Request[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.headers()["next-action"]) seen.push(request);
  });
  return seen;
}

// The first argument of a Server Action request, as the browser sent it.
function actionInput(request: Request): Record<string, unknown> {
  const body = JSON.parse(request.postData() ?? "[]") as unknown[];
  return body[0] as Record<string, unknown>;
}

async function fillNewRoom(
  page: Page,
  room: { code: string; roomType: string; price?: string; house?: "Rumah depan" | "Rumah belakang"; ac?: "Ada AC" | "Tanpa AC" },
) {
  await page.getByLabel("Kode kamar").fill(room.code);
  await page.getByLabel("Tipe kamar").fill(room.roomType);
  if (room.price !== undefined) await page.getByLabel("Harga per bulan (rupiah)").fill(room.price);
  await page.getByLabel(room.house ?? "Rumah belakang").check();
  await page.getByLabel(room.ac ?? "Tanpa AC").check();
}

const fieldError = (page: Page, field: string) => page.locator(`[data-field-error="${field}"]`);

test.describe("the add-room page /pengelola/kamar/baru (room-management task 10)", () => {
  test("starts with every field empty, no source field, and no price example (R2.2, R2.3, R11.2)", async ({ page, context }) => {
    await signInAsManager(context);
    const response = await page.goto("/pengelola/kamar/baru");
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByRole("heading", { name: "Tambah kamar" })).toBeVisible();
    for (const label of ["Kode kamar", "Nama kamar (opsional)", "Tipe kamar", "Harga per bulan (rupiah)"]) {
      await expect(page.getByLabel(label)).toHaveValue("");
    }
    expect(await page.getByLabel("Harga per bulan (rupiah)").getAttribute("placeholder")).toBeNull();
    for (const label of ["Rumah depan", "Rumah belakang", "Ada AC", "Tanpa AC"]) {
      await expect(page.getByLabel(label)).not.toBeChecked();
    }
    for (const checkbox of await page.getByRole("checkbox").all()) await expect(checkbox).not.toBeChecked();
    await expect(page.getByRole("checkbox")).toHaveCount(11);
    // AC is a choice bound to hasAc, never a standard facility box (R11.9).
    await expect(page.getByRole("checkbox", { name: "AC" })).toHaveCount(0);
    await expect(page.getByText("Sumber data dan sumber status: pengelola.")).toBeVisible();
    // No field for the sources, and nothing about Rp600 ribu anywhere.
    await expect(page.getByLabel(/sumber/i)).toHaveCount(0);
    const html = await page.content();
    expect(html).not.toMatch(/600[.\s]?000|600 ribu/);
    await expectPhoneReady(page);
  });

  test("shows the schema's message at each field before sending, and sends nothing (R2.4)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/baru");
    const sent = actionRequests(page);
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(fieldError(page, "code")).toHaveText("Kode kamar wajib diisi.");
    await expect(fieldError(page, "roomType")).toHaveText("Tipe kamar wajib diisi.");
    await expect(fieldError(page, "houseLocation")).toContainText("Pilih letak kamar");
    await expect(fieldError(page, "hasAc")).toHaveText("Pilih apakah kamar ber-AC atau tidak.");
    await expect(page.getByRole("main").getByRole("alert")).toContainText("Ada isian yang perlu diperbaiki.");

    // A negative price and "AC" among the other facilities.
    await fillNewRoom(page, { code: "E2E-RM-N1", roomType: "Standar", price: "-750000" });
    await page.getByRole("button", { name: "Tambah fasilitas lainnya" }).click();
    await page.getByLabel("Fasilitas lainnya 1").fill(" ac ");
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(fieldError(page, "monthlyPrice")).toHaveText("Harga per bulan tidak boleh negatif.");
    await expect(fieldError(page, "otherFacilities.0")).toHaveText("Gunakan pilihan AC, bukan fasilitas lainnya.");
    await expect(fieldError(page, "code")).toHaveCount(0);
    // Every value stays.
    await expect(page.getByLabel("Kode kamar")).toHaveValue("E2E-RM-N1");
    await expect(page.getByLabel("Harga per bulan (rupiah)")).toHaveValue("-750000");
    await expectPhoneReady(page);
    expect(sent).toEqual([]);
    expect((await db().collection("rooms").get()).size).toBe(0);
  });

  test("saves a draft room, moves to its edit page, and keeps it after a reload (R2.1, R2.7, R2.8, R2.11, R2.12)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/baru");
    const sent = actionRequests(page);
    await fillNewRoom(page, { code: "e2e-rm-baru", roomType: "Standar", price: "750.000", house: "Rumah depan", ac: "Ada AC" });
    await page.getByLabel("Nama kamar (opsional)").fill("Kamar jendela");
    await page.getByLabel("Kasur").check();
    await page.getByLabel("Wi-Fi").check();
    await page.getByRole("button", { name: "Tambah fasilitas lainnya" }).click();
    await page.getByLabel("Fasilitas lainnya 1").fill("Rak sepatu");
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-RM-BARU$/);

    expect(sent).toHaveLength(1);
    const input = actionInput(sent[0]);
    expect(input.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(input).toMatchObject({ dataSource: "manager", statusSource: "manager", monthlyPrice: 750000 });

    const stored = (await db().doc("rooms/E2E-RM-BARU").get()).data();
    expect(stored).toMatchObject({
      name: "Kamar jendela",
      roomType: "Standar",
      monthlyPrice: 750000,
      facilities: ["bed", "wifi"],
      otherFacilities: ["Rak sepatu"],
      houseLocation: "front",
      hasAc: true,
      status: "unconfirmed",
      verificationStatus: "draft",
      isActive: true,
      dataSource: "manager",
      statusSource: "manager",
    });

    // A second room of the same type (R2.7), then both are in the list after
    // a reload (R2.11).
    await page.goto("/pengelola/kamar/baru");
    await fillNewRoom(page, { code: "E2E-RM-BARU2", roomType: "Standar" });
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-RM-BARU2$/);
    await page.goto("/pengelola/kamar");
    await page.reload();
    expect(await rowCodes(page)).toEqual(["E2E-RM-BARU", "E2E-RM-BARU2"]);
    await expect(page.locator('[data-code="E2E-RM-BARU2"]')).toContainText("Harga belum diisi");
  });

  test("refuses a code that is taken, names it, keeps the values, and leaves the room alone (R2.6)", async ({ page, context }) => {
    await seedRoom("E2E-RM-ADA", { roomType: "Lama", monthlyPrice: 900000 });
    const before = (await db().doc("rooms/E2E-RM-ADA").get()).data();
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/baru");
    await fillNewRoom(page, { code: "E2E-RM-ADA", roomType: "Baru", price: "750000" });
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(fieldError(page, "code")).toContainText("E2E-RM-ADA");
    await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
    await expect(page.getByLabel("Tipe kamar")).toHaveValue("Baru");
    await expect(page.getByLabel("Harga per bulan (rupiah)")).toHaveValue("750000");
    expect((await db().doc("rooms/E2E-RM-ADA").get()).data()).toEqual(before);
    await expectPhoneReady(page);
  });

  test("after an answer that does not arrive (503), saving again sends the same request ID and makes one room (R2.9)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/baru");
    const sent = actionRequests(page);
    let cutOff = true;
    // The first save reaches the server and is stored, but the browser gets
    // a 503 instead of the answer, as when a proxy or a deadline cuts it off.
    await page.route("**/pengelola/kamar/baru", async (route) => {
      if (route.request().method() === "POST" && cutOff) {
        cutOff = false;
        await route.fetch();
        await route.fulfill({ status: 503, contentType: "text/plain", body: "Service Unavailable" });
        return;
      }
      await route.fallback();
    });
    await fillNewRoom(page, { code: "E2E-RM-ULANG", roomType: "Standar" });
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("belum pasti kamar ini tersimpan");
    await expect(page).toHaveURL(/\/pengelola\/kamar\/baru$/);
    await expect(page.getByLabel("Kode kamar")).toHaveValue("E2E-RM-ULANG");
    expect((await db().doc("rooms/E2E-RM-ULANG").get()).exists).toBe(true);
    await expectPhoneReady(page);

    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-RM-ULANG$/);
    expect(sent).toHaveLength(2);
    expect(actionInput(sent[1]).requestId).toBe(actionInput(sent[0]).requestId);
    expect((await db().collection("rooms").get()).size).toBe(1);
  });

  test("sends one request for two quick presses, and shows the saving state (R2.10)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/baru");
    const sent = actionRequests(page);
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/pengelola/kamar/baru", async (route) => {
      if (route.request().method() === "POST") await held;
      await route.fallback();
    });
    await fillNewRoom(page, { code: "E2E-RM-GANDA", roomType: "Standar" });
    const button = page.getByRole("button", { name: /Simpan kamar|Menyimpan…/ });
    await button.click();
    await expect(page.getByRole("button", { name: "Menyimpan…" })).toBeDisabled();
    await button.click({ force: true }).catch(() => {});
    await page.getByLabel("Kode kamar").press("Enter").catch(() => {});
    release();
    await expect(page).toHaveURL(/\/pengelola\/kamar\/E2E-RM-GANDA$/);
    expect(sent).toHaveLength(1);
  });

  test("with Firestore out of reach, shows the service message and keeps the values and the request ID (R2.9)", async ({ page, context }) => {
    test.setTimeout(120_000);
    const base = await firestoreDownServer();
    await signInAsManager(context);
    await page.goto(`${base}/pengelola/kamar/baru`);
    const sent = actionRequests(page);
    await fillNewRoom(page, { code: "E2E-RM-MATI", roomType: "Standar" });
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    const alert = page.getByRole("main").getByRole("alert");
    await expect(alert).toContainText("Layanan data sedang tidak bisa dihubungi.", { timeout: 60_000 });
    await expect(page).toHaveURL(`${base}/pengelola/kamar/baru`);
    await expect(page.getByLabel("Kode kamar")).toHaveValue("E2E-RM-MATI");
    await expectPhoneReady(page);
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(page.getByRole("button", { name: "Menyimpan…" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Simpan kamar" })).toBeEnabled({ timeout: 60_000 });
    await expect(alert).toContainText("Layanan data sedang tidak bisa dihubungi.");
    expect(sent).toHaveLength(2);
    expect(actionInput(sent[1]).requestId).toBe(actionInput(sent[0]).requestId);
  });
});

// A room document in the shape from before the standard facilities
// (room-management R11.8), written as it is: seedRoom checks the new shape.
async function seedOldShapeRoom(code: string): Promise<void> {
  const now = Timestamp.now();
  await db()
    .doc(`rooms/${code}`)
    .set({
      name: null,
      roomType: "Lama",
      monthlyPrice: 750000,
      facilities: ["Kasur", "Lemari"],
      houseLocation: "back",
      hasAc: false,
      status: "available",
      statusSource: "manager",
      statusUpdatedAt: now,
      dataSource: "manager",
      verificationStatus: "verified",
      isActive: true,
      photos: [],
      createRequestId: "00000000-0000-4000-8000-000000000001",
      createdAt: now,
      updatedAt: now,
    });
}

const editForm = (page: Page) => page.getByRole("form", { name: "Data kamar" });

test.describe("the edit page /pengelola/kamar/{code} (room-management task 11)", () => {
  test("answers an unknown code with the not-found page and a link to the list (R3.2)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-TIDAK-ADA");
    await expect(page.getByRole("heading", { name: "Kamar tidak ditemukan." })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ke daftar kamar" })).toHaveAttribute("href", "/pengelola/kamar");
    await expectPhoneReady(page);
  });

  test("shows the stored room with the code and sources as text, and sends only the changed field (R3.1, R3.3, R3.5, R3.7)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-UBAH", {
      name: "Kamar sudut",
      roomType: "Standar",
      monthlyPrice: 750000,
      facilities: ["bed", "desk"],
      otherFacilities: ["Rak sepatu"],
      houseLocation: "back",
      hasAc: false,
      statusSource: "interview",
    });
    await signInAsManager(context);
    const response = await page.goto("/pengelola/kamar/E2E-RM-UBAH");
    expect(response?.headers()["cache-control"] ?? "").toContain("no-store");
    await expect(page.getByRole("heading", { name: "Kamar E2E-RM-UBAH" })).toBeVisible();
    await expect(page.getByTestId("room-code")).toHaveText("E2E-RM-UBAH");
    await expect(page.getByLabel("Kode kamar")).toHaveCount(0);
    await expect(page.getByTestId("data-source")).toHaveText("Pengelola");
    await expect(page.getByTestId("status-source")).toHaveText("Wawancara tim");
    await expect(page.getByTestId("simulated-badge")).toHaveCount(0);
    // Status comes first, the part the manager changes most (R3.8, task 17).
    // A web-first assertion that retries: "Perkiraan harga pasar" streams in
    // through Suspense, so a one-time allInnerTexts() read could miss it
    // (catalog-reach R10.2, the intermittent failure).
    // panel-figma-v4 Task 11 (R13.1, K16): eight cards, in the order of
    // Figma 28:438.
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "Status kamar",
      "Foto kamar",
      "Data kamar",
      "Fasilitas kamar",
      "Perkiraan harga pasar",
      "Verifikasi",
      "Keaktifan",
      "Sumber data",
    ]);

    const form = editForm(page);
    await expect(form.getByLabel("Nama kamar (opsional)")).toHaveValue("Kamar sudut");
    await expect(form.getByLabel("Tipe kamar")).toHaveValue("Standar");
    await expect(form.getByLabel("Harga per bulan (rupiah)")).toHaveValue("750000");
    await expect(form.getByLabel("Rumah belakang")).toBeChecked();
    await expect(form.getByLabel("Tanpa AC")).toBeChecked();
    await expect(form.getByLabel("Kasur")).toBeChecked();
    await expect(form.getByLabel("Meja belajar")).toBeChecked();
    await expect(form.getByLabel("Lemari")).not.toBeChecked();
    await expect(form.getByLabel("Fasilitas lainnya 1")).toHaveValue("Rak sepatu");
    await expect(form.getByLabel(/sumber/i)).toHaveCount(0);
    await expectPhoneReady(page);

    const sent = actionRequests(page);
    await form.getByLabel("Harga per bulan (rupiah)").fill("900.000");
    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.getByRole("status")).toHaveText("Perubahan tersimpan.");
    expect(sent).toHaveLength(1);
    expect(actionInput(sent[0])).toEqual({ code: "E2E-RM-UBAH", patch: { monthlyPrice: 900000 } });
    const stored = (await db().doc("rooms/E2E-RM-UBAH").get()).data();
    expect(stored).toMatchObject({ monthlyPrice: 900000, roomType: "Standar", statusSource: "interview", dataSource: "manager" });

    // Still there after a reload, and the public room page shows it (R3.5).
    await page.reload();
    await expect(editForm(page).getByLabel("Harga per bulan (rupiah)")).toHaveValue("900000");
    await page.goto("/kamar/E2E-RM-UBAH");
    // public-figma-v4 Task 11 (design.md 6.5 [asumsi Task 11] (e)): below
    // 1024 px the price shows in the bar; the summary keeps the same text.
    await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp900.000");
    await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();
    await expect(page.getByTestId("room-price")).toHaveText("Rp900.000 per bulan");
  });

  test("sends nothing when nothing changed, and shows the schema's message (R3.3)", async ({ page, context }) => {
    await seedRoom("E2E-RM-SAMA");
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-SAMA");
    const sent = actionRequests(page);
    // A space after the type is not a change.
    await editForm(page).getByLabel("Tipe kamar").fill("Standar ");
    await editForm(page).getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editForm(page).getByRole("alert")).toHaveText("Belum ada kolom yang diubah. Ubah minimal satu kolom.");
    expect(sent).toEqual([]);
  });

  test("shows a failure and keeps the values: a room removed meanwhile, then a lost connection (R3.4)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-HILANG");
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-HILANG");
    const form = editForm(page);
    await form.getByLabel("Tipe kamar").fill("Besar");

    await page.route("**/pengelola/kamar/E2E-RM-HILANG", (route) =>
      route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback(),
    );
    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.getByRole("alert")).toHaveText(
      "Permintaan tidak sampai ke server atau jawabannya terputus. Periksa sambungan, lalu coba lagi.",
    );
    await expect(form.getByLabel("Tipe kamar")).toHaveValue("Besar");
    await page.unroute("**/pengelola/kamar/E2E-RM-HILANG");

    // The document goes away after the page was read: a real NOT_FOUND.
    await db().doc("rooms/E2E-RM-HILANG").delete();
    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.getByRole("alert")).toHaveText("Kamar dengan kode E2E-RM-HILANG tidak ditemukan.");
    await expect(form.getByLabel("Tipe kamar")).toHaveValue("Besar");
    expect((await db().doc("rooms/E2E-RM-HILANG").get()).exists).toBe(false);
    await expectPhoneReady(page);
  });

  test("labels a simulated room at the top and keeps its sources after a save (R3.7, R4.8, R5.7)", async ({ page, context }) => {
    await seedRoom("E2E-RM-SIM", { dataSource: "simulated", statusSource: "simulated", roomType: "Standar" });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-SIM");
    const badge = page.getByTestId("simulated-badge").first();
    await expect(badge).toContainText("Data simulasi");
    await expect(badge).toContainText("tambah kamar baru dengan kode lain");
    // The label comes before the form.
    await expect(editForm(page)).toBeVisible();
    const labelFirst = await page.evaluate(() => {
      const label = document.querySelector('[data-testid="simulated-badge"]');
      const form = document.querySelector('form[aria-label="Data kamar"]');
      return Boolean(label && form && label.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(labelFirst).toBe(true);
    await expect(page.getByTestId("data-source")).toHaveText("Simulasi");

    await editForm(page).getByLabel("Tipe kamar").fill("Besar");
    await editForm(page).getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editForm(page).getByRole("status")).toHaveText("Perubahan tersimpan.");
    expect((await db().doc("rooms/E2E-RM-SIM").get()).data()).toMatchObject({
      roomType: "Besar",
      dataSource: "simulated",
      statusSource: "simulated",
    });
    await page.reload();
    await expect(page.getByTestId("simulated-badge").first()).toContainText("Data simulasi");
    await expectPhoneReady(page);
  });

  test("explains a document with the old facilities, then saves it with its facilities (R11.8, K15)", async ({ page, context }) => {
    await seedOldShapeRoom("E2E-RM-LAMA");
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-LAMA");
    const form = editForm(page);
    // The old texts read as other facilities (K9).
    await expect(form.getByLabel("Fasilitas lainnya 1")).toHaveValue("Kasur");
    await expect(form.getByLabel("Fasilitas lainnya 2")).toHaveValue("Lemari");

    const sent = actionRequests(page);
    await form.getByLabel("Harga per bulan (rupiah)").fill("900000");
    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.locator('[data-field-error="facilities"]')).toContainText(
      "Fasilitas kamar ini masih tersimpan dengan bentuk lama",
    );
    await expect(form.getByRole("alert")).toBeVisible();
    await expect(form.getByLabel("Harga per bulan (rupiah)")).toHaveValue("900000");
    expect((await db().doc("rooms/E2E-RM-LAMA").get()).data()).toMatchObject({ monthlyPrice: 750000, facilities: ["Kasur", "Lemari"] });
    await expectPhoneReady(page);

    // The manager moves the old texts to the boxes, and saves again.
    await form.getByLabel("Kasur").check();
    await form.getByLabel("Lemari").check();
    await form.getByRole("button", { name: "Hapus" }).nth(1).click();
    await form.getByRole("button", { name: "Hapus" }).nth(0).click();
    await form.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(form.getByRole("status")).toHaveText("Perubahan tersimpan.");
    expect(actionInput(sent[1])).toEqual({
      code: "E2E-RM-LAMA",
      patch: { monthlyPrice: 900000, facilities: ["bed", "wardrobe"], otherFacilities: [] },
    });
    expect((await db().doc("rooms/E2E-RM-LAMA").get()).data()).toMatchObject({
      monthlyPrice: 900000,
      facilities: ["bed", "wardrobe"],
      otherFacilities: [],
    });
  });
});

// panel-figma-v4 Task 11 (R13.2, R13.6; [turunan PF25]): the status card with
// the segment of the room list, the layout's notice, and the verification
// segment of the edit page.
const statusCard = (page: Page) => page.getByRole("region", { name: "Status kamar" });
const statusRadio = (page: Page, code: string, name: string) =>
  page.getByRole("radiogroup", { name: `Status kamar ${code}` }).getByRole("radio", { name, exact: true });
const statusNotice = (page: Page) => page.locator("[data-status-toast]");
const verificationRadio = (page: Page, code: string, name: "Draf" | "Terverifikasi") =>
  page.getByRole("radiogroup", { name: `Verifikasi kamar ${code}` }).getByRole("radio", { name, exact: true });

const PUBLIC_NOT_FOUND = "Kamar atau halaman tidak ditemukan.";

// The heading of the public room page, read in a second tab, so the panel
// page stays as it is. notFound() inside Suspense still answers 200 (task
// 18), so the heading is what tells the two apart.
async function publicHeading(page: Page, code: string): Promise<string> {
  const other = await page.context().newPage();
  try {
    await other.goto(`/kamar/${code}`);
    const heading = other.locator("h1");
    await expect(heading).toHaveText(new RegExp(`^(Kamar ${code}|${PUBLIC_NOT_FOUND.replace(".", "\\.")})`));
    return (await heading.textContent()) ?? "";
  } finally {
    await other.close();
  }
}

// The WIB text of a stored moment, as the page writes it: in full on the
// edit page, short in the list (task 17).
async function storedTimeText(code: string, field: "statusUpdatedAt", form: "full" | "short" = "full"): Promise<string> {
  const value = (await db().doc(`rooms/${code}`).get()).get(field) as Timestamp;
  const iso = value.toDate().toISOString();
  return (form === "short" ? formatWibShortDateTime(iso) : formatWibDateTime(iso))!;
}

test.describe("status, verification, and activity on the edit page (room-management task 12)", () => {
  // panel-figma-v4 Task 11 (R13.2, R13.13, K15): the status is the segment of
  // the room list, saved on tap; "Status masih benar" saves the same status
  // again. Replaces the radio rows with "Simpan status".
  test("saves each of the three statuses with its time, and the same status again with a new time (R4.1 to R4.3, R4.7)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-STATUS", { status: "unconfirmed", statusUpdatedAt: OLD_STATUS_TIME, statusSource: "interview" });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-STATUS");
    const card = statusCard(page);
    await expect(statusRadio(page, "E2E-RM-STATUS", "Belum terkonfirmasi")).toHaveAttribute("aria-checked", "true");
    await expect(card.getByTestId("status-time")).toHaveText(`Diperbarui ${OLD_STATUS_TEXT}`);
    for (const label of ["Tersedia", "Terisi", "Belum terkonfirmasi"]) await expect(statusRadio(page, "E2E-RM-STATUS", label)).toBeVisible();
    await expectPhoneReady(page);

    for (const [label, value] of [
      ["Tersedia", "available"],
      ["Terisi", "occupied"],
      ["Belum terkonfirmasi", "unconfirmed"],
    ] as const) {
      const before = (await db().doc("rooms/E2E-RM-STATUS").get()).get("statusUpdatedAt") as Timestamp;
      await statusRadio(page, "E2E-RM-STATUS", label).click();
      await expect.poll(async () => (await db().doc("rooms/E2E-RM-STATUS").get()).get("status")).toBe(value);
      await expect(statusNotice(page)).toContainText("Status E2E-RM-STATUS disimpan. Katalog sudah diperbarui.");
      await expect(statusNotice(page).getByRole("button", { name: "Urungkan" })).toBeVisible();
      await expect(statusRadio(page, "E2E-RM-STATUS", label)).toHaveAttribute("aria-checked", "true");
      const stored = (await db().doc("rooms/E2E-RM-STATUS").get()).data()!;
      // A room that is not simulated gets the manager as its status source.
      expect(stored.statusSource).toBe("manager");
      expect((stored.statusUpdatedAt as Timestamp).toMillis()).toBeGreaterThan(before.toMillis());
      await expect(card.getByTestId("status-time")).toHaveText(`Diperbarui ${await storedTimeText("E2E-RM-STATUS", "statusUpdatedAt")}`);
    }
    await expect(page.getByTestId("status-source")).toHaveText("Pengelola");

    // The same status again renews its time (R4.3), with "Status masih
    // benar" (K15); tapping the chosen option sends nothing.
    const sent = actionRequests(page);
    const before = (await db().doc("rooms/E2E-RM-STATUS").get()).get("statusUpdatedAt") as Timestamp;
    await statusRadio(page, "E2E-RM-STATUS", "Belum terkonfirmasi").click();
    await card.getByRole("button", { name: "Status masih benar" }).click();
    await expect.poll(async () => ((await db().doc("rooms/E2E-RM-STATUS").get()).get("statusUpdatedAt") as Timestamp).toMillis()).toBeGreaterThan(
      before.toMillis(),
    );
    expect((await db().doc("rooms/E2E-RM-STATUS").get()).get("status")).toBe("unconfirmed");
    expect(sent).toHaveLength(1);
    expect(actionInput(sent[0])).toEqual({ code: "E2E-RM-STATUS", status: "unconfirmed", availableFrom: null });
    // The notice of "Status masih benar" has no "Urungkan".
    await expect(statusNotice(page).getByRole("button", { name: "Urungkan" })).toHaveCount(0);
    await expect(statusNotice(page)).toContainText("Status E2E-RM-STATUS disimpan. Katalog sudah diperbarui.");
    await expect(card.getByTestId("status-time")).toHaveText(`Diperbarui ${await storedTimeText("E2E-RM-STATUS", "statusUpdatedAt")}`);
  });

  test("keeps the sources of a simulated room when its status changes (R4.8)", async ({ page, context }) => {
    await seedRoom("E2E-RM-STSIM", { dataSource: "simulated", statusSource: "simulated", status: "available" });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-STSIM");
    await statusRadio(page, "E2E-RM-STSIM", "Terisi").click();
    await expect(statusNotice(page)).toContainText("Status E2E-RM-STSIM disimpan.");
    await expect(statusRadio(page, "E2E-RM-STSIM", "Terisi")).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await db().doc("rooms/E2E-RM-STSIM").get()).data()).toMatchObject({
      status: "occupied",
      dataSource: "simulated",
      statusSource: "simulated",
    });
    await expect(page.getByTestId("status-source")).toHaveText("Simulasi");
  });

  test("shows the failure and the stored status when saving fails (R4.6)", async ({ page, context }) => {
    await seedRoom("E2E-RM-STGAGAL", { status: "available", statusUpdatedAt: OLD_STATUS_TIME });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-STGAGAL");
    const card = statusCard(page);

    await page.route("**/pengelola/kamar/E2E-RM-STGAGAL", (route) =>
      route.request().method() === "POST" ? route.abort("internetdisconnected") : route.fallback(),
    );
    await statusRadio(page, "E2E-RM-STGAGAL", "Terisi").click();
    await expect(statusNotice(page).getByRole("alert")).toContainText("Permintaan tidak sampai ke server");
    await expect(statusRadio(page, "E2E-RM-STGAGAL", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await expect(card.getByTestId("status-time")).toHaveText(`Diperbarui ${OLD_STATUS_TEXT}`);
    await page.unroute("**/pengelola/kamar/E2E-RM-STGAGAL");

    // A real failure from the server: the room went away meanwhile.
    await db().doc("rooms/E2E-RM-STGAGAL").delete();
    await statusRadio(page, "E2E-RM-STGAGAL", "Belum terkonfirmasi").click();
    await expect(statusNotice(page).getByRole("alert")).toHaveText("Kamar dengan kode E2E-RM-STGAGAL tidak ditemukan.");
    await expect(statusRadio(page, "E2E-RM-STGAGAL", "Tersedia")).toHaveAttribute("aria-checked", "true");
    expect((await db().doc("rooms/E2E-RM-STGAGAL").get()).exists).toBe(false);
    await expectPhoneReady(page);
  });

  test("refuses to verify a room without a price, then verifies it and puts it back to draft (R5.1 to R5.6)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-VERIF", {
      verificationStatus: "draft",
      monthlyPrice: null,
      dataSource: "simulated",
      statusSource: "simulated",
    });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-VERIF");
    // panel-figma-v4 Task 11 (R13.6, Q5): the Draf/Terverifikasi segment,
    // saved on tap, replaces "Tandai terverifikasi" and "Kembalikan ke draf".
    const section = page.getByRole("region", { name: "Verifikasi" });
    await expect(verificationRadio(page, "E2E-RM-VERIF", "Draf")).toHaveAttribute("aria-checked", "true");
    await expect(section).toContainText("Kamar draf tidak tampil di katalog.");
    await expect(section.getByTestId("simulated-badge")).toContainText("Data simulasi");
    await expectPhoneReady(page);

    await verificationRadio(page, "E2E-RM-VERIF", "Terverifikasi").click();
    await expect(section.getByRole("alert")).toContainText("Isi harga per bulan sebelum kamar ditandai terverifikasi.");
    // Refused: the segment is back on Draf.
    await expect(verificationRadio(page, "E2E-RM-VERIF", "Draf")).toHaveAttribute("aria-checked", "true");
    expect((await db().doc("rooms/E2E-RM-VERIF").get()).get("verificationStatus")).toBe("draft");
    expect(await publicHeading(page, "E2E-RM-VERIF")).toBe(PUBLIC_NOT_FOUND);

    // With a price it can be verified, and the room page shows it (R5.3).
    await editForm(page).getByLabel("Harga per bulan (rupiah)").fill("750000");
    await editForm(page).getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(editForm(page).getByRole("status")).toHaveText("Perubahan tersimpan.");
    await verificationRadio(page, "E2E-RM-VERIF", "Terverifikasi").click();
    await expect(section.getByRole("status")).toHaveText("Kamar ditandai terverifikasi.");
    await expect(verificationRadio(page, "E2E-RM-VERIF", "Terverifikasi")).toHaveAttribute("aria-checked", "true");
    await page.goto("/kamar/E2E-RM-VERIF");
    await expect(page.getByRole("heading", { name: /Kamar E2E-RM-VERIF/ })).toBeVisible();

    // Back to draft: the room page answers not found (R5.4).
    await page.goto("/pengelola/kamar/E2E-RM-VERIF");
    await verificationRadio(page, "E2E-RM-VERIF", "Draf").click();
    await expect(page.getByRole("region", { name: "Verifikasi" }).getByRole("status")).toHaveText("Kamar dikembalikan ke draf.");
    await expect(verificationRadio(page, "E2E-RM-VERIF", "Draf")).toHaveAttribute("aria-checked", "true");
    await page.goto("/kamar/E2E-RM-VERIF");
    await expect(page.getByRole("heading", { name: "Kamar atau halaman tidak ditemukan." })).toBeVisible();
  });

  test("takes a room out after a confirmation, and keeps it when the confirmation is cancelled (R6.1 to R6.3)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-NONAKTIF", { verificationStatus: "verified", status: "available" });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-NONAKTIF");
    const section = page.getByRole("region", { name: "Keaktifan" });
    await expect(section.getByTestId("activity")).toHaveText("Aktif");

    await section.getByRole("button", { name: "Nonaktifkan" }).click();
    const dialog = page.getByRole("dialog", { name: "Nonaktifkan kamar E2E-RM-NONAKTIF?" });
    await expect(dialog).toBeVisible();
    await expectFitsPhoneWidth(page);
    await dialog.getByRole("button", { name: "Batal" }).click();
    await expect(dialog).toBeHidden();
    expect((await db().doc("rooms/E2E-RM-NONAKTIF").get()).get("isActive")).toBe(true);

    await section.getByRole("button", { name: "Nonaktifkan" }).click();
    await dialog.getByRole("button", { name: "Ya, nonaktifkan" }).click();
    await expect(section.getByTestId("activity")).toHaveText("Tidak aktif");
    await expect(section.getByRole("status")).toHaveText("Kamar dinonaktifkan dan tidak tampil di katalog.");
    const stored = (await db().doc("rooms/E2E-RM-NONAKTIF").get()).data()!;
    expect(stored).toMatchObject({ isActive: false, verificationStatus: "verified", status: "available" });
    expect(await publicHeading(page, "E2E-RM-NONAKTIF")).toBe(PUBLIC_NOT_FOUND);
    await expectPhoneReady(page);
  });

  test("makes an inactive room active as unconfirmed with a new time on the screen, keeping its verification (R6.4 to R6.6)", async ({
    page,
    context,
  }) => {
    await seedRoom("E2E-RM-AKTIF", {
      isActive: false,
      status: "available",
      statusUpdatedAt: OLD_STATUS_TIME,
      verificationStatus: "verified",
    });
    await signInAsManager(context);
    await page.goto("/pengelola/kamar/E2E-RM-AKTIF");
    const section = page.getByRole("region", { name: "Keaktifan" });
    await expect(section.getByTestId("activity")).toHaveText("Tidak aktif");
    await expect(section).toContainText("status kamar menjadi Belum terkonfirmasi dengan waktu baru");
    await expect(statusRadio(page, "E2E-RM-AKTIF", "Tersedia")).toHaveAttribute("aria-checked", "true");
    await expect(statusCard(page).getByTestId("status-time")).toHaveText(`Diperbarui ${OLD_STATUS_TEXT}`);

    await section.getByRole("button", { name: "Aktifkan kembali" }).click();
    await expect(section.getByTestId("activity")).toHaveText("Aktif");
    await expect(statusRadio(page, "E2E-RM-AKTIF", "Belum terkonfirmasi")).toHaveAttribute("aria-checked", "true");
    const newTime = await storedTimeText("E2E-RM-AKTIF", "statusUpdatedAt");
    expect(newTime).not.toBe(OLD_STATUS_TEXT);
    await expect(statusCard(page).getByTestId("status-time")).toHaveText(`Diperbarui ${newTime}`);
    await expect(verificationRadio(page, "E2E-RM-AKTIF", "Terverifikasi")).toHaveAttribute("aria-checked", "true");
    expect((await db().doc("rooms/E2E-RM-AKTIF").get()).data()).toMatchObject({
      isActive: true,
      status: "unconfirmed",
      verificationStatus: "verified",
    });
    // Verified and active again, so the room page shows it, as unconfirmed.
    expect(await publicHeading(page, "E2E-RM-AKTIF")).toMatch(/^Kamar E2E-RM-AKTIF/);
    await expectPhoneReady(page);

    // The list shows the same status and time, the time in its short form
    // with the full one in its title (R1.2, task 17).
    await page.goto("/pengelola/kamar");
    const row = page.locator('[data-code="E2E-RM-AKTIF"]');
    // panel-figma-v4 Task 8: the status is the checked option of the segment.
    await expect(row.getByRole("radio", { name: "Belum terkonfirmasi" })).toHaveAttribute("aria-checked", "true");
    await expect(row.getByTestId("status-time")).toHaveText(
      `Diperbarui ${await storedTimeText("E2E-RM-AKTIF", "statusUpdatedAt", "short")}`,
    );
    await expect(row.getByTestId("status-time")).toHaveAttribute("title", newTime);
  });
});

// room-management task 15 (R10.3; project-foundation 14.9, 14.10): adding
// and changing a room while kost-ml is down. As in e2e/ml-down.spec.ts, a
// stand-in kost-ml on the port of ML_BASE_URL first proves that the build
// reaches it; while it answers, the room screens never call it; then it is
// shut down and the same screens still work.
let mlStandIn: Server | null = null;
const mlSeen: string[] = [];

async function startMlStandIn(): Promise<void> {
  mlStandIn = createServer((request, response) => {
    mlSeen.push(`${request.method} ${request.url}`);
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    mlStandIn!.once("error", reject);
    mlStandIn!.listen(ML_STANDIN_PORT, "127.0.0.1", () => resolve());
  });
}

async function stopMlStandIn(): Promise<void> {
  if (!mlStandIn) return;
  const closing = mlStandIn;
  mlStandIn = null;
  closing.closeAllConnections();
  await new Promise<void>((resolve) => closing.close(() => resolve()));
}

// Adds a room, changes its price and its status, and finds it in the list.
async function addAndChangeRoom(page: Page, code: string): Promise<void> {
  await page.goto("/pengelola/kamar/baru");
  await fillNewRoom(page, { code, roomType: "Standar", price: "750.000" });
  await page.getByRole("button", { name: "Simpan kamar" }).click();
  await expect(page).toHaveURL(new RegExp(`/pengelola/kamar/${code}$`));

  const form = editForm(page);
  await form.getByLabel("Harga per bulan (rupiah)").fill("900.000");
  await form.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(form.getByRole("status")).toHaveText("Perubahan tersimpan.");

  // panel-figma-v4 Task 11: the status segment, saved on tap.
  await statusRadio(page, code, "Tersedia").click();
  await expect(statusNotice(page)).toContainText(`Status ${code} disimpan. Katalog sudah diperbarui.`);

  await page.goto("/pengelola/kamar");
  await expect(page.locator(`[data-code="${code}"]`)).toContainText("Tersedia");
  expect((await db().doc(`rooms/${code}`).get()).data()).toMatchObject({ monthlyPrice: 900000, status: "available" });
}

test.describe("the room screens with kost-ml down (room-management task 15)", () => {
  test.afterEach(async () => {
    await stopMlStandIn();
    mlSeen.length = 0;
  });

  test("adds and changes a room while kost-ml answers and while it is down, and never calls it (R10.3)", async ({
    page,
    context,
    request,
  }) => {
    // The stand-in answers, and the build reaches it through the warm-up.
    await startMlStandIn();
    expect((await request.post("/api/chat/warmup")).status()).toBe(200);
    expect(mlSeen).toEqual(["POST /chat/suggestions"]);
    mlSeen.length = 0;

    await signInAsManager(context);
    await addAndChangeRoom(page, "E2E-RM-ML1");
    expect(mlSeen).toEqual([]);

    // kost-ml is down.
    await stopMlStandIn();
    await addAndChangeRoom(page, "E2E-RM-ML2");
  });
});
