import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { clearFirestore, db, seedRoom } from "./helpers";
import { signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 21 (R16.6, R16.7, K20, T13-2, T13-10; [turunan PF33]):
// a room code is never broken in two and never leaves its card, on every
// panel screen that shows one, with the short codes of the kost and with the
// longest one the form takes (20 characters). Every code is found in the text
// of the page itself, so a new place is checked too; free text (an answer of
// the chatbot) is left out. Made-up CONTOH rooms, synthetic prices.

const DAY_MS = 86_400_000;
const LONG = "CONTOH-BELAKANG-0012";
const LONG_DRAFT = "CONTOH-DEPAN-DRAF-03";
const LONG_INACTIVE = "CONTOH-TIDAKAKTIF-04";
const CODES = ["CONTOH-01", "CONTOH-012", LONG, LONG_DRAFT, LONG_INACTIVE];
const WIDTHS = [360, 768, 1024, 1200, 1280] as const;

const wibDay = (offsetDays = 0) => new Date(Date.now() + 7 * 3_600_000 + offsetDays * DAY_MS).toISOString().slice(0, 10);

async function seedPanel(): Promise<void> {
  const now = Timestamp.now();
  const before = Timestamp.fromMillis(Date.now() - 12 * DAY_MS);
  await seedRoom("CONTOH-01", { status: "available", monthlyPrice: 1234567, statusUpdatedAt: before });
  await seedRoom("CONTOH-012", { status: "unconfirmed", monthlyPrice: 1234567 });
  await seedRoom(LONG, { status: "available", monthlyPrice: 1234567, statusUpdatedAt: before });
  await seedRoom("CONTOH-02", { status: "occupied", availableFrom: wibDay(-3) });
  await seedRoom(LONG_DRAFT, { status: "unconfirmed", verificationStatus: "draft", monthlyPrice: null });
  await seedRoom(LONG_INACTIVE, { status: "available", monthlyPrice: 1234567, isActive: false });
  // One room with a long code whose date has passed ("Perlu perhatian").
  await seedRoom("CONTOH-LEWAT-TGL-005", { status: "occupied", availableFrom: wibDay(-5), monthlyPrice: 1234567 });
  await db().doc(`whatsappClickDays/${wibDay()}`).set({
    counts: { "CONTOH-01": 5, "CONTOH-012": 3, [LONG]: 120 },
    bySource: { langsung: 128 },
    updatedAt: now,
  });
  for (const location of ["CONTOH-01", LONG]) {
    await db().collection("maintenanceLogs").add({
      location,
      category: "water",
      note: "Catatan uji.",
      status: "reported",
      reportedDay: wibDay(),
      doneDay: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  await db().collection("chatAnswers").add({
    text: "Jawaban uji.",
    replyType: "answer",
    answerPath: "retrieval",
    sourceIds: ["faq:CONTOH-FAQ", "CONTOH-01", "CONTOH-012", LONG],
    day: wibDay(),
    createdAt: now,
    expiresAt: Timestamp.fromMillis(now.toMillis() + 90 * DAY_MS),
  });
}

type Found = { code: string; lines: number; inside: boolean; place: string };

// Every room code in the visible text of the page: on how many lines it
// stands, and whether it stays inside every box around it.
async function codesOnPage(page: Page): Promise<Found[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(
    (codes) => {
      const found: Found[] = [];
      type Found = { code: string; lines: number; inside: boolean; place: string };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!parent || parent.closest('script, style, textarea, select, title, [data-testid="chat-answer-text"]')) continue;
        for (const code of codes) {
          for (const match of (node.textContent ?? "").matchAll(new RegExp(`(?<![A-Z0-9-])${code}(?![A-Z0-9-])`, "g"))) {
            const range = document.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + code.length);
            const boxes = Array.from(range.getClientRects()).filter((box) => box.width > 1 && box.height > 1);
            if (boxes.length === 0) continue;
            const left = Math.min(...boxes.map((box) => box.left));
            const right = Math.max(...boxes.map((box) => box.right));
            let inside = true;
            for (let el: Element | null = parent; el && el !== document.body; el = el.parentElement) {
              const style = getComputedStyle(el);
              if (style.display === "inline" || style.display === "contents") continue;
              const box = el.getBoundingClientRect();
              if (left < box.left - 0.5 || right > box.right + 0.5) inside = false;
              // An open dialog or a fixed notice lies over the page, not in
              // the card it is written in.
              if (el.tagName === "DIALOG" || style.position === "fixed") break;
            }
            const place = parent.closest("[data-testid]")?.getAttribute("data-testid") ?? parent.tagName;
            found.push({ code, lines: new Set(boxes.map((box) => Math.round(box.top))).size, inside, place });
          }
        }
      }
      return found;
    },
    [...CODES, "CONTOH-02", "CONTOH-LEWAT-TGL-005"],
  );
}

async function expectWholeCodes(page: Page, at: string, expected: readonly string[]): Promise<void> {
  const found = await codesOnPage(page);
  expect(
    found.filter((item) => item.lines !== 1 || !item.inside),
    at,
  ).toEqual([]);
  expect([...new Set(found.map((item) => item.code))], at).toEqual(expect.arrayContaining([...expected]));
  expect(await page.evaluate(() => document.documentElement.scrollWidth), at).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  // A code that does not break can push the rest of its row out: nothing may
  // stick out of a card, except inside its own scroller.
  expect(await outsideCards(page), at).toEqual([]);
}

async function outsideCards(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("main section *, main li *")).flatMap((el) => {
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1 || el.closest("dialog, svg, .sr-only, [aria-hidden=true]")) return [];
      for (let up = el.parentElement; up && up.tagName !== "MAIN"; up = up.parentElement) {
        const style = getComputedStyle(up);
        if (style.overflowX !== "visible") return [];
        // A card: something with a visible edge around it.
        if (parseFloat(style.borderRightWidth) >= 1 && parseFloat(style.borderLeftWidth) >= 1) {
          const edge = up.getBoundingClientRect();
          return box.right > edge.right + 0.5 || box.left < edge.left - 0.5 ? [`${el.tagName} "${el.innerText?.slice(0, 40)}"`] : [];
        }
      }
      return [];
    }),
  );
}

