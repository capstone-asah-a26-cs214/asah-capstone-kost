import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PosterView } from "@/components/promotion/poster-view";
import { ShareAvailableRooms } from "@/components/promotion/share-available-rooms";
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
