import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PosterView } from "@/components/promotion/poster-view";
import { PromotionPriorityLoading, PromotionPriorityView } from "@/components/promotion/promotion-priority-view";
import { ShareAvailableRooms } from "@/components/promotion/share-available-rooms";
import type { PromotionPriority, PromotionPriorityGroups } from "@/lib/room-promotion-priority";
import {
  COPY_TEXT_LABEL,
  EMPTY_SHARE_ROOMS_MESSAGE,
  MANUAL_SEND_NOTE,
  POSTER_HEADLINE,
  POSTER_NO_REAL_ROOMS_NOTE,
  POSTER_PAGE_TITLE,
  POSTER_QR_MISSING_NOTE,
  PRINT_BUTTON_LABEL,
  SHARE_PAGE_TITLE,
  SHARE_TEXT_LABEL,
  SIMULATED_SHARE_WARNING,
} from "@/lib/room-promotion";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-promotion Task 2 (R1, R4, R5): static render and source guard tests
// for /pengelola/bagikan.

const SAMPLE_TEXT =
  "Kamar tersedia di Kost Umik Susi (1 Desember 2026)\n\n- A-01 (Standar) — Rp850.000 per bulan\n  AC\n  https://kost-uji.example.test/kamar/A-01?dari=bagikan\n\nLihat semua kamar tersedia:\nhttps://kost-uji.example.test/?tersedia=1&dari=bagikan";

describe("ShareAvailableRooms (R1.5 to R1.10; PR7)", () => {
  it("renders the read-only text box and Copy button, hides Web Share button on SSR, and shows manual-send note", () => {
    const html = renderToStaticMarkup(
      createElement(ShareAvailableRooms, {
        shareText: SAMPLE_TEXT,
        availableCount: 1,
        hasSimulated: false,
        shareTitle: "Kamar tersedia di Kost Umik Susi",
      }),
    );

    expect(html).toContain(SHARE_PAGE_TITLE);
    expect(html).toContain('data-testid="share-text"');
    expect(html).toContain("readOnly");
    expect(html).toContain(COPY_TEXT_LABEL);
    // Web Share button is hidden during SSR until client feature detection (PR7).
    expect(html).not.toContain(`>${SHARE_TEXT_LABEL}<`);
    expect(html).toContain(MANUAL_SEND_NOTE);
    expect(html).not.toContain(EMPTY_SHARE_ROOMS_MESSAGE);
    expect(html).not.toContain(SIMULATED_SHARE_WARNING);
  });

  it("shows the simulated-data warning only when simulated rooms are included (R1.9; PR3)", () => {
    const html = renderToStaticMarkup(
      createElement(ShareAvailableRooms, {
        shareText: SAMPLE_TEXT,
        availableCount: 1,
        hasSimulated: true,
        shareTitle: "Kamar tersedia di Kost Umik Susi",
      }),
    );
    expect(html).toContain(SIMULATED_SHARE_WARNING);
  });

  it("renders empty message without textarea or copy/share buttons when no available room exists (R1.8)", () => {
    const html = renderToStaticMarkup(
      createElement(ShareAvailableRooms, {
        shareText: null,
        availableCount: 0,
        hasSimulated: false,
        shareTitle: "Kamar tersedia di Kost Umik Susi",
      }),
    );
    expect(html).toContain(EMPTY_SHARE_ROOMS_MESSAGE);
    expect(html).toContain('href="/pengelola/kamar"');
    expect(html).not.toContain("<textarea");
    expect(html).not.toContain(COPY_TEXT_LABEL);
    expect(html).not.toContain(`>${SHARE_TEXT_LABEL}<`);
  });
});

