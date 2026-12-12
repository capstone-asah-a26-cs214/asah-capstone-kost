import { expect, test, type Page } from "@playwright/test";
import { Timestamp } from "firebase-admin/firestore";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { clearFirestore, db, seedPhoto, seedRoom } from "./helpers";
import { MIN_TOUCH_TARGET_PX, signInAsManager } from "./panel-helpers";

// panel-figma-v4 Task 13 (R3.4, R4.6, R16.2, R16.3, R16.5; design.md 5):
// every screen of the manager panel, with and without a Figma frame, at 5
// sizes. On each screen: at most one filled button, blue or yellow, in any
// one window (the marker of the current page in the navigation is not a
// button, Q1); every control at least 44 px high and wide, except a link
// inside a sentence; text inside its own button; no sideways scroll; one H1;
// and nothing that moves when the visitor asks for less motion. Same pattern
// as one-filled-button.spec.ts. Made-up rooms E2E-PF-..., synthetic prices.

const rgb = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
};
const BLUE = rgb("#2563EB");
const YELLOW = rgb(PUBLIC_THEME_OVERRIDES.accent);
const WHITE = "rgb(255, 255, 255)";
const TRANSPARENT = "rgba(0, 0, 0, 0)";

const SIZES = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
] as const;

type Screen = {
  name: string;
  path: string;
  signedOut?: boolean;
  empty?: boolean;
  // Brings the page into the state to check, after every load.
  prepare?: (page: Page) => Promise<void>;
  ready: (page: Page) => ReturnType<Page["locator"]>;
};

const heading = (name: string | RegExp) => (page: Page) => page.getByRole("heading", { level: 1, name });

const SCREENS: readonly Screen[] = [
  { name: "Masuk", path: "/pengelola/masuk", signedOut: true, ready: (page) => page.getByRole("button", { name: "Masuk", exact: true }) },
  {
    name: "Masuk, atur ulang kata sandi",
    path: "/pengelola/masuk",
    signedOut: true,
    prepare: (page) => page.getByRole("button", { name: "Lupa kata sandi?" }).click(),
    ready: (page) => page.getByRole("button", { name: "Kirim tautan atur ulang" }),
  },
  { name: "Beranda", path: "/pengelola", ready: (page) => page.getByTestId("promote-card") },
  { name: "Beranda tanpa kamar", path: "/pengelola", empty: true, ready: (page) => page.getByTestId("no-active-rooms") },
  { name: "Daftar kamar", path: "/pengelola/kamar", ready: (page) => page.getByTestId("room-list-hint") },
  {
    name: "Daftar kamar dengan kamar nonaktif dan notifikasi status",
    path: "/pengelola/kamar",
    prepare: async (page) => {
      await page.getByTestId("hidden-rooms-toggle").click();
      const group = page.getByRole("radiogroup", { name: "Status kamar E2E-PF-01" });
      const next = (await group.locator('[data-status="available"]').getAttribute("aria-checked")) === "true" ? "unconfirmed" : "available";
      await expect(group.locator(`[data-status="${next}"]`)).toBeEnabled();
      await group.locator(`[data-status="${next}"]`).click();
    },
    ready: (page) => page.getByRole("button", { name: "Urungkan" }),
  },
  { name: "Daftar kamar kosong", path: "/pengelola/kamar", empty: true, ready: heading("Kamar") },
  { name: "Tambah kamar", path: "/pengelola/kamar/baru", ready: (page) => page.getByRole("button", { name: "Simpan kamar" }) },
  { name: "Ubah kamar tersedia, dengan foto", path: "/pengelola/kamar/E2E-PF-01", ready: heading("Kamar E2E-PF-01") },
  { name: "Ubah kamar terisi", path: "/pengelola/kamar/E2E-PF-02", ready: (page) => page.getByRole("button", { name: "Simpan tanggal" }) },
  { name: "Ubah kamar tidak aktif", path: "/pengelola/kamar/E2E-PF-04", ready: (page) => page.getByRole("button", { name: "Aktifkan kembali" }) },
  { name: "Kamar tidak ditemukan", path: "/pengelola/kamar/E2E-PF-TIDAK-ADA", ready: (page) => page.getByRole("link", { name: "Ke daftar kamar" }) },
  { name: "Lainnya", path: "/pengelola/lainnya", ready: (page) => page.getByTestId("lainnya-rows") },
  { name: "Indikator", path: "/pengelola/indikator?ac=ya", ready: (page) => page.getByTestId("download-daily-csv") },
  { name: "Ringkasan", path: "/pengelola/ringkasan", ready: (page) => page.getByTestId("owner-summary-nav") },
  { name: "Chatbot", path: "/pengelola/chatbot", ready: (page) => page.getByTestId("chat-answers-list") },
  { name: "FAQ", path: "/pengelola/faq", ready: (page) => page.getByTestId("faq-active-list") },
  {
    name: "FAQ, mengubah sebuah entri",
    path: "/pengelola/faq",
    prepare: (page) => page.getByRole("button", { name: "Ubah", exact: true }).first().click(),
    ready: (page) => page.getByRole("button", { name: "Simpan perubahan FAQ" }),
  },
  { name: "Perawatan", path: "/pengelola/perawatan", ready: (page) => page.getByTestId("maintenance-list") },
  { name: "Bagikan", path: "/pengelola/bagikan", ready: (page) => page.getByRole("button", { name: "Salin teks" }) },
  { name: "Bagikan tanpa kamar", path: "/pengelola/bagikan", empty: true, ready: (page) => page.getByTestId("share-empty") },
  { name: "Poster", path: "/pengelola/poster", ready: (page) => page.getByTestId("poster-sheet") },
  { name: "Profil kost", path: "/pengelola/profil-kost", ready: (page) => page.getByRole("button", { name: "Simpan profil kost" }) },
];

