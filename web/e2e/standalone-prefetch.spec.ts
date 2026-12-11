import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import sharp from "sharp";
import { INDICATOR_ROUTES } from "@/lib/business-indicators";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import { FAQ_PANEL_ROUTE } from "@/lib/schemas/faq";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { PREFETCH_SERVER, serverUrl } from "./env";
import { clearFirestore, seedRoom } from "./helpers";
import {
  fileSnapshot,
  rawRequest,
  snapshotChanges,
  STANDALONE_DIR,
  startStandalone,
  type StandaloneProcess,
} from "./standalone-process";

// catalog-reach R10.5 and R10.6 (owner's decision, 7 December 2026): the
// manager pages, opened with a session in the standalone build, must not make
// the server write room data or session data to .next/server/route-cache
// (CLAUDE.md section 11 allows only shells without either).
//
// What leaked before (5 December 2026, standalone-restart.spec.ts): a room
// save revalidates the panel layout (lib/server/revalidate.ts), the cached
// shell of /pengelola/kamar/[code] goes stale, and when a prefetch of one
// room's edit page reached the server next, the shell was written again with
// that room's code in it. So the test:
//
//   1. opens every manager page once, which writes the shells;
//   2. saves a room (a photo upload), which makes them stale;
//   3. opens the pages that list rooms again, WITHOUT opening an edit page
//      directly, scrolling every link into the viewport and waiting until the
//      network is idle, so only prefetches can write the edit page's shell;
//   4. stops the server and checks every file written for the markers.
//
// Made-up rooms with codes unique to this run: one draft, one public.

const PORT = PREFETCH_SERVER.port;
const ORIGIN = serverUrl(PORT);
const ROUTE_CACHE = ".next/server/route-cache/";
const BOUNDARY = "batas-uji-prefetch";
const tag = randomUUID().slice(0, 6).toUpperCase();
const DRAFT = `E2E-PF-D${tag}`;
const PUBLIC = `E2E-PF-P${tag}`;
const MARKERS = { name: `NamaPrefetch${tag}`, roomType: `TipePrefetch${tag}`, facility: `FasilitasPrefetch${tag}` };

// Every manager page that lists rooms or links to them, then the other pages.
const LIST_PAGES = ["/pengelola", "/pengelola/kamar", INDICATOR_ROUTES.page, PROMOTION_ROUTES.share, PROMOTION_ROUTES.poster];
// panel-figma-v4 Task 4: /pengelola/lainnya, whose rows link to the other
// panel pages, is opened too.
const OTHER_PAGES = [
  `/pengelola/kamar/${DRAFT}`,
  `/pengelola/kamar/${PUBLIC}`,
  KOST_PROFILE_ROUTE,
  FAQ_PANEL_ROUTE,
  "/pengelola/lainnya",
];

// Brings every visible link of the page into the viewport, then waits until
// no request is open, so the prefetches have been answered. A hidden link
// (panel-figma-v4: the side menu below 1024 px) never enters the viewport,
// so Next.js never prefetches it; scrolling to it only waits.
async function scrollThrough(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  const links = page.locator("a[href]:visible");
  const count = await links.count();
  for (let index = 0; index < count; index += 1) {
    await links.nth(index).scrollIntoViewIfNeeded().catch(() => undefined);
  }
  await page.waitForLoadState("networkidle");
}

async function visit(context: BrowserContext, targets: readonly string[]): Promise<void> {
  const page = await context.newPage();
  for (const target of targets) {
    const response = await page.goto(`${ORIGIN}${target}`);
    expect(response?.status(), target).toBe(200);
    await expect(page).toHaveURL(`${ORIGIN}${target}`);
    await scrollThrough(page);
  }
  await page.close();
}

async function uploadPhoto(cookie: string): Promise<number> {
  const file = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#2f6f8f" } }).jpeg().toBuffer();
  const body = Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="foto.jpg"\r\n` + "Content-Type: image/jpeg\r\n\r\n",
    ),
    file,
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ]);
  const answer = await rawRequest(
    PORT,
    "POST",
    `/api/admin/rooms/${DRAFT}/photos`,
    { Origin: ORIGIN, Cookie: `__session=${cookie}`, "Content-Type": `multipart/form-data; boundary=${BOUNDARY}` },
    body,
  );
  return answer.status;
}

let server: StandaloneProcess | null = null;

test.afterEach(async () => {
  if (server) await server.stop().catch(() => undefined);
  server = null;
});

test("manager pages write no room or session data to the route cache (R10.5, R10.6)", async ({ browser }) => {
  test.setTimeout(240_000);
  await clearFirestore();
  const fields = { name: MARKERS.name, roomType: MARKERS.roomType, otherFacilities: [MARKERS.facility] };
  await seedRoom(DRAFT, { ...fields, verificationStatus: "draft" });
  await seedRoom(PUBLIC, { ...fields, verificationStatus: "verified", status: "available" });
  const account = await accountWithSession({ admin: true });
  const before = fileSnapshot(STANDALONE_DIR);

  server = await startStandalone({ port: PORT, publicBaseUrl: PREFETCH_SERVER.publicBaseUrl });
  const context = await browser.newContext();
  await setSessionCookie(context, account.sessionCookie);

  // 1. Every manager page once.
  await visit(context, [...LIST_PAGES, ...OTHER_PAGES]);
  // 2. A room save revalidates the panel layout.
  expect(await uploadPhoto(account.sessionCookie)).toBe(201);
  // 3. The pages that link to the edit pages, never an edit page itself.
  await visit(context, LIST_PAGES);
  const list = await context.newPage();
  await list.goto(`${ORIGIN}/pengelola/kamar`);
  // The room list really links to both rooms, so a prefetch had a link to start from.
  // Since panel-figma-v4 Task 8 a row holds its link and, for the wide row, an
  // edit icon to the same page (aria-hidden, both prefetch={false}).
  await expect(list.locator(`a[href="/pengelola/kamar/${DRAFT}"]`).first()).toBeAttached();
  await expect(list.locator(`a[href="/pengelola/kamar/${PUBLIC}"]`).first()).toBeAttached();
  await scrollThrough(list);
  await context.close();

  // 4. What was written.
  await server.stop();
  server = null;
  const changes = snapshotChanges(before, fileSnapshot(STANDALONE_DIR));
  console.info(`files written under .next/standalone: ${changes.length}`);
  for (const change of changes) console.info(`  ${change}`);
  expect(changes.filter((change) => !change.startsWith(`added ${ROUTE_CACHE}`) && !change.startsWith(`changed ${ROUTE_CACHE}`))).toEqual([]);
  const forbidden: Record<string, string> = {
    ...MARKERS,
    draftCode: DRAFT,
    publicCode: PUBLIC,
    tag,
    email: account.email,
    uid: account.uid,
    cookie: account.sessionCookie,
  };
  const leaks = changes.flatMap((change) => {
    const file = change.slice(change.indexOf(" ") + 1);
    const text = readFileSync(path.join(STANDALONE_DIR, file), "utf8");
    // Only the file and the name of the marker are reported, never a value.
    return Object.entries(forbidden)
      .filter(([, value]) => value !== "" && (text.includes(value) || file.includes(value)))
      .map(([name]) => `${file}: ${name}`);
  });
  console.info(`leaks: ${leaks.length}`);
  for (const leak of leaks) console.info(`  ${leak}`);
  expect(leaks).toEqual([]);
});