test.beforeEach(async ({ context }) => {
  await clearFirestore();
  await seedPanel();
  await signInAsManager(context);
});

for (const width of WIDTHS) {
  test(`every room code stays on one line inside its card on every panel page at ${width} px (R16.6, T13-10)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });

    await page.goto("/pengelola");
    await expect(page.getByTestId("panel-most-asked-room")).toHaveCount(3);
    await page.getByTestId("attention-details").locator("summary").click();
    await expectWholeCodes(page, `/pengelola at ${width}`, ["CONTOH-01", "CONTOH-012", LONG, LONG_DRAFT, "CONTOH-LEWAT-TGL-005"]);

    await page.goto("/pengelola/kamar");
    await page.getByTestId("hidden-rooms-toggle").click();
    await expect(page.locator(`[data-testid="room-row"][data-code="${LONG_INACTIVE}"]`)).toBeVisible();
    await expectWholeCodes(page, `/pengelola/kamar at ${width}`, CODES);

    for (const [path, ready, expected] of [
      ["/pengelola/indikator", "vacant-rooms-list", ["CONTOH-01", LONG]],
      ["/pengelola/ringkasan", "owner-summary-vacant", ["CONTOH-01", LONG]],
      ["/pengelola/perawatan", "maintenance-list", ["CONTOH-01", LONG]],
      ["/pengelola/chatbot", "chat-answers-list", ["CONTOH-01", "CONTOH-012", LONG]],
      [`/pengelola/kamar/${LONG}`, "room-code", [LONG]],
    ] as const) {
      await page.goto(path);
      await expect(page.getByTestId(ready)).toBeVisible();
      await expectWholeCodes(page, `${path} at ${width}`, expected);
    }

    // The question before a room is taken out of use.
    await page.getByRole("button", { name: "Nonaktifkan", exact: false }).first().click();
    await expect(page.getByRole("dialog")).toContainText(LONG);
    await expectWholeCodes(page, `deactivate dialog at ${width}`, [LONG]);
  });
}

for (const width of [360, 1280] as const) {
  test(`the status notice and the messages of the add form keep the code on one line at ${width} px (R16.6)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/pengelola/kamar");
    const group = page.getByRole("radiogroup", { name: `Status kamar ${LONG}` });
    await expect(group.locator('[data-status="occupied"]')).toBeEnabled();
    await group.locator('[data-status="occupied"]').click();
    await expect(page.locator("[data-status-toast]")).toContainText(`Status ${LONG} disimpan.`);
    await expectWholeCodes(page, `notice at ${width}`, [LONG]);

    await page.goto("/pengelola/kamar/baru");
    await page.locator('input[name="code"]').fill(LONG.toLowerCase());
    await page.locator('input[name="roomType"]').fill("Standar");
    await page.locator('label[data-choice-chip="houseLocation"]').first().click();
    await page.locator('label[data-choice-chip="hasAc"]').first().click();
    await page.getByRole("button", { name: "Simpan kamar" }).click();
    await expect(page.locator('[data-field-error="code"]')).toContainText(`Kode kamar ${LONG} sudah dipakai.`);
    const found = (await codesOnPage(page)).filter((item) => item.code === LONG);
    expect(found.length).toBeGreaterThanOrEqual(2);
    expect(found.filter((item) => item.lines !== 1 || !item.inside)).toEqual([]);
  });
}

