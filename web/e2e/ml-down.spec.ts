import { createServer, type Server } from "node:http";
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";

// Task 49 (requirement 14.9, 14.10): the room page, the photo route, the
// WhatsApp click, and the panel's dashboard keep working while kost-ml is down,
// and none of them calls kost-ml. The standalone build points ML_BASE_URL at
// a stand-in kost-ml on 127.0.0.1 (e2e/env.ts), which this test starts,
// proves reachable through the warm-up route, and then shuts down. The
// catalogue and the room page with its button are tested at the end of this
// file (public-catalog task 12); the dashboard's numbers in
// room-dashboard task 6.
// Made-up room:
//   E2E-ML  public, with one photo

const CODE = "E2E-ML";
const PHOTO_ID = "e2e-ml-1";
const PHOTO_PATH = `/foto/${CODE}/${PHOTO_ID}/large.webp`;
const PANEL_TITLE = "Ringkasan kamar";

let server: Server | null = null;
const seen: string[] = [];

async function startStandIn(): Promise<void> {
  server = createServer((request, response) => {
    seen.push(`${request.method} ${request.url}`);
    request.resume();
    request.on("end", () => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server!.once("error", reject);
    server!.listen(ML_STANDIN_PORT, "127.0.0.1", () => resolve());
  });
}

async function stopStandIn(): Promise<void> {
  if (!server) return;
  const closing = server;
  server = null;
  closing.closeAllConnections();
  await new Promise<void>((resolve) => closing.close(() => resolve()));
}

// The WIB date of today, as lib/server/day.ts gives it (fixed +07:00).
function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function clicksOf(code: string): Promise<number> {
  const snapshot = await db().doc(`whatsappClickDays/${wibToday()}`).get();
  const counts = (snapshot.data()?.counts ?? {}) as Record<string, number>;
  return counts[code] ?? 0;
}

// The pages and routes that must not depend on kost-ml.
async function checkPagesAndRoutes(page: Page, context: BrowserContext, request: APIRequestContext, sessionCookie: string) {
  const room = await page.goto(`/kamar/${CODE}`);
  expect(room?.status()).toBe(200);
  await expect(page).toHaveTitle(`Kamar ${CODE} (Standar) | Kost Umik Susi`);
  // public-figma-v4 Task 11 (design.md 6.5 [asumsi Task 11] (e)): below
  // 1024 px the price shows in the bar; the summary keeps the same text.
  await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp750.000");
  await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();
  await expect(page.getByTestId("room-price")).toHaveText("Rp750.000 per bulan");

  const photo = await request.get(PHOTO_PATH);
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/webp");

  const origin = new URL(page.url()).origin;
  const click = await request.post("/api/whatsapp-clicks", {
    headers: { origin, "content-type": "text/plain;charset=UTF-8" },
    data: JSON.stringify({ room_code: CODE }),
  });
  expect(click.status()).toBe(204);

  await setSessionCookie(context, sessionCookie);
  const panel = await page.goto("/pengelola");
  expect(panel?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: PANEL_TITLE, exact: true })).toBeVisible();
  // The dashboard's numbers, not only its heading (room-dashboard R6.5).
  await expect(page.getByTestId("room-total")).toHaveText("1kamar di katalog");
  await expect(page.locator('[data-testid="room-count"][data-status="unconfirmed"] dd')).toHaveText("1");
  // Business indicators page also keeps working without kost-ml (business-indicators R4.5).
  const indicators = await page.goto("/pengelola/indikator");
  expect(indicators?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Indikator usaha", exact: true })).toBeVisible();
  await context.clearCookies();
}

test.beforeEach(async () => {
  await clearFirestore();
  const photo = await seedPhoto(CODE, PHOTO_ID);
  await seedRoom(CODE, { photos: [photo] });
});

test.afterEach(async () => {
  await stopStandIn();
  seen.length = 0;
});