async function seedPanel(): Promise<void> {
  const now = Timestamp.now();
  const photos = [await seedPhoto("E2E-PF-01", "pf-foto-1"), await seedPhoto("E2E-PF-01", "pf-foto-2")];
  await seedRoom("E2E-PF-01", { status: "available", monthlyPrice: 234567, photos });
  await seedRoom("E2E-PF-02", { status: "occupied", monthlyPrice: 345678, hasAc: false, houseLocation: "back" });
  await seedRoom("E2E-PF-03", { status: "unconfirmed", verificationStatus: "draft", monthlyPrice: null });
  await seedRoom("E2E-PF-04", { status: "available", monthlyPrice: 456789, isActive: false });
  for (const question of ["Pertanyaan satu (uji)?", "Pertanyaan dua (uji)?"]) {
    await db().collection("faqEntries").add({
      topic: "lainnya",
      question,
      answer: `Jawaban ${question}`,
      status: "verified",
      active: true,
      sourceNote: "Uji E2E",
      updatedAt: new Date(),
    });
  }
  await db().collection("maintenanceLogs").add({
    location: "shared",
    category: "water",
    note: "Catatan uji.",
    status: "reported",
    reportedDay: "2026-12-01",
    doneDay: null,
    createdAt: now,
    updatedAt: now,
  });
  await db().collection("chatAnswers").add({
    text: "Jawaban uji.",
    replyType: "answer",
    answerPath: "retrieval",
    sourceIds: ["E2E-PF-01"],
    day: "2026-12-01",
    createdAt: now,
    expiresAt: Timestamp.fromMillis(now.toMillis() + 90 * 86_400_000),
  });
}

// Labels of the visible buttons, links, and button-like labels with a blue or
// yellow fill inside the window. The marker of the current page in the panel
// navigation is left out (R3.4, Q1).
async function filledInView(page: Page): Promise<string[]> {
  return page.evaluate((fills) => {
    const found: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>("a, button, summary, label, [role=button]"))) {
      if (el.closest('nav[aria-label="Navigasi panel"]') && el.closest('[aria-current="page"]')) continue;
      const style = getComputedStyle(el);
      if (!fills.includes(style.backgroundColor) || style.visibility === "hidden" || style.display === "none") continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      if (box.bottom <= 0 || box.top >= window.innerHeight || box.right <= 0 || box.left >= window.innerWidth) continue;
      found.push((el.innerText || el.getAttribute("aria-label") || el.tagName).trim());
    }
    return found;
  }, [BLUE, YELLOW]);
}

