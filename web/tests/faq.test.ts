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
    // dot, on the navy board; one pictogram per topic plus one in the ask block.
    expect(html).toContain(`>Informasi umum, ${TEST_SITE.name}</p>`);
    expect(html).not.toContain("Informasi umum ·");
    expect(html).toMatch(/data-testid="faq-sign-board"[^>]*class="on-sign [^"]*bg-sign/);
    expect(html.match(/data-testid="faq-pictogram"/g)).toHaveLength(entries.length + 1);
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