test("pages and routes keep working with kost-ml down, and never call it", async ({ page, context, request }) => {
  const account = await accountWithSession({ admin: true });

  // The stand-in answers, and the build reaches it through the warm-up.
  await startStandIn();
  const warm = await request.post("/api/chat/warmup");
  expect(warm.status()).toBe(200);
  expect(seen).toEqual(["POST /chat/suggestions"]);
  seen.length = 0;

  // While it answers, none of the pages and routes calls it (14.9).
  await checkPagesAndRoutes(page, context, request, account.sessionCookie);
  expect(seen).toEqual([]);
  expect(await clicksOf(CODE)).toBe(1);

  // kost-ml is down.
  await stopStandIn();
  await checkPagesAndRoutes(page, context, request, account.sessionCookie);
  expect(await clicksOf(CODE)).toBe(2);

  // The chat answers with the fallback, and the warm-up still answers 204.
  const chat = await request.post("/api/chat", { data: { message: "Ada kamar kosong?" } });
  expect(chat.status()).toBe(200);
  const body = (await chat.json()) as { data: { reply_type: string; fallback_reason: string; suggest_contact: boolean } };
  expect(body.data).toMatchObject({ reply_type: "fallback", fallback_reason: "ml_unavailable", suggest_contact: true });
  // Contract 0.11 (chatbot-conversation R6.5): 200 without pills.
  const warmDown = await request.post("/api/chat/warmup");
  expect(warmDown.status()).toBe(200);
  expect(await warmDown.json()).toEqual({ data: { suggestions: [] } });
  expect(seen).toEqual([]);
});

// public-catalog task 12 (R7.5; project-foundation 14.9, 14.10): the
// catalogue and the room page with its WhatsApp button and share card keep
// working while kost-ml is down, and never call it. wa.me is never reached.
async function checkPublicScreens(page: Page, context: BrowserContext): Promise<void> {
  // public-figma-v4 Task 7 (Q4): the seeded room is unconfirmed, so it is a
  // tile of the status grid on /, and a card with a filter that matches it.
  const filtered = await page.goto("/?rumah=depan");
  expect(filtered?.status()).toBe(200);
  const card = page.locator(`[data-testid="room-card"][data-code="${CODE}"]`);
  await expect(card).toBeVisible();
  await expect(card.getByTestId("card-price")).toHaveText("Rp750.000 per bulan");
  const catalogue = await page.goto("/");
  expect(catalogue?.status()).toBe(200);
  await expect(page.locator(`[data-testid="status-tile"][data-code="${CODE}"]`)).toBeVisible();
  // public-figma-v4 Task 10: the general link lives in the phone bottom bar.
  await expect(page.getByTestId("home-bottom-bar").getByRole("link", { name: "Tanya pengelola" })).toBeVisible();
  // "Paling banyak ditanyakan" reads only Firestore (popular-rooms R7.6):
  // its title shows, and it never shows its failure message.
  const mostAsked = page.getByTestId("most-asked");
  await expect(mostAsked.getByRole("heading", { name: "Paling banyak ditanyakan" })).toBeVisible();
  await expect(mostAsked.getByTestId("most-asked-failed")).toHaveCount(0);

  // public-figma-v4 Task 7: the grid tile is the link to the room page on /.
  await page.locator(`[data-testid="status-tile"][data-code="${CODE}"]`).click();
  await expect(page).toHaveURL(new RegExp(`/kamar/${CODE}$`));
  await expect(page.getByTestId("room-price")).toHaveText("Rp750.000 per bulan");
  await expect(page.getByTestId("share-room")).toBeVisible();
  const clicked = page.waitForResponse("**/api/whatsapp-clicks");
  const opened = context.waitForEvent("page");
  await page.getByTestId("whatsapp-button").click();
  const chat = await opened;
  await chat.waitForLoadState();
  expect(chat.url().startsWith("https://wa.me/")).toBe(true);
  await chat.close();
  expect((await clicked).status()).toBe(204);
}

test("the catalogue and the room page with its WhatsApp button keep working with kost-ml down (R7.5)", async ({
  page,
  context,
  request,
}) => {
  await context.route(/^https:\/\/wa\.me\//, (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "" }));
  // The stand-in answers, and the build reaches it through the warm-up.
  await startStandIn();
  expect((await request.post("/api/chat/warmup")).status()).toBe(200);
  expect(seen).toEqual(["POST /chat/suggestions"]);
  seen.length = 0;

  // While it answers, neither screen calls it.
  await checkPublicScreens(page, context);
  expect(seen).toEqual([]);
  await expect.poll(() => clicksOf(CODE)).toBe(1);

  await stopStandIn();
  await checkPublicScreens(page, context);
  expect(seen).toEqual([]);
  await expect.poll(() => clicksOf(CODE)).toBe(2);
});
