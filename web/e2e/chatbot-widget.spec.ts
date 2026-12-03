import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { ML_STANDIN_PORT, SERVER_ENV, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// Spec 11 & responsive-public revision Playwright e2e at 360 px (R4, R5, R7;
// project-foundation 13.16, 14.12):
// - Hidden completely when ML_BASE_URL is empty (on / and /kamar/{code}).
// - Visible floating launcher when ML_BASE_URL is set & JS active, without
//   colliding with the sticky WhatsApp bar or causing horizontal scroll.
// - Fullscreen dialog panel on 360 px; sends POST /api/chat/warmup once on
//   first open; Escape & close button return focus to launcher.
// - Unicode code point counter (T48, emoji = 1 char), empty / >500 rejection.
// - Answers with stand-in kost-ml (including room_codes link), clarification,
//   fallback when kost-ml is down, 429 rate limit + WhatsApp link.
// - Zero storage in localStorage/sessionStorage; metadata recorded in
//   chatEvents without message/reply/visitor ID and displayed in /pengelola/indikator.

const NO_ML_PORT = 3110;
const ROOM_CODE = "E2E-CHAT-01";
const SECRET_MARKER = "PENANDA-PESAN-E2E-491b";

let noMlServer: StandaloneProcess | undefined;
let standIn: Server | null = null;
const standInRequests: Array<{ method: string; url: string; body: string }> = [];
let standInMode: "answer" | "clarification" = "answer";

async function startMlStandIn(): Promise<void> {
  standIn = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      standInRequests.push({ method: req.method ?? "", url: req.url ?? "", body });
      if (req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok", service: "kost-ml" }));
        return;
      }
      if (req.url === "/chat") {
        res.writeHead(200, { "Content-Type": "application/json" });
        if (standInMode === "clarification") {
          res.end(
            JSON.stringify({
              reply: "Halo kak, boleh diperjelas mau tanya harga, fasilitas, atau lokasi?",
              reply_type: "clarification",
              fallback_reason: null,
              intent: "ambiguous_or_general",
              confidence: 0.78,
              is_confident: true,
              room_codes: [],
              generated_by: "static_faq",
              model: null,
              answer_path: "fallback",
            }),
          );
          return;
        }
        res.end(
          JSON.stringify({
            reply: `Halo kak, kamar ${ROOM_CODE} tarifnya Rp850.000 per bulan.`,
            reply_type: "answer",
            fallback_reason: null,
            intent: "price",
            confidence: 0.91,
            is_confident: true,
            room_codes: [ROOM_CODE],
            generated_by: "generative",
            model: "gemini-e2e-standin",
            answer_path: "retrieval",
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise<void>((resolve, reject) => {
    standIn!.once("error", reject);
    standIn!.listen(ML_STANDIN_PORT, "127.0.0.1", () => resolve());
  });
}

async function stopMlStandIn(): Promise<void> {
  if (!standIn) return;
  const closing = standIn;
  standIn = null;
  closing.closeAllConnections();
  await new Promise<void>((resolve) => closing.close(() => resolve()));
}

function wibToday(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom(ROOM_CODE, {
    name: "Kamar Uji Chat",
    monthlyPrice: 850_000,
    status: "available",
  });
  standInRequests.length = 0;
  standInMode = "answer";
});

test.afterEach(async () => {
  await stopMlStandIn();
});

test.afterAll(async () => {
  await noMlServer?.stop();
  noMlServer = undefined;
});

test("hides chat widget completely on / and /kamar/{code} when ML_BASE_URL is empty (R4.1)", async ({
  page,
}) => {
  noMlServer ??= await startStandalone({
    port: NO_ML_PORT,
    publicBaseUrl: "https://kost-tanpa-ml.example.test",
    env: { ...SERVER_ENV, ML_BASE_URL: "" },
  });

  const catalogRes = await page.goto(`${serverUrl(NO_ML_PORT)}/`);
  expect(catalogRes?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "Lihat kamar, harga, dan statusnya sebelum datang." }),
  ).toBeVisible();
  await expect(page.getByTestId("chat-widget")).toHaveCount(0);
  await expect(page.getByText("Tanya chatbot")).toHaveCount(0);
  await expectFitsPhoneWidth(page);

  const detailRes = await page.goto(`${serverUrl(NO_ML_PORT)}/kamar/${ROOM_CODE}`);
  expect(detailRes?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("chat-widget")).toHaveCount(0);
  await expect(page.getByText("Tanya chatbot")).toHaveCount(0);
  await expectFitsPhoneWidth(page);
});

test("floating chatbot widget warms up once, validates Unicode T48, answers with room link, records chatEvents without text, and shows in indikator (R4, R5, R7)", async ({
  page,
  context,
}) => {
  await startMlStandIn();
  await page.goto("/");

  const launcher = page.getByTestId("chat-widget-toggle");
  await expect(launcher).toBeVisible();
  await expect(launcher).toHaveAttribute("aria-label", "Buka chatbot");
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);
  // Warmup not sent until opened (14.12).
  expect(standInRequests).toEqual([]);

  const warmupPromise = page.waitForResponse("**/api/chat/warmup");
  await launcher.click();
  expect((await warmupPromise).status()).toBe(204);
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  // Launcher transforms into close button while panel is open (R4.1).
  await expect(launcher).toHaveAttribute("aria-label", "Tutup chatbot");
  await expect(launcher).toHaveAttribute("aria-expanded", "true");

  // Header has no subtitle; greeting bubble and 4 quick-question pills (>= 44 px) appear (R4.5).
  await expect(page.getByTestId("chat-greeting")).toHaveText("Halo kak, mau tanya apa soal kamar?");
  const quickPills = page.getByTestId("chat-quick-prompt");
  await expect(quickPills).toHaveText(["Harga kamar", "Kamar tersedia", "Fasilitas", "Lokasi"]);
  for (let i = 0; i < 4; i++) {
    const pillBox = await quickPills.nth(i).boundingBox();
    expect(pillBox?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  // Compact 1-line privacy notice sits BELOW input, with inline "Info" details/summary (R4.10).
  const notice = page.getByTestId("chat-privacy-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Jangan tulis data pribadi. Diproses AI Google di luar Indonesia.");
  await expect(page.getByTestId("chat-privacy-detail")).not.toBeVisible();
  const noticeBox = await notice.boundingBox();
  const inputBox = await page.getByTestId("chat-input").boundingBox();
  expect(noticeBox?.y ?? 0).toBeGreaterThanOrEqual((inputBox?.y ?? 0) + (inputBox?.height ?? 0) - 1);
  await notice.locator("summary").click();
  await expect(page.getByTestId("chat-privacy-detail")).toBeVisible();
  await expect(page.getByTestId("chat-privacy-detail")).toHaveText(
    "Jangan menulis nama, nomor HP, atau data pribadi lain. Pertanyaan diproses layanan AI Google di luar Indonesia. Untuk hal pribadi, hubungi pengelola lewat WhatsApp.",
  );
  await notice.locator("summary").click();
  await expect(page.getByTestId("chat-privacy-detail")).not.toBeVisible();

  await expect.poll(() => standInRequests.filter((r) => r.url === "/health").length).toBe(1);

  // Closing via close button returns focus to launcher (which reverts to "Buka chatbot"),
  // and reopening must NOT send a second warmup.
  await page.getByTestId("chat-widget-close").click();
  await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);
  await expect(launcher).toHaveAttribute("aria-label", "Buka chatbot");
  await expect(launcher).toBeFocused();
  await launcher.click();
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  await page.waitForTimeout(300);
  expect(standInRequests.filter((r) => r.url === "/health")).toHaveLength(1);

  // Arrow send button is 44 px with aria-label="Kirim"; counter hidden below 400 chars (R4.3, R4.5).
  const input = page.getByTestId("chat-input");
  const submit = page.getByTestId("chat-submit");
  await expect(submit).toHaveAttribute("aria-label", "Kirim");
  const submitBox = await submit.boundingBox();
  expect(Math.round(submitBox?.height ?? 0)).toBeGreaterThanOrEqual(44);
  expect(Math.round(submitBox?.width ?? 0)).toBeGreaterThanOrEqual(44);
  await expect(page.getByTestId("chat-char-counter")).toHaveCount(0);

  // Textarea auto-grow: no scrollbar when empty or 1 line; caps at 4 lines and scrolls at 6 lines.
  const emptyMetrics = await input.evaluate((el: HTMLTextAreaElement) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
    resize: getComputedStyle(el).resize,
  }));
  expect(emptyMetrics.scrollHeight).toBeLessThanOrEqual(emptyMetrics.clientHeight);
  expect(emptyMetrics.overflowY).toBe("hidden");
  expect(emptyMetrics.resize).toBe("none");

  await input.fill("Berapa harga kamar?");
  const oneLineMetrics = await input.evaluate((el: HTMLTextAreaElement) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    overflowY: getComputedStyle(el).overflowY,
    height: el.getBoundingClientRect().height,
  }));
  expect(oneLineMetrics.scrollHeight).toBeLessThanOrEqual(oneLineMetrics.clientHeight);
  expect(oneLineMetrics.overflowY).toBe("hidden");

  await input.fill("Baris 1\nBaris 2\nBaris 3\nBaris 4");
  const fourLineHeight = await input.evaluate((el: HTMLTextAreaElement) => ({
    height: el.getBoundingClientRect().height,
    overflowY: getComputedStyle(el).overflowY,
  }));
  expect(fourLineHeight.overflowY).toBe("hidden");
  expect(fourLineHeight.height).toBeGreaterThan(oneLineMetrics.height);

  await input.fill("Baris 1\nBaris 2\nBaris 3\nBaris 4\nBaris 5\nBaris 6");
  const sixLineMetrics = await input.evaluate((el: HTMLTextAreaElement) => {
    el.scrollTop = 40;
    return {
      height: el.getBoundingClientRect().height,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
      scrollTop: el.scrollTop,
    };
  });
  expect(Math.abs(sixLineMetrics.height - fourLineHeight.height)).toBeLessThanOrEqual(2);
  expect(sixLineMetrics.overflowY).toBe("auto");
  expect(sixLineMetrics.scrollHeight).toBeGreaterThan(sixLineMetrics.clientHeight);
  expect(sixLineMetrics.scrollTop).toBeGreaterThan(0);
  await input.fill("");

  // Empty submit rejected client-side without calling /api/chat; quick pills remain.
  await submit.click();
  await expect(page.getByTestId("chat-validation-error")).toContainText("Tulis pertanyaan lebih dulu.");
  expect(standInRequests.filter((r) => r.url === "/chat")).toHaveLength(0);
  await expect(page.getByTestId("chat-quick-prompts")).toBeVisible();

  // Unicode code point counter (T48): appears at >= 400 chars and rejects 501 emoji locally.
  const smile = String.fromCodePoint(0x1f642);
  await input.fill(smile.repeat(400));
  await expect(page.getByTestId("chat-char-counter")).toHaveText("400 / 500");
  await input.fill(smile.repeat(501));
  await expect(page.getByTestId("chat-char-counter")).toHaveText("501 / 500");
  await submit.click();
  await expect(page.getByTestId("chat-validation-error")).toContainText("500 karakter");
  expect(standInRequests.filter((r) => r.url === "/chat")).toHaveLength(0);
  await input.fill("");
  await expect(page.getByTestId("chat-char-counter")).toHaveCount(0);

  // Tapping quick-question pill sends the full question via /api/chat and hides pills afterwards (R4.5).
  await page.getByTestId("chat-quick-prompt").filter({ hasText: "Harga kamar" }).click();
  await expect(page.getByTestId("chat-message-user").first()).toHaveText("Berapa harga kamar per bulan?");
  await expect(page.getByTestId("chat-message-assistant").first()).toContainText(`kamar ${ROOM_CODE}`);
  await expect(page.getByTestId("chat-quick-prompts")).toHaveCount(0);
  const roomLink = page.getByTestId("chat-room-links").getByRole("link", { name: `Kamar ${ROOM_CODE}` });
  await expect(roomLink).toHaveAttribute("href", `/kamar/${ROOM_CODE}`);

  // Shift+Enter adds a newline without sending; Enter submits the message (R4.5).
  standInMode = "clarification";
  await input.click();
  await page.keyboard.type("Info kost dong");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type(`kak ${SECRET_MARKER}`);
  await expect(input).toHaveValue(`Info kost dong\nkak ${SECRET_MARKER}`);
  expect(standInRequests.filter((r) => r.url === "/chat")).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("chat-reply-badge")).toHaveText("Klarifikasi");

  // Layout fits 360 px and touch targets >= 44 px.
  await expectFitsPhoneWidth(page);
  await expectTouchTargets(page);

  // Escape closes panel and returns focus to launcher.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);
  await expect(launcher).toHaveAttribute("aria-label", "Buka chatbot");
  await expect(launcher).toBeFocused();

  // No conversation stored in localStorage or sessionStorage (R4.9).
  const storageDump = await page.evaluate(() => ({
    local: JSON.stringify(window.localStorage),
    session: JSON.stringify(window.sessionStorage),
  }));
  expect(storageDump.local).not.toContain(SECRET_MARKER);
  expect(storageDump.session).not.toContain(SECRET_MARKER);

  // Metadata recorded in Firestore chatEvents WITHOUT message text or reply text (R7).
  const eventsSnap = await db().collection("chatEvents").get();
  expect(eventsSnap.size).toBe(2);
  for (const doc of eventsSnap.docs) {
    const data = doc.data();
    expect(Object.keys(data).sort()).toEqual([
      "answerPath",
      "createdAt",
      "day",
      "fallbackReason",
      "generatedBy",
      "intent",
      "isConfident",
      "roomCodesCount",
    ]);
    // chatbot-rag R4.2: the answer path from kost-ml, never question text.
    expect(["retrieval", "fallback"]).toContain(data.answerPath);
    const text = JSON.stringify(data);
    expect(text).not.toContain(SECRET_MARKER);
    expect(text).not.toContain("tarifnya Rp850.000");
  }

  // Manager /pengelola/indikator shows the 30-day chatbot activity table (R7.5).
  await signInAsManager(context);
  await page.goto("/pengelola/indikator");
  await expect(page.getByTestId("chatbot-gemini-share")).toContainText("50%");
  await expect(page.getByTestId("chatbot-fallback-share")).toContainText("50%");
  await expect(page.locator('[data-testid="chatbot-intent-row"][data-intent="price"]')).toContainText("1");
  await expect(
    page.locator('[data-testid="chatbot-intent-row"][data-intent="ambiguous_or_general"]'),
  ).toContainText("1");
  await expectFitsPhoneWidth(page);
});

