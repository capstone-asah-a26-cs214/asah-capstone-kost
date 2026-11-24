import { createHash, randomInt, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import sharp from "sharp";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { E2E_BUCKET, E2E_PROJECT_ID, RESTART_SERVER, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import {
  fileSnapshot,
  portRefuses,
  processAlive,
  rawRequest,
  snapshotChanges,
  STANDALONE_DIR,
  startStandalone,
  type StandaloneProcess,
} from "./standalone-process";

// Task 56 (requirements 20.6, 20.7): the standalone build, run on this PC
// against the emulators without a container.
//
// 1. A photo uploaded to the running build yields its three derivatives.
// 2. The process is then stopped for real (child.kill(), which on Windows
//    ends it at once) and started again from the same build. The session
//    cookie made before the stop is still accepted, and the rooms and the
//    photo are still there, because nothing lives in the memory of the
//    process.
// 3. What the build writes to its own disk (owner's decision, 22 November
//    2026; [turunan] T61): Next.js 16.4.6 stores the static shell of a page
//    under .next/server/route-cache the first time the page is served, and
//    again after revalidatePath. Files may appear only there, and none may
//    hold room or session data. The rooms carry made-up markers unique to
//    this run, and the room page is checked to show them, so the check of
//    the written files means something.
//
// The container half of 20.6 and 20.7 is "diuji lewat Cloud Build saat
// deploy", in spec 12. Made-up rooms: E2E-ULANG, a draft, so its photo is
// served only with a manager session; E2E-ULANG-PUB, public.

const DRAFT = "E2E-ULANG";
const PUBLIC = "E2E-ULANG-PUB";
const PORT = RESTART_SERVER.port;
const ORIGIN = serverUrl(PORT);
const BOUNDARY = "batas-uji-ulang";
const PANEL_TITLE = "Ringkasan kamar";
// The sizes of design.md, "Unggah foto" (THUMB_MAX_WIDTH, LARGE_MAX_WIDTH,
// OG_WIDTH and OG_HEIGHT in lib/server/photos.ts, which is server-only).
const THUMB_MAX_WIDTH = 480;
const LARGE_MAX_WIDTH = 1280;
const OG_SIZE = { width: 1200, height: 630 };
const ROUTE_CACHE = ".next/server/route-cache/";

const tag = randomUUID().slice(0, 8);
const price = 700_000 + randomInt(10_000, 99_999);
const MARKERS = {
  roomType: `TipeUlang${tag}`,
  name: `NamaUlang${tag}`,
  facility: `FasilitasUlang${tag}`,
  price: String(price),
  priceFormatted: price.toLocaleString("id-ID"),
};

const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

function bucket() {
  const app = getApps()[0] ?? initializeApp({ projectId: E2E_PROJECT_ID });
  return getStorage(app).bucket(E2E_BUCKET);
}

async function madeUpJpeg(color: string): Promise<Buffer> {
  return sharp({ create: { width: 1600, height: 1200, channels: 3, background: color } }).jpeg().toBuffer();
}

function multipart(file: Buffer): Buffer {
  return Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="foto.jpg"\r\n` +
        "Content-Type: image/jpeg\r\n\r\n",
    ),
    file,
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ]);
}

async function upload(cookie: string, file: Buffer) {
  const answer = await rawRequest(
    PORT,
    "POST",
    `/api/admin/rooms/${DRAFT}/photos`,
    {
      Origin: ORIGIN,
      Cookie: `__session=${cookie}`,
      "Content-Type": `multipart/form-data; boundary=${BOUNDARY}`,
    },
    multipart(file),
  );
  return { status: answer.status, json: JSON.parse(answer.body.toString("utf8")) as { data?: { id: string } } };
}

async function photoIds(): Promise<string[]> {
  const snapshot = await db().doc(`rooms/${DRAFT}`).get();
  return ((snapshot.data()?.photos ?? []) as Array<{ id: string }>).map((photo) => photo.id);
}

let server: StandaloneProcess | null = null;

test.afterEach(async () => {
  if (server) await server.stop().catch(() => undefined);
  server = null;
});

test("the standalone build keeps sessions and data across a real restart (20.6, 20.7)", async ({ browser }) => {
  test.setTimeout(180_000);
  await clearFirestore();
  const roomFields = {
    name: MARKERS.name,
    roomType: MARKERS.roomType,
    otherFacilities: [MARKERS.facility],
    monthlyPrice: price,
  };
  await seedRoom(DRAFT, { ...roomFields, verificationStatus: "draft" });
  await seedRoom(PUBLIC, { ...roomFields, verificationStatus: "verified", status: "available" });
  const account = await accountWithSession({ admin: true });
  const sessionCookie = account.sessionCookie;
  const sessionHeader = { Cookie: `__session=${sessionCookie}` };
  const before = fileSnapshot(STANDALONE_DIR);

  // Process A.
  server = await startStandalone({ port: PORT, publicBaseUrl: RESTART_SERVER.publicBaseUrl });
  const pidA = server.pid;

  // The markers reach the rendered page, so a file holding the page's data
  // would hold them too.
  const roomPage = (await rawRequest(PORT, "GET", `/kamar/${PUBLIC}`)).body.toString("utf8");
  for (const value of [MARKERS.roomType, MARKERS.facility, MARKERS.priceFormatted]) expect(roomPage).toContain(value);
  expect((await rawRequest(PORT, "GET", "/")).status).toBe(200);

  // 20.7: one upload, three derivatives.
  const first = await upload(sessionCookie, await madeUpJpeg("#2f6f8f"));
  expect(first.status).toBe(201);
  const photoId = first.json.data?.id ?? "";
  expect(photoId).not.toBe("");
  const [stored] = await bucket().getFiles({ prefix: `rooms/${DRAFT}/${photoId}/` });
  expect(stored.map((file) => file.name).sort()).toEqual(
    ["large.webp", "og.jpg", "thumb.webp"].map((name) => `rooms/${DRAFT}/${photoId}/${name}`),
  );
  const meta = async (name: string) => {
    const [data] = await bucket().file(`rooms/${DRAFT}/${photoId}/${name}`).download();
    return sharp(data).metadata();
  };
  const thumb = await meta("thumb.webp");
  const large = await meta("large.webp");
  const og = await meta("og.jpg");
  expect([thumb.format, large.format, og.format]).toEqual(["webp", "webp", "jpeg"]);
  expect(thumb.width).toBeLessThanOrEqual(THUMB_MAX_WIDTH);
  expect(large.width).toBeLessThanOrEqual(LARGE_MAX_WIDTH);
  expect({ width: og.width, height: og.height }).toEqual(OG_SIZE);
  expect(await photoIds()).toEqual([photoId]);

  const photoPath = `/foto/${DRAFT}/${photoId}/large.webp`;
  const servedBefore = await rawRequest(PORT, "GET", photoPath, sessionHeader);
  expect(servedBefore.status).toBe(200);
  const context = await browser.newContext();
  await setSessionCookie(context, sessionCookie);
  const page = await context.newPage();
  await page.goto(`${ORIGIN}/pengelola`);
  await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();

  // The real stop.
  await server.stop();
  server = null;
  expect(processAlive(pidA)).toBe(false);
  expect(await portRefuses(PORT)).toBe(true);

  // Process B, from the same build with the same configuration.
  server = await startStandalone({ port: PORT, publicBaseUrl: RESTART_SERVER.publicBaseUrl });
  const pidB = server.pid;
  expect(pidB).not.toBe(pidA);
  console.info(`process A pid ${pidA}, process B pid ${pidB}`);

  // 20.6: the same cookie is still accepted, and nothing was lost.
  await page.goto(`${ORIGIN}/pengelola`);
  await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
  const servedAfter = await rawRequest(PORT, "GET", photoPath, sessionHeader);
  expect(servedAfter.status).toBe(200);
  expect(sha256(servedAfter.body)).toBe(sha256(servedBefore.body));
  console.info(`large.webp ${servedAfter.body.length} bytes, sha256 ${sha256(servedAfter.body)}`);
  expect(await photoIds()).toEqual([photoId]);
  expect((await rawRequest(PORT, "GET", `/kamar/${PUBLIC}`)).body.toString("utf8")).toContain(MARKERS.roomType);

  // The upload route takes the same cookie as well, and its revalidation
  // makes the next visits write the shells again.
  const second = await upload(sessionCookie, await madeUpJpeg("#8f6f2f"));
  expect(second.status).toBe(201);
  const secondId = second.json.data?.id ?? "";
  expect(await photoIds()).toEqual([photoId, secondId]);
  expect((await rawRequest(PORT, "GET", "/")).status).toBe(200);
  expect((await rawRequest(PORT, "GET", `/kamar/${PUBLIC}`)).status).toBe(200);
  await page.goto(`${ORIGIN}/pengelola`);
  await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();

  // A request without the cookie gets no photo: what is checked above is the
  // session, not a page that answers everyone.
  expect((await rawRequest(PORT, "GET", photoPath)).status).not.toBe(200);
  await context.close();

  await server.stop();
  server = null;

  // What was written next to the build: only page shells in route-cache,
  // with no room or session data.
  const changes = snapshotChanges(before, fileSnapshot(STANDALONE_DIR));
  console.info(`files written under .next/standalone: ${changes.length}`);
  for (const change of changes) console.info(`  ${change}`);
  expect(changes.filter((change) => !change.startsWith(`added ${ROUTE_CACHE}`) && !change.startsWith(`changed ${ROUTE_CACHE}`))).toEqual([]);
  const forbidden: Record<string, string> = {
    ...MARKERS,
    draftCode: DRAFT,
    publicCode: PUBLIC,
    photoId,
    secondId,
    photoPath: `/foto/${DRAFT}/`,
    panelHeading: PANEL_TITLE,
    email: account.email,
    uid: account.uid,
    cookie: sessionCookie,
  };
  const leaks = changes.flatMap((change) => {
    const file = change.slice(change.indexOf(" ") + 1);
    const text = readFileSync(path.join(STANDALONE_DIR, file), "utf8");
    // Only the file and the name of the marker are reported, never a value.
    return Object.entries(forbidden)
      .filter(([, value]) => value !== "" && text.includes(value))
      .map(([name]) => `${file}: ${name}`);
  });
  expect(leaks).toEqual([]);
});
