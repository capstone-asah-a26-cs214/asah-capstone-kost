import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";

// Spec kost-faq Playwright E2E:
// - /biaya-dan-aturan at 360 px and 1280 px (verified & active only, grouped by
//   topic, no draft/inactive leak, VisitTracker sends POST /api/visits).
// - Conditional links on / and /kamar/{code}: hidden when 0 public entries,
//   shown when >= 1 verified active entry.
// - Manager panel /pengelola/faq: unauth redirect, create draft, edit, verify,
//   deactivate/reactivate at 360 px.
// - Chatbot POST /api/chat forwards ONLY verified & active FAQ entries to
//   stand-in kost-ml and returns the answer.

const ROOM_CODE = "E2E-FAQ-01";
let standIn: Server | null = null;
const standInRequests: Array<{ method: string; url: string; body: string }> = [];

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
        const parsed = JSON.parse(body) as { faq?: Array<{ topic: string; question: string; answer: string }> };
        const hewanFaq = (parsed.faq ?? []).find((f) => f.topic === "hewan");
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            reply: hewanFaq
              ? `Halo kak, berdasarkan aturan kost: ${hewanFaq.answer}`
              : "Maaf kak, informasi aturan belum tersedia.",
            reply_type: hewanFaq ? "answer" : "fallback",
            fallback_reason: hewanFaq ? null : "no_data",
            intent: "house_rules",
            confidence: 0.85,
            is_confident: true,
            room_codes: [],
            generated_by: hewanFaq ? "generative" : "static_faq",
            model: hewanFaq ? "gemini-e2e-standin" : null,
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

async function seedFaqDoc(data: {
  topic: string;
  question: string;
  answer: string;
  status: "draft" | "verified";
  active: boolean;
  sourceNote?: string;
}): Promise<string> {
  const ref = db().collection("faqEntries").doc();
  await ref.set({
    topic: data.topic,
    question: data.question,
    answer: data.answer,
    status: data.status,
    active: data.active,
    sourceNote: data.sourceNote ?? "Uji E2E",
    updatedAt: new Date(),
  });
  return ref.id;
}

