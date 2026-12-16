import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { googleMapsUrl } from "@/lib/map-links";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { E2E_SITE, ML_STANDIN_PORT, SERVER_ENV, SERVERS, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

// The computed colour of a six-digit hex token, as getComputedStyle reports it.
const rgbOf = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};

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
type StandInMode = "answer" | "clarify" | "greeting" | "no_data" | "handoff" | "location" | "partial";
let standInMode: StandInMode = "answer";

// Contract 0.11 answers of the stand-in kost-ml; every text is made up.
const WARMUP_SUGGESTIONS = ["Kamar mana yang tersedia?", "Berapa harga kamar non-AC?", "Boleh membawa hewan peliharaan?"];
const ANSWER_SUGGESTIONS = ["Kamar mana yang ada lemari?", "Ada jam malam?"];

function standInAnswer(mode: StandInMode): Record<string, unknown> {
  const base = {
    fallback_reason: null,
    confidence: null,
    is_confident: false,
    room_codes: [],
    generated_by: "static_faq",
    model: null,
    answer_path: "fallback",
    suggestions: ANSWER_SUGGESTIONS,
  };
  switch (mode) {
    case "clarify":
      return {
        ...base,
        reply: 'Kakak mau tanya yang mana dulu? Misalnya "Kamar mana yang ada lemari?" atau "Ada jam malam?".',
        reply_type: "clarify",
        intent: "ambiguous_or_general",
        confidence: 0.78,
        is_confident: true,
      };
    case "greeting":
      return {
        ...base,
        reply: "Halo kak! Aku asisten chatbot Kost Umik Susi. Ada yang bisa aku bantu?",
        reply_type: "greeting",
        intent: "ambiguous_or_general",
      };
    case "no_data":
      return {
        ...base,
        reply: "Info soal itu belum ada di sini, kak. Aku bisa bantu soal fasilitas kamar.",
        reply_type: "no_data",
        fallback_reason: "no_data",
        intent: "unknown",
      };
    case "handoff":
      return {
        ...base,
        reply: "Untuk itu langsung ke pengelola ya, kak.",
        reply_type: "handoff",
        fallback_reason: "out_of_scope",
        intent: "out_of_scope",
        suggestions: [],
      };
    // Contract 0.15: kost-ml sends a template without the address; kost-web writes it.
    case "location":
      return {
        ...base,
        reply: "Alamat dan peta kost ada di bawah ini, kak.",
        reply_type: "location",
        intent: "location_and_contact",
      };
    // Contract 0.16: an answer to part of the question, with the WhatsApp offer.
    case "partial":
      return {
        ...base,
        reply: "Boleh kak, hewan peliharaan diperbolehkan. Soal biaya tambahannya, infonya belum ada di data katalog.",
        reply_type: "answer",
        intent: "house_rules",
        generated_by: "generative",
        model: "gemini-e2e-standin",
        answer_path: "retrieval",
        partial: true,
      };
    default:
      return {
        ...base,
        reply: `Halo kak, kamar ${ROOM_CODE} tarifnya Rp850.000 per bulan.`,
        reply_type: "answer",
        intent: "price",
        confidence: 0.91,
        is_confident: true,
        room_codes: [ROOM_CODE],
        generated_by: "generative",
        model: "gemini-e2e-standin",
        answer_path: "retrieval",
      };
  }
}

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
      if (req.url === "/chat/suggestions") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ suggestions: WARMUP_SUGGESTIONS }));
        return;
      }
      if (req.url === "/chat") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(standInAnswer(standInMode)));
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
    page.getByRole("heading", { level: 1, name: "Kost dekat kampus UPN Surabaya" }),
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
  // Owner's request of 11 December 2026 (WCAG 2.5.3): was "Buka chatbot".
  await expect(launcher).toHaveAttribute("aria-label", "Tanya chatbot");
  await expect(launcher).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);
  // Warmup not sent until opened (14.12).
  expect(standInRequests).toEqual([]);

  const warmupPromise = page.waitForResponse("**/api/chat/warmup");
  await launcher.click();
  // Contract 0.11: 200 with the first pills (chatbot-conversation R6.2).
  expect((await warmupPromise).status()).toBe(200);
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  // Launcher transforms into close button while panel is open (R4.1).
  await expect(launcher).toHaveAttribute("aria-label", "Tutup chatbot");
  await expect(launcher).toHaveAttribute("aria-expanded", "true");

  // Header has no subtitle; greeting bubble and the pills of the warm-up
  // (>= 44 px) appear (R4.5; chatbot-conversation R6.1 replaces the static pills).
  await expect(page.getByTestId("chat-greeting")).toHaveText("Halo kak, mau tanya apa soal kamar?");
  const quickPills = page.getByTestId("chat-suggestion");
  await expect(quickPills).toHaveText(WARMUP_SUGGESTIONS);
  for (let i = 0; i < WARMUP_SUGGESTIONS.length; i++) {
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

  await expect.poll(() => standInRequests.filter((r) => r.url === "/chat/suggestions").length).toBe(1);

  // Closing via close button returns focus to launcher (which reverts to "Tanya chatbot"),
  // and reopening within 30 seconds must NOT send a second warmup (R6.4).
  await page.getByTestId("chat-widget-close").click();
  await expect(page.getByTestId("chat-widget-panel")).toHaveCount(0);
  await expect(launcher).toHaveAttribute("aria-label", "Tanya chatbot");
  await expect(launcher).toBeFocused();
  await launcher.click();
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  await page.waitForTimeout(300);
  expect(standInRequests.filter((r) => r.url === "/chat/suggestions")).toHaveLength(1);
  await expect(page.getByTestId("chat-suggestion")).toHaveText(WARMUP_SUGGESTIONS);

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
  await expect(page.getByTestId("chat-suggestions")).toBeVisible();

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

  // Tapping a pill sends its text via /api/chat; the first pills give way to
  // the pills of the answer, under that answer only (chatbot-conversation R4.6).
  await page.getByTestId("chat-suggestion").filter({ hasText: "Berapa harga kamar non-AC?" }).click();
  await expect(page.getByTestId("chat-message-user").first()).toHaveText("Berapa harga kamar non-AC?");
  await expect(page.getByTestId("chat-message-assistant").first()).toContainText(`kamar ${ROOM_CODE}`);
  await expect(page.getByTestId("chat-suggestion")).toHaveText(ANSWER_SUGGESTIONS);
  await expect(
    page.getByTestId("chat-message-assistant").first().getByTestId("chat-suggestion"),
  ).toHaveCount(ANSWER_SUGGESTIONS.length);
  await expect(page.getByTestId("chat-whatsapp-link")).toHaveCount(0);
  const roomLink = page.getByTestId("chat-room-links").getByRole("link", { name: `Kamar ${ROOM_CODE}` });
  await expect(roomLink).toHaveAttribute("href", `/kamar/${ROOM_CODE}`);
  // public-figma-v4 Task 13 (R15.6, Q2 A): one card per code, with the photo
  // icon box, the code, and "Lihat kamar"; no price, size, or type.
  const cards = page.getByTestId("chat-room-links").getByTestId("chat-room-card");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveText(`Kamar ${ROOM_CODE}Lihat kamar`);
  await expect(cards.first()).not.toContainText("Rp");
  expect(Math.round((await cards.first().boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(64);
  expect(
    await cards.first().locator('span[aria-hidden="true"]').first().evaluate((el) => Math.round(el.getBoundingClientRect().width)),
  ).toBe(52);

  // Shift+Enter adds a newline without sending; Enter submits the message (R4.5).
  standInMode = "clarify";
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
  await expect(launcher).toHaveAttribute("aria-label", "Tanya chatbot");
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
      "nearestTopic",
      // Contract 0.16 (chatbot-conversation R18.4): a boolean, never text.
      "partial",
      "replyType",
      "roomCodesCount",
    ]);
    expect(data.partial).toBe(false);
    // chatbot-rag R4.2: the answer path from kost-ml, never question text.
    expect(["retrieval", "fallback"]).toContain(data.answerPath);
    // chatbot-conversation R7.2: the reply type only.
    expect(["answer", "clarify"]).toContain(data.replyType);
    const text = JSON.stringify(data);
    expect(text).not.toContain(SECRET_MARKER);
    expect(text).not.toContain("tarifnya Rp850.000");
  }

  // owner-insights R4 (contract 0.22): the ANSWER text goes to chatAnswers,
  // the visitor's question never does.
  const answersSnap = await db().collection("chatAnswers").get();
  expect(answersSnap.size).toBe(2);
  for (const doc of answersSnap.docs) {
    const data = doc.data();
    expect(Object.keys(data).sort()).toEqual([
      "answerPath",
      "createdAt",
      "day",
      "expiresAt",
      "replyType",
      "sourceIds",
      "text",
    ]);
    expect(typeof data.text).toBe("string");
    expect(JSON.stringify(data)).not.toContain(SECRET_MARKER);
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
  // public-figma-v4 Task 11 (R14.6) replaced "the launcher rises above the
  // sticky WhatsApp bar": below 1024 px the room page has no launcher; the
  // chatbot button sits in the bar beside the WhatsApp button, without
  // overlapping it, and opens the same panel.
  await expect(page.getByTestId("chat-widget")).toBeAttached();
  await expect(page.getByTestId("chat-widget-toggle")).toHaveCount(0);
  const opener = page.getByTestId("whatsapp-bar").getByTestId("room-chatbot-button-compact");
  await expect(opener).toBeVisible();
  const openerBox = await opener.boundingBox();
  const buttonBox = await page.getByTestId("whatsapp-bar").getByTestId("whatsapp-button").boundingBox();
  expect((openerBox?.x ?? 0) + (openerBox?.width ?? 0)).toBeLessThanOrEqual((buttonBox?.x ?? 0) + 1);

  await opener.click();
  await expect(page.getByTestId("chat-widget-panel")).toBeVisible();
  await expect(page.getByTestId("chat-privacy-notice")).toBeVisible();

  await page.getByTestId("chat-input").fill("Kamar ini masih kosong?");
  await page.getByTestId("chat-submit").click();
  await expect(page.getByTestId("chat-reply-badge")).toHaveText("Jawaban cadangan");
  await expect(page.getByTestId("chat-whatsapp-link")).toBeVisible();

  // Trigger daily limit 429 (project-foundation 13.16). 2,000 is
  // CHAT_DAILY_LIMIT of lib/server/chat-quota.ts (server-only, so not
  // imported here; decision of 3 December 2026, was 500).
  await db().doc(`chatQuotaDays/${wibToday()}`).set({ count: 2_000 });
  await page.getByTestId("chat-input").fill("Berapa harganya?");
  await page.getByTestId("chat-submit").click();
  // public-figma-v4 Task 13 (R15.10, R15.11) replaced "the daily limit shows
  // in the error box": it shows the limit notice with its title, the
  // server's message, and the general WhatsApp button; the input stays on.
  const notice = page.getByTestId("chat-limit-notice");
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute("role", "alert");
  await expect(notice.getByTestId("chat-limit-title")).toHaveText("Batas chat hari ini tercapai");
  await expect(notice).toContainText("Batas pesan chat hari ini untuk semua pengunjung sudah tercapai.");
  await expect(notice.getByTestId("chat-whatsapp-link")).toBeVisible();
  await expect(notice.getByTestId("chat-whatsapp-link")).toHaveAttribute("data-variant", "prominent");
  await expect(page.getByTestId("chat-error")).toHaveCount(0);
  await expect(page.getByTestId("chat-input")).toBeEnabled();
  await expect(page.getByTestId("chat-submit")).toBeEnabled();

  await expectFitsPhoneWidth(page);
});

