import { expect, test, type Page } from "@playwright/test";
import { clearFirestore, db, seedRoom } from "./helpers";

// Task 42: the body navigator.sendBeacon sends to POST /api/whatsapp-clicks,
// in Chromium, against the standalone build and the emulators (15.1, 15.13).
// The button itself belongs to spec public-catalog; this calls sendBeacon the
// way the button will. Made-up rooms:
//   E2E-KLIK  public
//   E2E-KLIK-DRAF  draft

// The WIB date of today, as lib/server/day.ts gives it (fixed +07:00).
function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function countOf(code: string): Promise<number> {
  const snapshot = await db().doc(`whatsappClickDays/${wibToday()}`).get();
  const counts = (snapshot.data()?.counts ?? {}) as Record<string, number>;
  return counts[code] ?? 0;
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-KLIK");
  await seedRoom("E2E-KLIK-DRAF", { verificationStatus: "draft" });
});

async function beacon(page: Page, roomCode: string) {
  const requestSeen = page.waitForRequest("**/api/whatsapp-clicks");
  const responseSeen = page.waitForResponse("**/api/whatsapp-clicks");
  const queued = await page.evaluate(
    (code) => navigator.sendBeacon("/api/whatsapp-clicks", JSON.stringify({ room_code: code })),
    roomCode,
  );
  const request = await requestSeen;
  const response = await responseSeen;
  return { queued, request, response };
}

test("sendBeacon sends text/plain;charset=UTF-8 and the route counts it", async ({ page }) => {
  await page.goto("/kamar/E2E-KLIK");
  const origin = new URL(page.url()).origin;

  const { queued, request, response } = await beacon(page, "E2E-KLIK");
  expect(queued).toBe(true);
  const headers = await request.allHeaders();
  console.info(`sendBeacon request: content-type=${headers["content-type"]} origin=${headers["origin"]}`);
  expect(request.method()).toBe("POST");
  expect(headers["content-type"]).toBe("text/plain;charset=UTF-8");
  expect(headers["origin"]).toBe(origin);
  expect(request.postData()).toBe('{"room_code":"E2E-KLIK"}');

  expect(response.status()).toBe(204);
  expect(await response.text()).toBe("");
  await expect.poll(() => countOf("E2E-KLIK")).toBe(1);

  await beacon(page, "E2E-KLIK");
  await expect.poll(() => countOf("E2E-KLIK")).toBe(2);
});

test("a beacon for a draft room gets the same 204 and is not counted", async ({ page }) => {
  await page.goto("/kamar/E2E-KLIK");
  const draft = await beacon(page, "E2E-KLIK-DRAF");
  expect(draft.response.status()).toBe(204);
  expect(await draft.response.text()).toBe("");
  // A counted click afterwards shows the route has done its work.
  await beacon(page, "E2E-KLIK");
  await expect.poll(() => countOf("E2E-KLIK")).toBe(1);
  expect(await countOf("E2E-KLIK-DRAF")).toBe(0);
});