describe("promotion priority in the share screen (room-promotion-priority R1–R3)", () => {
  const copyField = (html: string) => html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)?.[1].replace(/&amp;/g, "&");
  const groups: PromotionPriorityGroups = {
    inspect: [{ code: "B-02", openCount: 2, missing: ["no_photo", "no_size"], vacantDays: null }],
    complete: [{ code: "B-03", openCount: 0, missing: ["no_facilities"], vacantDays: null }],
    ready: [
      { code: "A-01", openCount: 0, missing: [], vacantDays: 0 },
      { code: "A-02", openCount: 0, missing: [], vacantDays: null },
    ],
  };
  const render = (priority: PromotionPriority | null | "loading", shareText: string | null = SAMPLE_TEXT) =>
    renderToStaticMarkup(createElement(ShareAvailableRooms, {
      shareText, availableCount: 5, hasSimulated: true, shareTitle: "Kamar tersedia",
      priority: priority === "loading"
        ? createElement(PromotionPriorityLoading)
        : createElement(PromotionPriorityView, { priority }),
    }));

  it("puts ordered groups with reasons and room links before the unmodified copy field", () => {
    const html = render({ groups, historyFailed: false });
    expect(html).toContain(SIMULATED_SHARE_WARNING);
    expect(html).toMatch(/Prioritas promosi.*Periksa kondisi.*1 kamar.*Lengkapi informasi.*1 kamar.*Siap dibagikan.*2 kamar.*<textarea/);
    expect(html).toContain("2 laporan perawatan belum selesai");
    expect(html).toContain("Belum ada foto, Ukuran belum diisi");
    expect(html).toContain("Fasilitas belum diisi");
    expect(html).toContain('href="/pengelola/perawatan?status=belum-selesai&amp;lokasi=B-02"');
    expect(html).toContain('href="/pengelola/kamar/B-02"');
    expect(html).toContain('href="/pengelola/kamar/B-03"');
    expect(html).not.toContain('href="/pengelola/kamar/A-01"');
    expect(html).toContain("Tercatat kosong 0 hari");
    expect(html).toContain("Lama kosong belum diketahui");
    expect(html).toContain("Teks di bawah tetap memuat semua kamar tersedia");
    expect(copyField(html)).toBe(SAMPLE_TEXT);
  });

  it("keeps the manual message while loading and for simulated-only rooms, omitting the slot on an empty page", () => {
    expect(render("loading")).toMatch(/role="status"[^>]*>Memeriksa prioritas promosi.*<textarea/);
    expect(render(null)).toMatch(/Simulasi.*Belum ada kamar asli.*<textarea/);
    expect(render(null)).not.toContain("Siap dibagikan");
    expect(render(null, null)).not.toContain("Prioritas promosi");
  });

  it.each([false, true])("doesn't claim readiness without maintenance (history failure %s)", (historyFailed) => {
    const html = render({ groups: null, historyFailed });
    expect(html).toContain("Kondisi perawatan belum dapat diperiksa");
    expect(html.includes("Riwayat status belum dapat dimuat")).toBe(historyFailed);
    expect(html).not.toContain("Siap dibagikan");
    expect(html).toContain('href="/pengelola/bagikan"');
    expect(html).toContain("Muat ulang");
    expect(copyField(html)).toBe(SAMPLE_TEXT);
  });

  it("keeps empty counts and unknown days on a history failure", () => {
    const html = render({ groups: { inspect: [], complete: [], ready: [groups.ready[1]] }, historyFailed: true });
    expect(html).toContain("Riwayat status belum dapat dimuat");
    expect(html).toContain("Muat ulang");
    expect(html.match(/0 kamar/g)).toHaveLength(2);
    expect(html).toContain("A-02");
    expect(html).not.toContain("paling lama");
    expect(html).not.toContain("Tercatat kosong");
  });
});

describe("/pengelola/bagikan page source guards (R1.2, R4.1, R4.7)", () => {
  const source = stripComments(
    readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "bagikan", "page.tsx"), "utf8"),
  );

  it("reads listPublicRooms once, checks session via AdminGate, uses no cache, and never calls kost-ml", () => {
    expect(source.match(/listPublicRooms\(\)/g)).toHaveLength(1);
    expect(source).toContain("AdminGate");
    expect(source).toContain("getConfig().publicBaseUrl");
    expect(source).not.toMatch(/use cache|unstable_cache|cacheLife|cacheTag|revalidate\s*=/);
    expect(source).not.toMatch(/ml-client|ML_BASE_URL|askChatbot|listAdminRooms/);
  });
});