// public-figma-v4 Task 13 (R15.10, R15.11): the visitor limit (RATE_LIMITED)
// shows the same notice with the visitor message. The visitor ID is a made-up
// UUID set as the cookie, and its count is seeded at the limit of 100
// (CHAT_VISITOR_DAILY_LIMIT, server-only, so not imported here).
test("the visitor limit (429 RATE_LIMITED) shows the limit notice, not the error box, and keeps the input on (public-figma-v4 R15.10, R15.11)", async ({
  page,
  context,
  baseURL,
}) => {
  const visitorId = "0e2e0000-0000-4000-8000-00000000e2e1";
  await context.addCookies([{ name: "visitor", value: visitorId, url: baseURL ?? serverUrl(SERVERS[0].port) }]);
  const day = wibToday();
  await db()
    .doc(`chatVisitorQuotas/${visitorId}_${day}`)
    .set({ count: 100, day, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), updatedAt: new Date() });
  await page.goto("/");
  await page.getByTestId("chat-widget-toggle").click();
  await page.getByTestId("chat-input").fill("Masih ada kamar?");
  await page.getByTestId("chat-submit").click();
  const notice = page.getByTestId("chat-limit-notice");
  await expect(notice).toBeVisible();
  await expect(notice.getByTestId("chat-limit-title")).toHaveText("Batas chat hari ini tercapai");
  await expect(notice).toContainText("batas untuk setiap pengunjung");
  await expect(notice.getByTestId("chat-whatsapp-link")).toBeVisible();
  await expect(page.getByTestId("chat-error")).toHaveCount(0);
  await expect(page.getByTestId("chat-input")).toBeEnabled();
  // The notice stays inside the panel at 360 px.
  const panelBox = await page.getByTestId("chat-widget-panel").boundingBox();
  const noticeBox = await notice.boundingBox();
  expect((noticeBox?.x ?? 0) + (noticeBox?.width ?? 0)).toBeLessThanOrEqual((panelBox?.x ?? 0) + (panelBox?.width ?? 0) + 0.5);
  // Another message still goes to the server, which still answers 429.
  await page.getByTestId("chat-input").fill("Kalau besok?");
  await page.getByTestId("chat-submit").click();
  await expect(notice).toBeVisible();
  await expect(page.getByTestId("chat-message-user")).toHaveCount(0);
});