// Scrolls one window height at a time and returns the worst window.
async function worstScreen(page: Page): Promise<{ at: number; labels: string[] }> {
  const scrollHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  const viewportHeight = page.viewportSize()?.height ?? 800;
  let worst = { at: 0, labels: [] as string[] };
  for (let y = 0; ; y += viewportHeight) {
    const top = Math.min(y, Math.max(0, scrollHeight - viewportHeight));
    await page.evaluate((to) => window.scrollTo(0, to), top);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    const labels = await filledInView(page);
    if (labels.length > worst.labels.length) worst = { at: top, labels };
    if (top + viewportHeight >= scrollHeight) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return worst;
}

// Every visible control that is less than 44 px high or wide, and every
// button whose text runs out of its box. A checkbox, radio, or file input
// counts through the label the finger presses. A link inside a sentence is
// exempt (R4.6): it is set inline next to text of the same paragraph.
async function controlProblems(page: Page): Promise<string[]> {
  return page.evaluate((min) => {
    const found: string[] = [];
    const name = (el: HTMLElement) =>
      `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.innerText || el.getAttribute("name") || el.id).trim().slice(0, 40)}"`;
    for (const element of Array.from(document.querySelectorAll<HTMLElement>("a, button, summary, select, textarea, input"))) {
      if (element instanceof HTMLInputElement && element.type === "hidden") continue;
      const style = getComputedStyle(element);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const own = element.getBoundingClientRect();
      if (own.width === 0 && own.height === 0) continue;
      let target: HTMLElement = element;
      if (element instanceof HTMLInputElement && ["checkbox", "radio", "file"].includes(element.type)) {
        const label = element.closest("label");
        if (!label) {
          found.push(`${name(element)} without a label around it`);
          continue;
        }
        target = label;
      } else if (element.tagName === "A") {
        const sentence = Array.from(element.parentElement?.childNodes ?? []).some(
          (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 3,
        );
        if (sentence && style.display.startsWith("inline")) continue;
      }
      const box = target.getBoundingClientRect();
      // Half a pixel of tolerance for the rounding of a grid column.
      if (box.height < min - 0.5 || box.width < min - 0.5) {
        found.push(`${name(target)} is ${Math.round(box.width)} x ${Math.round(box.height)} px`);
      }
      if (["A", "BUTTON", "SUMMARY", "LABEL"].includes(target.tagName) && target.scrollWidth > target.clientWidth + 1 && target.clientWidth > 0) {
        found.push(`${name(target)} has text ${target.scrollWidth - target.clientWidth} px wider than its box`);
      }
    }
    return Array.from(new Set(found));
  }, MIN_TOUCH_TARGET_PX);
}

async function checkScreen(page: Page, size: (typeof SIZES)[number]): Promise<string[]> {
  const at = `${size.width}x${size.height}`;
  const problems: string[] = [];
  const worst = await worstScreen(page);
  if (worst.labels.length > 1) problems.push(`${at}: filled buttons at y=${worst.at}: ${worst.labels.join(" | ")}`);
  for (const problem of await controlProblems(page)) problems.push(`${at}: ${problem}`);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  if (width > size.width) problems.push(`${at}: page is ${width} px wide`);
  const headings = await page.locator("h1:visible").allInnerTexts();
  if (headings.length !== 1) problems.push(`${at}: ${headings.length} H1: ${headings.join(" | ")}`);
  for (const moving of await movingElements(page)) problems.push(`${at}: moves with reduced motion: ${moving}`);
  return problems;
}

// Elements that run an animation, or would move, turn, or resize on a change,
// although less motion is asked for. Read from the computed style, so it does
// not depend on the moment of the check. A fade from one colour to another
// (transition-colors of every button) moves nothing and is left out.
async function movingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const colour = /color|^fill$|^stroke$|^--tw-/;
    const found: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement | SVGElement>("body *"))) {
      const style = getComputedStyle(el);
      if (style.animationName !== "none") found.push(`animation ${style.animationName}`);
      if (style.transitionDuration.split(", ").every((duration) => parseFloat(duration) === 0)) continue;
      const moves = style.transitionProperty.split(", ").filter((property) => property !== "none" && !colour.test(property));
      if (moves.length === 0) continue;
      const owner = el.closest<HTMLElement>("summary, button, a");
      found.push(`transition of ${moves.join(", ")} in "${(owner?.innerText ?? el.tagName).trim().split("\n")[0]}"`);
    }
    return Array.from(new Set(found));
  });
}

