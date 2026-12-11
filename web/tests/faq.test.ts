import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PublicFaqView } from "@/components/catalog/public-faq-view";
import {
  FAQ_PUBLIC_EMPTY_MESSAGE,
  FAQ_PUBLIC_TITLE,
  FAQ_TOPIC_KEYS,
  faqCreateSchema,
  groupFaqByTopic,
  normalizeFaqKey,
  type PublicFaqEntry,
} from "@/lib/schemas/faq";
import { visitInputSchema } from "@/lib/schemas/visit";
import { buildVisitPageKey } from "@/lib/visit-attribution";
import { webRoot } from "./helpers/repo-files";

const TEST_SITE = {
  name: "Kost Umik Susi",
  address: "Jalan Contoh Uji No. 1, Surabaya",
  whatsappNumber: "620000000000",
  mapLocation: null,
  mapsUrl: null,
  mapsEmbedUrl: null,
};

describe("FAQ schemas and helpers (kost-faq R1)", () => {
  it("enforces the exact 15 closed topics and strict validation limits", () => {
    expect(FAQ_TOPIC_KEYS).toHaveLength(15);
    expect(
      faqCreateSchema.safeParse({
        topic: "jam_malam",
        question: "  Apakah ada jam malam?  ",
        answer: "  Tidak ada jam malam.  ",
        sourceNote: "  Wawancara  ",
      }).success,
    ).toBe(true);

    expect(
      faqCreateSchema.safeParse({
        topic: "topik_tidak_dikenal",
        question: "Ada?",
        answer: "Ya.",
      }).success,
    ).toBe(false);

    expect(
      faqCreateSchema.safeParse({
        topic: "hewan",
        question: "   ",
        answer: "Boleh.",
      }).success,
    ).toBe(false);

    expect(
      faqCreateSchema.safeParse({
        topic: "hewan",
        question: "Boleh?",
        answer: "a".repeat(601),
      }).success,
    ).toBe(false);

    // Extra field rejected by strictObject
    expect(
      faqCreateSchema.safeParse({
        topic: "hewan",
        question: "Boleh?",
        answer: "Ya.",
        status: "verified",
      }).success,
    ).toBe(false);
  });

  it("normalizes keys for deduplication and groups deterministically in topic order", () => {
    expect(normalizeFaqKey("hewan", "  Boleh   bawa hewan? ")).toBe("hewan::boleh bawa hewan?");
    const entries: PublicFaqEntry[] = [
      { id: "b", topic: "pembayaran", question: "Apakah ada DP?", answer: "Tidak ada DP." },
      { id: "a", topic: "jenis_kost", question: "Putra atau putri?", answer: "Putra." },
      { id: "c", topic: "pembayaran", question: "Bisa nego?", answer: "Tidak bisa." },
    ];
    const grouped = groupFaqByTopic(entries);
    expect(grouped.map((g) => g.topic)).toEqual(["jenis_kost", "pembayaran"]);
    expect(grouped[1].entries.map((e) => e.id)).toEqual(["b", "c"]);
  });
});

