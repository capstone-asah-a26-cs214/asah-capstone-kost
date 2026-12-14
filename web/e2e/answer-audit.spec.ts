import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { ML_STANDIN_PORT } from "./env";
import { clearFirestore, db, seedRoom } from "./helpers";
import { expectFitsPhoneWidth, expectTouchTargets, signInAsManager } from "./panel-helpers";

const route = "/pengelola/chatbot";

test("only an authorized explicit audit checks masked answers, keeps history during failure and withholds newer facts", async ({
  page, context, request,
}) => {
  await clearFirestore();
  const calls: string[] = [];
  let offline = false;
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      if (req.url !== "/audit-answer" || req.method !== "POST") {
        res.writeHead(404).end();
        return;
      }
      calls.push(Buffer.concat(chunks).toString("utf8"));
      res.writeHead(offline ? 503 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ results: [
        { label: "review", topic: "pets", source_index: 0 },
        { label: "consistent", topic: "price", source_index: 0 },
      ] }));
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(ML_STANDIN_PORT, "127.0.0.1", resolve);
  });
  try {
    expect((await request.get(route + "?audit=1", { maxRedirects: 0 })).status()).toBe(307);
    await signInAsManager(context);
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(route + "?audit=1");
    await expect(page.getByTestId("chat-answers-empty")).toBeVisible();
    await expect(page.getByRole("button", { name: "Periksa fakta" })).toHaveCount(0);
    const early = Timestamp.fromMillis(Date.now() - 100_000);
    const now = Date.now();
    const facts = {
      topic: "hewan", question: "Pertanyaan FAQ uji", answer: "Hewan boleh kecuali anjing.",
      sourceNote: "Privat uji", status: "verified", active: true, updatedAt: early,
    };
    await db().doc("faqEntries/QA").set(facts);
    await seedRoom("UJI-01", { updatedAt: early, statusUpdatedAt: early, monthlyPrice: 950_000 });
    const replies = [
      { text: "Anjing boleh dibawa.", sourceIds: ["faq:QA"] },
      { text: "Kamar UJI-01 Rp950.000 per bulan.", sourceIds: ["UJI-01"] },
      { text: "Jawaban lama.", sourceIds: ["faq:HILANG"] },
    ];
    for (const [index, reply] of replies.entries()) {
      await db().doc(`chatAnswers/REPLY-${index}`).set({
        ...reply, replyType: "answer", answerPath: "retrieval", createdAt: Timestamp.fromMillis(now - index),
      });
    }
    await page.goto(route);
    await expect(page.getByTestId("chat-answer")).toHaveCount(3);
    expect(calls).toHaveLength(0);
    await page.getByRole("button", { name: "Periksa fakta" }).click();
    await expect(page.getByTestId("audit-review")).toContainText(facts.answer);
    await expect(page.getByTestId("audit-consistent")).toContainText("Rp950.000 per bulan");
    await expect(page.getByTestId("audit-unknown")).toContainText("Fakta saat jawaban dibuat tidak dapat dipastikan");
    expect(calls).toHaveLength(1);
    expect(calls[0]).not.toMatch(/Privat|Pertanyaan|REPLY|HILANG|Jawaban lama|faq:QA/);
    await expectFitsPhoneWidth(page);
    await expectTouchTargets(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByTestId("audit-review")).toBeVisible();

    offline = true;
    await page.getByRole("button", { name: "Periksa lagi" }).click();
    await expect(page.getByText(/Pemeriksaan belum tersedia/)).toBeVisible();
    await expect(page.getByTestId("chat-answer")).toHaveCount(3);
    expect(calls).toHaveLength(2);
    await db().doc("faqEntries/QA").update({ updatedAt: Timestamp.now() });
    await db().doc("rooms/UJI-01").update({ verificationStatus: "draft" });
    await page.getByRole("button", { name: "Periksa lagi" }).click();
    await expect(page.getByTestId("audit-unknown")).toHaveCount(3);
    await page.getByRole("button", { name: "Tutup hasil" }).click();
    await expect(page.getByRole("button", { name: "Periksa fakta" })).toBeVisible();
    expect(calls).toHaveLength(2);
    expect((await db().collection("chatAnswers").get()).size).toBe(3);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