// The codes of the kost are short: with them the table of the "Kamar" card
// needs no scrolling at either desktop size.
test("with codes of up to 12 characters the Kamar card of the dashboard does not scroll at 1024, 1280, and 1440 px", async ({ page }) => {
  await clearFirestore();
  await seedRoom("CONTOH-01", { status: "available", monthlyPrice: 1234567 });
  await seedRoom("CONTOH-02", { status: "unconfirmed", monthlyPrice: 1234567 });
  await seedRoom("CONTOH-00012", { status: "occupied", monthlyPrice: 1234567 });
  for (const width of [1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/pengelola");
    const scroller = page.getByTestId("recent-rooms-scroll");
    await expect(scroller).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const sizes = await scroller.evaluate((el) => ({ content: el.scrollWidth, room: el.clientWidth }));
    expect(sizes.content, `at ${width} px`).toBeLessThanOrEqual(sizes.room);
  }
});

// R16.7, K20, T13-10: the text ended 1.1 px from the edge of its box.
test("the labels of the three status boxes end at least 8 px inside their box at 360 px, with the codes of the most asked rooms in one column (R16.7)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/pengelola");
  // Visible, not only there: the streamed page is in a hidden buffer first,
  // where every size is 0.
  await expect(page.getByTestId("panel-most-asked-room").first()).toBeVisible();
  await expect(page.getByTestId("panel-most-asked-room")).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  const gaps = await page.getByTestId("room-count").evaluateAll((boxes) =>
    boxes.map((box) => {
      const range = document.createRange();
      range.selectNodeContents(box.querySelector("dt")!);
      const right = Math.max(...Array.from(range.getClientRects(), (line) => line.right));
      return { label: box.querySelector("dt")!.textContent, gap: box.getBoundingClientRect().right - right };
    }),
  );
  expect(gaps.map((item) => item.label)).toContain("Belum terkonfirmasi");
  for (const { label, gap } of gaps) {
    expect(Number.isFinite(gap), label ?? "").toBe(true);
    expect(gap, label ?? "").toBeGreaterThanOrEqual(8);
  }

  // The bars start at the same place, and one is wide enough to compare.
  const bars = await page.getByTestId("panel-most-asked-room").evaluateAll((rows) =>
    rows.map((row) => {
      const bar = row.querySelector('[aria-hidden="true"]')!.getBoundingClientRect();
      return { left: Math.round(bar.left), width: bar.width };
    }),
  );
  expect(new Set(bars.map((bar) => bar.left)).size).toBe(1);
  expect(bars[0].width).toBeGreaterThanOrEqual(40);
});