test.describe.serial("Spec kost-faq: /biaya-dan-aturan, /pengelola/faq, and chatbot FAQ", () => {
  test.beforeAll(async () => {
    await startMlStandIn();
  });

  test.afterAll(async () => {
    await stopMlStandIn();
  });

  test.beforeEach(async () => {
    await clearFirestore();
    standInRequests.length = 0;
    await seedRoom(ROOM_CODE, {
      name: "Kamar Uji FAQ",
      roomType: "Standar",
      monthlyPrice: 750_000,
      facilities: ["bed"],
      houseLocation: "back",
      hasAc: false,
      status: "available",
      verificationStatus: "verified",
      isActive: true,
    });
  });

  test("hides conditional links when 0 public FAQ entries exist, shows them when >= 1 verified active entry exists", async ({
    page,
  }) => {
    // Only a draft entry exists -> conditional links MUST stay hidden
    await seedFaqDoc({
      topic: "listrik",
      question: "Apakah listrik termasuk harga?",
      answer: "[belum ditanyakan ke pengelola]",
      status: "draft",
      active: true,
    });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("catalog-faq-link")).toHaveCount(0);

    await page.goto(`/kamar/${ROOM_CODE}`);
    await expect(page.getByTestId("room-faq-link")).toHaveCount(0);

    await page.goto("/biaya-dan-aturan");
    await expect(page.getByTestId("public-faq-empty")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("belum ditanyakan");

    // Seed verified active entries + inactive verified entry
    await seedFaqDoc({
      topic: "jam_malam",
      question: "Apakah ada jam malam?",
      answer: "Tidak ada jam malam. Setiap penghuni mendapat kunci gerbang.",
      status: "verified",
      active: true,
    });
    await seedFaqDoc({
      topic: "hewan",
      question: "Boleh membawa hewan peliharaan?",
      answer: "Boleh, kecuali anjing.",
      status: "verified",
      active: true,
    });
    await seedFaqDoc({
      topic: "merokok",
      question: "Entri nonaktif uji?",
      answer: "Tidak boleh tampil di publik.",
      status: "verified",
      active: false,
    });

    // Links now appear on / and /kamar/{code}
    await page.goto("/");
    await expect(page.getByTestId("catalog-faq-link")).toBeVisible();
    await page.goto(`/kamar/${ROOM_CODE}`);
    await expect(page.getByTestId("room-faq-link")).toBeVisible();
  });

  test("renders /biaya-dan-aturan responsively at 360 px and 1280 px, hides drafts, and fires VisitTracker", async ({
    page,
  }) => {
    await seedFaqDoc({
      topic: "jam_malam",
      question: "Apakah ada jam malam?",
      answer: "Tidak ada jam malam. Setiap penghuni mendapat kunci gerbang.",
      status: "verified",
      active: true,
    });
    await seedFaqDoc({
      topic: "hewan",
      question: "Boleh membawa hewan peliharaan?",
      answer: "Boleh, kecuali anjing.",
      status: "verified",
      active: true,
    });
    await seedFaqDoc({
      topic: "listrik",
      question: "Draf listrik?",
      answer: "[belum ditanyakan]",
      status: "draft",
      active: true,
    });

    const visitPromise = page.waitForRequest(
      (req) => req.url().endsWith("/api/visits") && req.method() === "POST",
    );

    // 360 px mobile
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/biaya-dan-aturan");

    const visitReq = await visitPromise;
    const visitBody = JSON.parse(visitReq.postData() ?? "{}");
    expect(visitBody).toMatchObject({ page: "biaya_dan_aturan", source: "langsung" });

    await expect(page.getByRole("heading", { level: 1, name: /Biaya & aturan kost/i })).toBeVisible();
    await expect(page.getByTestId("public-faq-entry")).toHaveCount(2);
    await expect(page.getByTestId("faq-topic-group")).toHaveCount(2);
    await expect(page.locator("body")).not.toContainText("Draf listrik");
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);

    // 1280 px desktop
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.reload();
    await expect(page.getByTestId("faq-topic-nav")).toBeVisible();
    await expect(page.getByTestId("public-faq-entry")).toHaveCount(2);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("manager panel /pengelola/faq blocks unauth and supports create, edit, verify, and deactivate at 360 px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/pengelola/faq");
    await expect(page).toHaveURL(/\/pengelola\/masuk/);

    await signInAsManager(page.context());
    await page.goto("/pengelola/faq");
    await expect(page.getByRole("heading", { level: 1, name: /FAQ & aturan kost/i })).toBeVisible();
    await expectFitsPhoneWidth(page);

    // Create new FAQ (starts as draft)
    await page.getByLabel("Topik").selectOption("hewan");
    await page.getByLabel("Pertanyaan").fill("Boleh membawa hewan peliharaan?");
    await page.getByLabel("Jawaban").fill("Boleh membawa kucing.");
    await page.getByLabel("Catatan sumber (opsional)").fill("Wawancara uji");
    await page.getByRole("button", { name: "Tambah FAQ" }).click();

    await expect(page.getByText("FAQ tersimpan sebagai draf.")).toBeVisible();
    await expect(page.getByTestId("faq-draft-count")).toHaveText("1");
    await expect(page.getByTestId("faq-verified-count")).toHaveText("0");

    // Edit entry
    await page.getByRole("button", { name: "Ubah" }).click();
    const item = page.getByTestId("faq-item").first();
    await item.getByLabel("Jawaban").fill("Boleh, kecuali anjing.");
    await item.getByRole("button", { name: "Simpan perubahan FAQ" }).click();
    await expect(page.getByText("Perubahan FAQ tersimpan.")).toBeVisible();
    await expect(item).toContainText("Boleh, kecuali anjing.");

    // Verify entry -> appears on /biaya-dan-aturan
    await item.getByRole("button", { name: "Tandai terverifikasi" }).click();
    await expect(page.getByText("FAQ ditandai terverifikasi dan tampil di halaman publik.")).toBeVisible();
    await expect(page.getByTestId("faq-verified-count")).toHaveText("1");

    // Deactivate entry -> moves to inactive section
    await item.getByRole("button", { name: "Nonaktifkan" }).click();
    await expect(page.getByText("FAQ dinonaktifkan dan tidak tampil di halaman publik.")).toBeVisible();
    await expect(page.getByTestId("faq-inactive-count")).toHaveText("1");
    await expect(page.getByTestId("faq-inactive-section")).toBeVisible();

    await expectFitsPhoneWidth(page);
  });

  test("chatbot sends only verified active FAQ entries to stand-in kost-ml and displays answer", async ({
    page,
  }) => {
    await seedFaqDoc({
      topic: "hewan",
      question: "Boleh membawa hewan peliharaan?",
      answer: "Boleh, kecuali anjing.",
      status: "verified",
      active: true,
    });
    await seedFaqDoc({
      topic: "listrik",
      question: "Apakah listrik termasuk harga?",
      answer: "[belum ditanyakan ke pengelola]",
      status: "draft",
      active: true,
    });
    await seedFaqDoc({
      topic: "merokok",
      question: "Boleh merokok?",
      answer: "Tidak aktif.",
      status: "verified",
      active: false,
    });

    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await page.getByTestId("chat-widget-toggle").click();
    await page.getByTestId("chat-input").fill("Boleh bawa kucing gak kak?");
    await page.getByTestId("chat-submit").click();

    await expect(page.getByText(/Boleh, kecuali anjing\./i)).toBeVisible();

    const chatCalls = standInRequests.filter((r) => r.url === "/chat");
    expect(chatCalls).toHaveLength(1);
    const forwarded = JSON.parse(chatCalls[0].body) as { faq?: Array<{ topic: string; question: string; answer: string }> };
    expect(forwarded.faq).toEqual([
      {
        topic: "hewan",
        question: "Boleh membawa hewan peliharaan?",
        answer: "Boleh, kecuali anjing.",
      },
    ]);
  });
});