// public-figma-v4 Task 13 (R15.10): a failure that is not a limit keeps the
// error box without the limit title.
test("a network failure keeps the error box without the limit title (public-figma-v4 R15.10)", async ({ page }) => {
  await page.route("**/api/chat", (route) => route.abort("connectionfailed"));
  await page.goto("/");
  await page.getByTestId("chat-widget-toggle").click();
  await page.getByTestId("chat-input").fill("Masih ada kamar?");
  await page.getByTestId("chat-submit").click();
  await expect(page.getByTestId("chat-error")).toBeVisible();
  await expect(page.getByTestId("chat-limit-notice")).toHaveCount(0);
  await expect(page.getByText("Batas chat hari ini tercapai")).toHaveCount(0);
});

// Spec chatbot-conversation (contract 0.11) at 360 px and 1280 px: the
// greeting shows at once and does not move when the pills arrive, pills are
// tappable, WhatsApp shows per reply type, at most 6 history entries go out,
// and the conversation is gone when the tab closes (R1, R3.4, R4.6, R5, R6.1).
for (const viewport of [
  { name: "360x780", width: 360, height: 780, isMobile: true },
  { name: "1280x800", width: 1280, height: 800, isMobile: false },
]) {
  test(`conversation reply types, pills, and tab memory at ${viewport.name} (chatbot-conversation)`, async ({
    browser,
  }) => {
    await startMlStandIn();
    const warmup = Promise.withResolvers<void>();
    const context = await browser.newContext({
      baseURL: serverUrl(SERVERS[0].port),
      viewport: { width: viewport.width, height: viewport.height },
      isMobile: viewport.isMobile,
      hasTouch: viewport.isMobile,
      deviceScaleFactor: 2,
      locale: "id-ID",
    });
    try {
      const page = await context.newPage();
      await page.route("**/api/chat/warmup", async (route) => {
        await warmup.promise;
        await route.continue();
      });
      await page.goto("/");
      await page.getByTestId("chat-widget-toggle").click();

      // R6.1: the greeting at once, placeholder pills while the warm-up runs.
      const greeting = page.getByTestId("chat-greeting");
      await expect(greeting).toBeVisible();
      await expect(page.getByTestId("chat-suggestions-loading")).toBeVisible();
      await expect(page.getByTestId("chat-suggestions-loading")).toHaveAttribute("aria-busy", "true");
      // Isolate the arrival of the suggestions from the panel entrance.
      await expect(page.getByTestId("chat-widget-panel")).toHaveCSS("transform", "none");
      await expect(page.getByTestId("chat-suggestions-loading")).toBeVisible();
      const greetingBefore = await greeting.boundingBox();
      warmup.resolve();
      await expect(page.getByTestId("chat-suggestion")).toHaveText(WARMUP_SUGGESTIONS);
      await expect(page.getByTestId("chat-suggestions-loading")).toHaveCount(0);
      const greetingAfter = await greeting.boundingBox();
      expect(greetingAfter?.x).toBe(greetingBefore?.x);
      expect(greetingAfter?.y).toBe(greetingBefore?.y);
      expect(greetingAfter?.height).toBe(greetingBefore?.height);
      const suggestionsBox = page.getByTestId("chat-suggestions");
      const suggestionBoxes = [];
      for (const pill of await page.getByTestId("chat-suggestion").all()) {
        const box = (await pill.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        suggestionBoxes.push(box);
      }
      // Suggestions are stacked vertically as a full list (no horizontal scrolling).
      const container = (await suggestionsBox.boundingBox())!;
      expect(await suggestionsBox.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (let i = 0; i < suggestionBoxes.length; i += 1) {
        expect(suggestionBoxes[i].x + suggestionBoxes[i].width).toBeLessThanOrEqual(container.x + container.width + 1);
        if (i > 0) {
          expect(suggestionBoxes[i].y).toBeGreaterThanOrEqual(suggestionBoxes[i - 1].y + suggestionBoxes[i - 1].height - 1);
        }
      }
      if (!viewport.isMobile) {
        const firstPill = page.getByTestId("chat-suggestion").first();
        await firstPill.hover();
        await expect(firstPill).not.toHaveCSS("transform", "none");
      }
      await expect(page.getByTestId("chat-whatsapp-link")).toHaveCount(0);

      // R1.9 (round 2): "Chat pengelola" sits in the header, with the general
      // template (no room link), fits the width, and is never recorded.
      const managerLink = page.getByTestId("chat-manager-link");
      await expect(managerLink).toBeVisible();
      await expect(managerLink).toHaveText("Chat pengelola");
      await expect(managerLink).toHaveAttribute("target", "_blank");
      await expect(managerLink).toHaveAttribute("rel", "noopener noreferrer");
      const managerHref = (await managerLink.getAttribute("href")) ?? "";
      expect(managerHref).toBe(whatsappGeneralUrl(E2E_SITE.whatsappNumber, "Kost Umik Susi"));
      expect(decodeURIComponent(managerHref)).not.toContain("/kamar/");
      const managerBox = await managerLink.boundingBox();
      const closeBox = await page.getByTestId("chat-widget-close").boundingBox();
      const panelBox = await page.getByTestId("chat-widget-panel").boundingBox();
      expect(managerBox?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect((managerBox?.x ?? 0) + (managerBox?.width ?? 0)).toBeLessThanOrEqual(closeBox?.x ?? 0);
      expect(managerBox?.x ?? -1).toBeGreaterThanOrEqual(panelBox?.x ?? 0);
      expect((closeBox?.x ?? 0) + (closeBox?.width ?? 0)).toBeLessThanOrEqual(viewport.width);
      await context.route("https://wa.me/**", (route) => route.abort());
      const apiRequests: string[] = [];
      const onRequest = (request: { url: () => string }) => {
        if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
      };
      page.on("request", onRequest);
      const [popup] = await Promise.all([context.waitForEvent("page"), managerLink.click()]);
      await popup.close();
      await page.waitForTimeout(300);
      page.off("request", onRequest);
      expect(apiRequests).toEqual([]);

      const latest = () => page.getByTestId("chat-message-assistant").last();
      const send = async (text: string, mode: StandInMode, expectedCount: number) => {
        standInMode = mode;
        await page.getByTestId("chat-input").fill(text);
        await page.getByTestId("chat-submit").click();
        await expect(page.getByTestId("chat-message-assistant")).toHaveCount(expectedCount);
      };

      // A pill is tappable and sends its own text.
      standInMode = "answer";
      await page.getByTestId("chat-suggestion").filter({ hasText: "Kamar mana yang tersedia?" }).click();
      await expect(page.getByTestId("chat-message-user").first()).toHaveText("Kamar mana yang tersedia?");
      await expect(latest()).toHaveAttribute("data-reply-type", "answer");
      await expect(latest().getByTestId("chat-suggestion")).toHaveText(ANSWER_SUGGESTIONS);

      // R1.2: a greeting has no WhatsApp at all.
      await send("halo", "greeting", 2);
      await expect(latest()).toHaveAttribute("data-reply-type", "greeting");
      await expect(latest().getByTestId("chat-reply-badge")).toHaveCount(0);
      await expect(page.getByTestId("chat-whatsapp-link")).toHaveCount(0);

      // R1.5: no_data offers WhatsApp as one option among the pills.
      await send("zxcvbnm", "no_data", 3);
      await expect(latest().getByTestId("chat-reply-badge")).toHaveText("Info belum tersedia");
      const option = latest().getByTestId("chat-suggestions").getByTestId("chat-whatsapp-link");
      await expect(option).toHaveAttribute("data-variant", "option");
      // public-figma-v4 Task 12 (R15.1; design.md 6.6 [asumsi Task 12] (h))
      // replaced "the option is ink underlined text" (public-redesign R9.5):
      // it is strong blue underlined text, not a bordered pill, and still at
      // least 44 px tall.
      const optionStyle = await option.evaluate((el) => ({
        color: getComputedStyle(el).color,
        decoration: getComputedStyle(el).textDecorationLine,
        border: getComputedStyle(el).borderTopWidth,
        height: el.getBoundingClientRect().height,
      }));
      expect(optionStyle.color).toBe(rgbOf("#1D4ED8"));
      expect(optionStyle.decoration).toBe("underline");
      expect(optionStyle.border).toBe("0px");
      expect(optionStyle.height).toBeGreaterThanOrEqual(44);
      await expect(latest().getByTestId("chat-suggestion")).toHaveText(ANSWER_SUGGESTIONS);

      // R3.4: handoff shows the prominent WhatsApp button; earlier pills are gone.
      await send("mau ngobrol sama pengelola", "handoff", 4);
      await expect(latest().getByTestId("chat-reply-badge")).toHaveText("Perlu pengelola");
      await expect(page.getByTestId("chat-whatsapp-link")).toHaveCount(1);
      await expect(latest().getByTestId("chat-whatsapp-link")).toHaveAttribute("data-variant", "prominent");
      await expect(page.getByTestId("chat-suggestion")).toHaveCount(0);

      // R5.1: the fourth message went out with exactly the last 6 entries.
      const chats = standInRequests.filter((request) => request.url === "/chat");
      expect(chats).toHaveLength(4);
      const lastBody = JSON.parse(chats[3].body) as { history: Array<{ role: string; content: string }> };
      expect(lastBody.history).toHaveLength(6);
      expect(lastBody.history[0]).toEqual({ role: "user", content: "Kamar mana yang tersedia?" });
      expect(lastBody.history.at(-1)?.role).toBe("assistant");

      // R14 (contract 0.15): the address from the configuration with the map
      // button; no badge and no WhatsApp; chatEvents keeps only the type.
      await send("kostnya dimana", "location", 5);
      await expect(latest()).toHaveAttribute("data-reply-type", "location");
      await expect(latest()).toContainText(`Kost Umik Susi beralamat di ${SERVER_ENV.KOST_ADDRESS}.`);
      await expect(latest()).not.toContainText("di bawah ini");
      await expect(latest().getByTestId("chat-reply-badge")).toHaveCount(0);
      // The earlier handoff keeps its own button; the location reply adds none.
      await expect(latest().getByTestId("chat-whatsapp-link")).toHaveCount(0);
      await expect(page.getByTestId("chat-whatsapp-link")).toHaveCount(1);
      const mapsLink = latest().getByTestId("chat-maps-link");
      await expect(mapsLink).toHaveText("Buka di Google Maps");
      await expect(mapsLink).toHaveAttribute("href", googleMapsUrl(E2E_SITE.mapLat, E2E_SITE.mapLng));
      await expect(mapsLink).toHaveAttribute("target", "_blank");
      await expect(mapsLink).toHaveAttribute("rel", "noopener noreferrer");
      expect((await mapsLink.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
      const events = (await db().collection("chatEvents").get()).docs.map((doc) => doc.data());
      expect(events.map((event) => event.replyType)).toContain("location");
      expect(JSON.stringify(events)).not.toContain(SERVER_ENV.KOST_ADDRESS);

      // R18 (contract 0.16): a partial answer has no badge and offers WhatsApp
      // as one option among the pills; chatEvents records partial true.
      await send("boleh bawa kucing, ada biaya tambahan?", "partial", 6);
      await expect(latest()).toHaveAttribute("data-reply-type", "answer");
      await expect(latest().getByTestId("chat-reply-badge")).toHaveCount(0);
      const partialOption = latest().getByTestId("chat-suggestions").getByTestId("chat-whatsapp-link");
      await expect(partialOption).toHaveAttribute("data-variant", "option");
      await expect(latest().getByTestId("chat-suggestion")).toHaveText(ANSWER_SUGGESTIONS);
      const partialEvents = (await db().collection("chatEvents").get()).docs.map((doc) => doc.data());
      expect(partialEvents.filter((event) => event.partial === true)).toHaveLength(1);

      if (viewport.isMobile) {
        await expectFitsPhoneWidth(page);
        await expectTouchTargets(page);
      }

      // R5.2: no conversation text in browser storage (the visit tracker's own
      // sessionStorage keys hold page paths only); a new tab starts empty.
      const stored = await page.evaluate(() =>
        [window.localStorage, window.sessionStorage]
          .flatMap((storage) => Object.keys(storage).map((key) => `${key}=${storage.getItem(key) ?? ""}`))
          .join("\n"),
      );
      for (const text of [
        "Kamar mana yang tersedia?",
        "halo",
        "zxcvbnm",
        "mau ngobrol sama pengelola",
        "kostnya dimana",
        "boleh bawa kucing, ada biaya tambahan?",
      ]) {
        expect(stored).not.toContain(text);
      }
      expect(stored.toLowerCase()).not.toContain("chat");
      await page.close();
      const reopened = await context.newPage();
      await reopened.goto("/");
      await reopened.getByTestId("chat-widget-toggle").click();
      await expect(reopened.getByTestId("chat-greeting")).toBeVisible();
      await expect(reopened.getByTestId("chat-message-user")).toHaveCount(0);
      await expect(reopened.getByTestId("chat-message-assistant")).toHaveCount(0);
    } finally {
      warmup.resolve();
      await context.close();
    }
  });
}
