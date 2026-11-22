import { createServer, type Server } from "node:http";
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";

// Task 49 (requirement 14.9, 14.10): the room page, the photo route, the
// WhatsApp click, and the minimal panel keep working while kost-ml is down,
// and none of them calls kost-ml. The standalone build points ML_BASE_URL at
// a stand-in kost-ml on 127.0.0.1 (e2e/env.ts), which this test starts,
// proves reachable through the warm-up route, and then shuts down. The
// catalogue and the dashboard are tested again by their own specs once their
// screens exist. Made-up room:
//   E2E-ML  public, with one photo

const CODE = "E2E-ML";
const PHOTO_ID = "e2e-ml-1";
const PHOTO_PATH = `/foto/${CODE}/${PHOTO_ID}/large.webp`;
const PANEL_TITLE = "Panel pengelola";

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
  await expect(page.getByText("Rp750.000 per bulan")).toBeVisible();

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
  await expect(page.getByRole("heading", { name: PANEL_TITLE })).toBeVisible();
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
  expect(warm.status()).toBe(204);
  expect(seen).toEqual(["GET /health"]);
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
  const warmDown = await request.post("/api/chat/warmup");
  expect(warmDown.status()).toBe(204);
  expect(await warmDown.text()).toBe("");
  expect(seen).toEqual([]);
});