describe("PublicFaqView (kost-faq R3)", () => {
  it("renders grouped verified entries with topic navigation", () => {
    const entries: PublicFaqEntry[] = [
      { id: "1", topic: "jam_malam", question: "Apakah ada jam malam?", answer: "Tidak ada jam malam." },
      { id: "2", topic: "hewan", question: "Boleh membawa hewan peliharaan?", answer: "Boleh, kecuali anjing." },
    ];
    const html = renderToStaticMarkup(createElement(PublicFaqView, { entries, site: TEST_SITE }));
    expect(html).toContain(FAQ_PUBLIC_TITLE.replace(/&/g, "&amp;"));
    expect(html).toContain("Jam malam");
    expect(html).toContain("Hewan peliharaan");
    expect(html).toContain("Boleh, kecuali anjing.");
    expect(html).toContain('data-testid="faq-topic-nav"');
    expect(html).not.toContain(FAQ_PUBLIC_EMPTY_MESSAGE);
    // public-redesign R8.1, R8.3, PD8: the label takes a comma, not a middle
    // dot; one pictogram per topic plus one in the ask block.
    // public-figma-v4 Task 21: the kost name is marked translate="no".
    expect(html).toContain(`>Informasi umum, <span translate="no">${TEST_SITE.name}</span></p>`);
    expect(html).not.toContain("Informasi umum ·");
    // public-figma-v4 Task 15 (Figma 66:167; design.md 9.2 (b), (d)) replaced
    // "the navy sign board": a heading block without a ground, and light blue
    // pictograms.
    // The old board classes: checked for every public file in
    // design-tokens.test.ts (public-figma-v4 Task 21).
    expect(html).not.toContain("faq-sign-board");
    expect(html).toMatch(/<header data-testid="faq-heading" class="space-y-2">/);
    expect(html.match(/data-testid="faq-pictogram"/g)).toHaveLength(entries.length + 1);
    expect(html).toMatch(/data-testid="faq-pictogram" class="[^"]*bg-primary-soft text-primary-strong/);
  });

  // public-figma-v4 Task 15 (design.md 9.2 (c), (e), (f); owner, 11 December
  // 2026): the topic links are plain anchors with no active state and no
  // script, the designer's note is not rendered, and "Tanya pengelola" is the
  // blue Biru button, the only filled button of the view.
  it("keeps the topic links plain anchors without an active state, and the ask button blue (Task 15)", () => {
    const entries: PublicFaqEntry[] = [
      { id: "1", topic: "jam_malam", question: "Apakah ada jam malam?", answer: "Tidak ada jam malam." },
    ];
    const html = renderToStaticMarkup(createElement(PublicFaqView, { entries, site: TEST_SITE }));
    const links = html.match(/<a [^>]*data-testid="faq-topic-link"[^>]*>/g) ?? [];
    expect(links).toHaveLength(1);
    expect(links[0]).toContain('href="#topik-jam_malam"');
    expect(links[0]).not.toContain("aria-current");
    expect(links[0]).toMatch(/bg-primary-soft[^"]*text-primary-strong/);
    expect(html).not.toContain("Topik berikutnya memakai panel yang sama.");
    const source = readFileSync(path.join(webRoot, "components", "catalog", "public-faq-view.tsx"), "utf8");
    expect(source).not.toMatch(/"use client"|IntersectionObserver|addEventListener|useEffect/);
    const ask = html.match(/<a [^>]*data-testid="ask-manager-link"[^>]*>/)?.[0] ?? "";
    expect(ask).toContain("bg-primary text-surface");
    expect(ask).not.toMatch(/\bbg-accent\b/);
    expect(html.match(/\bbg-primary text-surface\b/g)).toHaveLength(1);
  });

  it("renders polite empty state when 0 entries are verified and active", () => {
    const html = renderToStaticMarkup(createElement(PublicFaqView, { entries: [], site: TEST_SITE }));
    expect(html).toContain('data-testid="public-faq-empty"');
    expect(html).toContain(FAQ_PUBLIC_EMPTY_MESSAGE);
  });
});

describe("VisitTracker / POST /api/visits for biaya_dan_aturan (kost-faq R3.5)", () => {
  it("accepts page=biaya_dan_aturan without room_code or filters and rejects invalid extras", () => {
    expect(visitInputSchema.safeParse({ page: "biaya_dan_aturan", source: "langsung" }).success).toBe(true);
    expect(
      visitInputSchema.safeParse({ page: "biaya_dan_aturan", source: "poster", room_code: "A-01" }).success,
    ).toBe(false);
    expect(
      visitInputSchema.safeParse({
        page: "biaya_dan_aturan",
        source: "langsung",
        filters: { ac: true, kmd: false, rumah: false, tersedia: false },
      }).success,
    ).toBe(false);
    expect(buildVisitPageKey("biaya_dan_aturan")).toBe("biaya_dan_aturan");
  });
});