describe("PosterView (R2.1 to R2.6; PR4, PR5)", () => {
  const AVAILABLE_URL = "https://kost-uji.example.test/?tersedia=1&dari=poster";
  const FAKE_QR = "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=";

  it("renders kost name, headline, factual highlights, 9cm print QR, URL, address, print button, and no stale counts or prices", () => {
    const html = renderToStaticMarkup(
      createElement(PosterView, {
        kostName: "Kost Umik Susi",
        address: "Jalan Uji Coba No. 1, Surabaya",
        availableUrl: AVAILABLE_URL,
        qrDataUri: FAKE_QR,
        highlights: ["Tersedia kamar ber-AC", "Tersedia kamar mandi dalam"],
      }),
    );

    expect(html).toContain(POSTER_PAGE_TITLE);
    expect(html).toContain(PRINT_BUTTON_LABEL);
    expect(html).not.toContain("/pengelola/poster/label");
    expect(html).toContain("Kost Umik Susi");
    expect(html).toContain(POSTER_HEADLINE);
    expect(html).toContain("Tersedia kamar ber-AC");
    expect(html).toContain("Tersedia kamar mandi dalam");
    expect(html).toContain("print:h-[9cm]");
    expect(html).toContain("print:w-[9cm]");
    expect(html).toContain(AVAILABLE_URL.replace(/&/g, "&amp;"));
    expect(html).toContain("Jalan Uji Coba No. 1, Surabaya");
    expect(html).not.toContain(POSTER_NO_REAL_ROOMS_NOTE);

    // Extract poster sheet only and confirm no Rp price or room count.
    const sheetStart = html.indexOf('data-testid="poster-sheet"');
    const sheet = html.slice(sheetStart);
    expect(sheet).not.toMatch(/\bRp\d/i);
    expect(sheet).not.toMatch(/\b\d+\s+kamar\b/i);
  });

  it("shows screen-only notice when there are no real verified highlights and falls back when QR fails (R2.5, R2.6)", () => {
    const html = renderToStaticMarkup(
      createElement(PosterView, {
        kostName: "Kost Umik Susi",
        address: "",
        availableUrl: AVAILABLE_URL,
        qrDataUri: null,
        highlights: [],
      }),
    );

    expect(html).toContain(POSTER_NO_REAL_ROOMS_NOTE);
    expect(html).not.toContain('data-testid="poster-highlights"');
    expect(html).not.toContain('data-testid="poster-qr"');
    expect(html).toContain(POSTER_QR_MISSING_NOTE);
    expect(html).toContain(AVAILABLE_URL.replace(/&/g, "&amp;"));
    expect(html).not.toContain('data-testid="poster-address"');
  });
});

describe("poster page source guards (R2, R3, R4)", () => {
  const posterSource = stripComments(
    readFileSync(path.join(webRoot, "app", "pengelola", "(panel)", "poster", "page.tsx"), "utf8"),
  );
  // panel-figma-v4 R5.9: the panel navigation replaced PanelHeader; both of
  // its parts (side menu, bottom tabs) are hidden in print.
  const headerSource = stripComments(
    readFileSync(path.join(webRoot, "components", "panel", "panel-nav.tsx"), "utf8"),
  );

  it("reads listPublicRooms once, uses server qrCodeDataUri, hides the panel navigation in print, and never calls kost-ml", () => {
    expect(posterSource.match(/listPublicRooms\(\)/g)).toHaveLength(1);
    expect(posterSource).toContain("AdminGate");
    expect(posterSource).toContain("qrCodeDataUri");
    expect(posterSource).not.toMatch(/use cache|unstable_cache|cacheLife|cacheTag|revalidate\s*=/);
    expect(posterSource).not.toMatch(/ml-client|ML_BASE_URL|askChatbot|listAdminRooms/);
    expect(headerSource.match(/<nav\b[^>]*print:hidden/g)).toHaveLength(2);
  });
});