// Findings of Task 13 that wait for the owner (12 December 2026: "Temuan yang
// butuh keputusan dilaporkan, tidak diperbaiki sendiri"), described in
// docs/testing/panel-figma-v4.md, "Temuan Task 13". Each one must still be
// there: once it is decided and fixed, its test fails until the entry is
// removed here.
const KNOWN_FINDINGS: Record<string, readonly { id: string; matches: RegExp }[]> = {
  "Beranda tanpa kamar": [
    { id: "T13-1 two filled buttons on an empty dashboard", matches: /^768x1024: filled buttons at y=\d+: Tambah kamar \| Bagikan$/ },
  ],
  "Daftar kamar": [
    { id: "T13-2 room list columns at 1024 px", matches: /^1024x768: a "[^"]*" has text \d+ px wider than its box$/ },
    { id: "T13-3 chevron turns with reduced motion", matches: /moves with reduced motion: transition of transform.* in "Tampilkan kamar nonaktif/ },
  ],
  "Daftar kamar dengan kamar nonaktif dan notifikasi status": [
    { id: "T13-2 room list columns at 1024 px", matches: /^1024x768: a "[^"]*" has text \d+ px wider than its box$/ },
    { id: "T13-3 chevron turns with reduced motion", matches: /moves with reduced motion: transition of transform.* in "Tampilkan kamar nonaktif/ },
  ],
  Beranda: [{ id: "T13-3 chevron turns with reduced motion", matches: /moves with reduced motion: transition of transform.* in "Lihat rincian/ }],
};

test.describe("every panel screen at 5 sizes (panel-figma-v4 Task 13)", () => {
  for (const screen of SCREENS) {
    test(`${screen.name}: one filled button, 44 px controls, no sideways scroll, one H1, nothing moving with reduced motion`, async ({ page, context }) => {
      await clearFirestore();
      if (!screen.empty) await seedPanel();
      if (!screen.signedOut) await signInAsManager(context);
      await page.emulateMedia({ reducedMotion: "reduce" });
      const problems: string[] = [];
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await page.goto(screen.path);
        if (screen.prepare) await screen.prepare(page);
        await expect(screen.ready(page), `${screen.name} at ${size.width} px`).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        problems.push(...(await checkScreen(page, size)));
      }
      const known = KNOWN_FINDINGS[screen.name] ?? [];
      expect(problems.filter((problem) => !known.some((finding) => finding.matches.test(problem)))).toEqual([]);
      const gone = known.filter((finding) => !problems.some((problem) => finding.matches.test(problem)));
      expect(gone.map((finding) => finding.id), "findings that are no longer there").toEqual([]);
    });
  }

  // Owner, 11 December 2026: from 1024 px "Bagikan" on the blue card is a
  // white outline, so "Tambah kamar" is the dashboard's one filled button.
  test("Promosikan: 'Bagikan' is a white outline at 1024, 1280, and 1920 px and yellow below, and 'Tambah kamar' is the only filled button of the wide dashboard", async ({
    page,
    context,
  }) => {
    await clearFirestore();
    await seedPanel();
    await signInAsManager(context);
    for (const size of SIZES) {
      const at = `${size.width}x${size.height}`;
      await page.setViewportSize(size);
      await page.goto("/pengelola");
      const share = page.getByTestId("promote-share");
      await expect(share, at).toBeVisible();
      const look = await share.evaluate((el) => {
        const style = getComputedStyle(el);
        return { ground: style.backgroundColor, text: style.color, edge: style.borderTopColor, edgeWidth: parseFloat(style.borderTopWidth) };
      });
      const addRoom = page.getByTestId("dashboard-add-room");
      const all = await page.evaluate(
        (fills) =>
          Array.from(document.querySelectorAll<HTMLElement>("main a, main button"))
            .filter((el) => el.getBoundingClientRect().width > 0 && fills.includes(getComputedStyle(el).backgroundColor))
            .map((el) => el.innerText.trim()),
        [BLUE, YELLOW],
      );
      if (size.width >= 1024) {
        expect(look, at).toMatchObject({ ground: TRANSPARENT, text: WHITE, edge: WHITE });
        expect(look.edgeWidth, at).toBeGreaterThanOrEqual(1);
        await expect(addRoom, at).toBeVisible();
        expect(all, at).toEqual(["Tambah kamar"]);
      } else {
        expect(look.ground, at).toBe(YELLOW);
        await expect(addRoom, at).toBeHidden();
        expect(all, at).toEqual(["Bagikan"]);
      }
      // The card itself in the window, with everything around it.
      await page.getByTestId("promote-card").scrollIntoViewIfNeeded();
      expect((await filledInView(page)).length, at).toBeLessThanOrEqual(1);
    }
  });
});
