import { expect, test, type Page, type Request } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { FIRESTORE_DOWN_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { expectPhoneReady, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// room-management task 9 onwards: the room screens of the manager panel on a
// 360 px phone screen, against the standalone build and the emulators. Every
// room is made up (codes E2E-RM-...), none is a room of Kost Umik Susi, and
// no price is Rp600 ribu (R10.5).

// A fixed status time, so the page can be checked against its WIB text.
const OLD_STATUS_TIME = Timestamp.fromDate(new Date("2026-01-01T00:00:00.000Z"));
const OLD_STATUS_TEXT = "1 Januari 2026 pukul 07.00 WIB";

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
    expect(await rowCodes(page)).toEqual(["E2E-RM-A", "E2E-RM-B", "E2E-RM-C"]);

    const a = page.locator('[data-code="E2E-RM-A"]');
    await expect(a).toContainText("Ekonomi");
    await expect(a).toContainText("Harga belum diisi");
    await expect(a).toContainText("Belum terkonfirmasi");
    await expect(a).toContainText("Draf");
    await expect(a).toContainText("Tidak aktif");
    await expect(a).toContainText(`Status diperbarui ${OLD_STATUS_TEXT}`);
    await expect(a).toContainText("Belum ada foto");
    // Unconfirmed never reads or looks like available (R1.4, R4.5).
    await expect(a).not.toContainText("Tersedia");
    const unconfirmed = a.locator('[data-status="unconfirmed"]');
    await expect(unconfirmed).toHaveText("Belum terkonfirmasi");
    expect(await unconfirmed.getAttribute("class")).not.toMatch(/green/);
    await expect(a.getByTestId("simulated-badge")).toHaveCount(0);

    const b = page.locator('[data-code="E2E-RM-B"]');
    await expect(b).toContainText("Rp750.000 per bulan");
    await expect(b).toContainText("Terisi");
    await expect(b.getByTestId("simulated-badge")).toContainText("Data simulasi");
    await expect(b.getByTestId("simulated-badge")).toContainText("Status hunian simulasi.");

    const c = page.locator('[data-code="E2E-RM-C"]');
    await expect(c).toContainText("Standar · Kamar sudut");
    await expect(c).toContainText("Rp900.000 per bulan");
    await expect(c).toContainText("Terverifikasi");
    await expect(c).toContainText("Aktif");
    expect(await c.locator('[data-status="available"]').getAttribute("class")).toMatch(/green/);
    await expect(c.getByTestId("simulated-badge")).toHaveCount(0);
    // The cover is the thumbnail of the first photo, served with the session.
    const thumb = c.getByRole("img", { name: "Foto kamar E2E-RM-C" });
    await expect(thumb).toHaveAttribute("src", "/foto/E2E-RM-C/e2e-rm-foto-1/thumb.webp");
    await expect.poll(() => thumb.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

    await expectPhoneReady(page);

    // Each row opens the edit page of its room (R1.8).
    await expect(b).toHaveAttribute("href", "/pengelola/kamar/E2E-RM-B");
  });

  test("shows a loading view before the rooms are read (R1.7)", async ({ context, request }) => {
    const account = await signInAsManager(context);
    await seedRoom("E2E-RM-A");
    const html = await (await request.get("/pengelola/kamar", { headers: { cookie: `__session=${account.sessionCookie}` } })).text();
    expect(html).toContain("Memuat daftar kamar…");
    expect(html).toContain("E2E-RM-A");
  });

  test("is reached from the panel header (R1.9)", async ({ page, context }) => {
    await signInAsManager(context);
    await page.goto("/pengelola");
    await page.getByRole("navigation", { name: "Menu panel" }).getByRole("link", { name: "Kamar" }).click();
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
    await expect(page.getByRole("checkbox")).toHaveCount(7);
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
