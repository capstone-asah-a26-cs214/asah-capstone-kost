import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ShareAvailableRooms } from "@/components/promotion/share-available-rooms";
import {
  COPY_TEXT_LABEL,
  EMPTY_SHARE_ROOMS_MESSAGE,
  MANUAL_SEND_NOTE,
  SHARE_PAGE_TITLE,
  SHARE_TEXT_LABEL,
  SIMULATED_SHARE_WARNING,
} from "@/lib/room-promotion";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-promotion Task 2 (R1, R4, R5): static render and source guard tests
// for /pengelola/bagikan.

const SAMPLE_TEXT =
  "Kamar tersedia di Kost Umik Susi (1 Desember 2026)\n\n- A-01 (Standar) — Rp850.000 per bulan\n  AC\n  https://kost-uji.example.test/kamar/A-01\n\nLihat semua kamar tersedia:\nhttps://kost-uji.example.test/?tersedia=1";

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