test("room detail widget handles kost-ml down fallback and 429 quota limit without colliding with WhatsApp bar (R4.6, R4.7, R5.4, 13.16)", async ({
  page,
}) => {
  // kost-ml is NOT started -> ml_unavailable fallback.
  await page.goto(`/kamar/${ROOM_CODE}`);
  const launcher = page.getByTestId("chat-widget-toggle");
  await expect(launcher).toBeVisible();

  // Launcher rises above sticky WhatsApp bar with zero bounding-box overlap.
  const launcherBox = await launcher.boundingBox();
  const barBox = await page.getByTestId("whatsapp-bar").boundingBox();
  expect((launcherBox?.y ?? 0) + (launcherBox?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);

  await launcher.click();
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  await expect(page.getByTestId("chat-privacy-notice")).toBeVisible();

  await page.getByTestId("chat-input").fill("Kamar ini masih kosong?");
  await page.getByTestId("chat-submit").click();
  await expect(page.getByTestId("chat-reply-badge")).toHaveText("Jawaban cadangan");
  await expect(page.getByTestId("chat-whatsapp-link")).toBeVisible();

  // Trigger daily limit 429 (project-foundation 13.16).
  await db().doc(`chatQuotaDays/${wibToday()}`).set({ count: 500 });
  await page.getByTestId("chat-input").fill("Berapa harganya?");
  await page.getByTestId("chat-submit").click();
  const errorBox = page.getByTestId("chat-error");
  await expect(errorBox).toBeVisible();
  await expect(errorBox).toContainText("Batas pesan chat hari ini");
  await expect(errorBox.getByTestId("chat-whatsapp-link")).toBeVisible();

  await expectFitsPhoneWidth(page);
});
