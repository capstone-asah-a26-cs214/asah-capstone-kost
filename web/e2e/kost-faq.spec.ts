import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { FIRESTORE_DOWN_SERVER, ML_STANDIN_PORT, serverUrl } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";
import { startStandalone, type StandaloneProcess } from "./standalone-process";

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

// public-redesign colours (globals.css and PUBLIC_THEME_OVERRIDES).
const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
const SIGN = rgb("#123057");
const SIGN_INK_2 = rgb("#C9D6E8");
const WHITE = "rgb(255, 255, 255)";
const PUBLIC_INK = rgb(PUBLIC_THEME_OVERRIDES.ink);
const PUBLIC_ACCENT = rgb(PUBLIC_THEME_OVERRIDES.accent);
const CONTROL_LINE = rgb(PUBLIC_THEME_OVERRIDES["control-line"]);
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

  // public-redesign Task 9 (R8.1 to R8.5, PD8; design.md 6.6).
  test("is laid out in the public style: navy board, outlined topic links, pictogram panels, one accent in the ask block (public-redesign R8)", async ({
    page,
  }) => {
    for (const [topic, question] of [
      ["jam_malam", "Apakah ada jam malam?"],
      ["hewan", "Boleh membawa hewan peliharaan?"],
      ["pembayaran", "Kapan membayar sewa?"],
    ] as const) {
      await seedFaqDoc({ topic, question, answer: `Jawaban uji ${topic}.`, status: "verified", active: true });
    }
    const wrapper = page.locator('[data-theme="public"]');
    const look = (locator: ReturnType<typeof page.locator>) =>
      locator.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          color: style.color,
          background: style.backgroundColor,
          border: style.borderTopColor,
          decoration: style.textDecorationLine,
          height: el.getBoundingClientRect().height,
        };
      });

    for (const viewport of [
      { width: 360, height: 800 },
      { width: 1280, height: 800 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto("/biaya-dan-aturan");
      await expect(wrapper.getByTestId("faq-topic-group")).toHaveCount(3);
      const at = `${viewport.width}`;

      // R8.1: the ink underlined way back, then the navy board with the label and the H1.
      const back = wrapper.getByRole("link", { name: "Kembali ke katalog kamar" });
      expect(await look(back), at).toMatchObject({ color: PUBLIC_INK, decoration: "underline" });
      const board = wrapper.getByTestId("faq-sign-board");
      expect((await look(board)).background, at).toBe(SIGN);
      await expect(wrapper.getByTestId("faq-board-label")).toHaveText("Informasi umum, Kost Umik Susi");
      expect((await look(wrapper.getByTestId("faq-board-label"))).color, at).toBe(SIGN_INK_2);
      const h1 = wrapper.getByRole("heading", { level: 1, name: /Biaya & aturan kost/i });
      expect((await look(h1)).color, at).toBe(WHITE);
      expect(await board.locator("h1").count()).toBe(1);
      const backBox = await back.boundingBox();
      const boardBox = await board.boundingBox();
      expect((backBox?.y ?? 0) + (backBox?.height ?? 0), at).toBeLessThanOrEqual((boardBox?.y ?? 0) + 1);

      // R8.2: outlined topic links of at least 44 px, in the stored topic order.
      const links = wrapper.getByTestId("faq-topic-link");
      await expect(links).toHaveText(["Jam malam", "Hewan peliharaan", "Pembayaran"]);
      for (const link of await links.all()) {
        const linkLook = await look(link);
        expect(linkLook.border, at).toBe(CONTROL_LINE);
        expect(linkLook.height, at).toBeGreaterThanOrEqual(44);
      }

      // R8.3: each topic is a white panel headed by one navy pictogram and the topic name.
      for (const group of await wrapper.getByTestId("faq-topic-group").all()) {
        expect((await look(group)).background, at).toBe(WHITE);
        const pictogram = group.locator("h2 [data-testid='faq-pictogram']");
        await expect(pictogram).toHaveCount(1);
        expect((await look(pictogram)).background, at).toBe(SIGN);
        expect(await pictogram.getAttribute("aria-hidden")).toBe("true");
      }
      await expect(wrapper.getByRole("heading", { level: 2, name: "Jam malam" })).toBeVisible();

      // R8.4: the ask block holds one accent "Tanya pengelola" and one outlined "Lihat semua kamar".
      const block = wrapper.locator("#tanya-pengelola");
      const accents = await block.evaluate(
        (el, accent) =>
          Array.from(el.querySelectorAll<HTMLElement>("a, button"))
            .filter((node) => getComputedStyle(node).backgroundColor === accent)
            .map((node) => node.innerText.trim()),
        PUBLIC_ACCENT,
      );
      expect(accents, at).toEqual(["Tanya pengelola"]);
      expect(await look(block.getByRole("link", { name: "Lihat semua kamar" })), at).toMatchObject({
        background: WHITE,
        border: CONTROL_LINE,
      });

      if (viewport.width < 768) await expectFitsPhoneWidth(page);
      if (viewport.width >= 1024) {
        // The topic navigation is a sticky 260 px left column on Desktop.
        const nav = wrapper.getByTestId("faq-topic-nav");
        const navBox = await nav.boundingBox();
        const firstPanel = await wrapper.getByTestId("faq-topic-group").first().boundingBox();
        expect(await nav.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
        expect(Math.round(navBox?.width ?? 0)).toBe(260);
        expect((navBox?.x ?? 0) + (navBox?.width ?? 0)).toBeLessThanOrEqual(firstPanel?.x ?? 0);
      }
    }
  });

  test("keeps the empty state in the public style (R8.5)", async ({ page }) => {
    await page.goto("/biaya-dan-aturan");
    const empty = page.locator('[data-theme="public"] [data-testid="public-faq-empty"]');
    await expect(empty).toBeVisible();
    const button = empty.getByRole("link", { name: "Lihat katalog kamar" });
    expect(
      await button.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor]),
    ).toEqual([WHITE, CONTROL_LINE]);
    await expect(page.getByTestId("faq-sign-board")).toBeVisible();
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

    // Scoped to the reply bubble: the screen-reader live region (R13.3)
    // repeats the same text.
    await expect(page.getByTestId("chat-message-assistant").getByText(/Boleh, kecuali anjing\./i)).toBeVisible();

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

// public-redesign R8.5: the failure view of /biaya-dan-aturan in the public
// style, on a server whose Firestore cannot be reached.
test.describe("the failure view of /biaya-dan-aturan (public-redesign R8.5)", () => {
  let firestoreDown: StandaloneProcess | undefined;

  test.afterAll(async () => {
    await firestoreDown?.stop();
    firestoreDown = undefined;
  });

  test("shows the failure with an outlined retry and an ink underlined way back", async ({ page }) => {
    firestoreDown ??= await startStandalone({
      port: FIRESTORE_DOWN_SERVER.port,
      publicBaseUrl: FIRESTORE_DOWN_SERVER.publicBaseUrl,
      env: { FIRESTORE_EMULATOR_HOST: FIRESTORE_DOWN_SERVER.firestoreEmulatorHost },
    });
    await page.goto(`${serverUrl(FIRESTORE_DOWN_SERVER.port)}/biaya-dan-aturan`);
    const failed = page.locator('[data-theme="public"] [data-testid="public-faq-failed"]');
    await expect(failed).toBeVisible({ timeout: 30_000 });
    const retry = failed.getByRole("link", { name: "Muat ulang" });
    await expect(retry).toHaveAttribute("href", "/biaya-dan-aturan");
    expect(await retry.evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopColor])).toEqual([
      WHITE,
      CONTROL_LINE,
    ]);
    const back = failed.getByRole("link", { name: "Kembali ke katalog" });
    await expect(back).toHaveAttribute("href", "/");
    expect(await back.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine])).toEqual([
      PUBLIC_INK,
      "underline",
    ]);
  });
});
