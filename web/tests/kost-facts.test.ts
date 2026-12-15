import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HomeFaq } from "@/components/catalog/home-faq";
import { KostFacts } from "@/components/catalog/kost-facts";
import { ELECTRICITY_FACT_TEXT } from "@/lib/catalog-hero-text";
import { HOME_FACT_TOPICS, pickKostFacts, ROOM_FACT_TOPICS } from "@/lib/kost-facts";
import type { PublicFaqEntry } from "@/lib/schemas/faq";

// public-figma-v4 Task 8 (R10, R11; design.md 7.2): facts and home questions
// come only from the public kost profile and verified, active FAQ entries.
// Made-up entries marked "(uji)"; no fact of the kost is written here.

const loadPublicFaqEntries = vi.fn<() => Promise<PublicFaqEntry[]>>();
vi.mock("@/lib/server/faq-page", () => ({ loadPublicFaqEntries: () => loadPublicFaqEntries() }));
vi.mock("@/lib/server/rooms", () => ({ listPublicRooms: vi.fn() }));

const { readCatalogFaqEntries } = await import("@/lib/server/catalog-page");

const entry = (id: string, topic: PublicFaqEntry["topic"], question = `Pertanyaan ${id} (uji)`): PublicFaqEntry => ({
  id,
  topic,
  question,
  answer: `Jawaban ${id} (uji).`,
});

describe("pickKostFacts (R10.1–R10.5)", () => {
  it("gives one fact per topic, in the order of the topics, title from the question and body from the answer", () => {
    const entries = [entry("k1", "keamanan"), entry("j1", "jaminan"), entry("m1", "jam_malam")];
    expect(pickKostFacts(HOME_FACT_TOPICS, entries, false)).toEqual([
      { topic: "jaminan", title: "Pertanyaan j1 (uji)", body: "Jawaban j1 (uji)." },
      { topic: "jam_malam", title: "Pertanyaan m1 (uji)", body: "Jawaban m1 (uji)." },
      { topic: "keamanan", title: "Pertanyaan k1 (uji)", body: "Jawaban k1 (uji)." },
    ]);
  });

  it("skips a topic without an entry, and gives nothing without entries and without electricity (R10.3)", () => {
    expect(pickKostFacts(HOME_FACT_TOPICS, [entry("j1", "jaminan")], false).map((fact) => fact.topic)).toEqual(["jaminan"]);
    expect(pickKostFacts(HOME_FACT_TOPICS, [], false)).toEqual([]);
    // Topics outside the list are never used.
    expect(pickKostFacts(HOME_FACT_TOPICS, [entry("h1", "hewan"), entry("s1", "survei")], false)).toEqual([]);
  });

  it("uses the first entry of a topic, in the order it is given", () => {
    const facts = pickKostFacts(HOME_FACT_TOPICS, [entry("j1", "jaminan"), entry("j2", "jaminan")], false);
    expect(facts).toEqual([{ topic: "jaminan", title: "Pertanyaan j1 (uji)", body: "Jawaban j1 (uji)." }]);
  });

  it("titles electricity from the profile, with the answer of a listrik entry when there is one (R10.5)", () => {
    expect(pickKostFacts(HOME_FACT_TOPICS, [], true)).toEqual([{ topic: "listrik", title: ELECTRICITY_FACT_TEXT, body: "" }]);
    expect(pickKostFacts(HOME_FACT_TOPICS, [entry("l1", "listrik")], true)).toEqual([
      { topic: "listrik", title: ELECTRICITY_FACT_TEXT, body: "Jawaban l1 (uji)." },
    ]);
    // Electricity not included in the profile: the entry stands as it is.
    expect(pickKostFacts(HOME_FACT_TOPICS, [entry("l1", "listrik")], false)).toEqual([
      { topic: "listrik", title: "Pertanyaan l1 (uji)", body: "Jawaban l1 (uji)." },
    ]);
  });

  it("shows moving in mid-month and sharing a room only with a verified entry (R10.4)", () => {
    expect(pickKostFacts(ROOM_FACT_TOPICS, [], false)).toEqual([]);
    expect(pickKostFacts(ROOM_FACT_TOPICS, [entry("p1", "pembayaran"), entry("s1", "sekamar_berdua")], false).map((fact) => fact.topic)).toEqual([
      "pembayaran",
      "sekamar_berdua",
    ]);
    // Neither topic belongs to the home page.
    expect(HOME_FACT_TOPICS).not.toContain("pembayaran");
    expect(HOME_FACT_TOPICS).not.toContain("sekamar_berdua");
  });
});

describe("readCatalogFaqEntries (R10.7, R11.4)", () => {
  beforeEach(() => {
    loadPublicFaqEntries.mockReset();
  });

  it("returns the public entries as read", async () => {
    loadPublicFaqEntries.mockResolvedValue([entry("j1", "jaminan")]);
    await expect(readCatalogFaqEntries()).resolves.toEqual([entry("j1", "jaminan")]);
  });

  it("returns null when the read fails, so the parts that use it are not rendered", async () => {
    loadPublicFaqEntries.mockRejectedValue(new Error("Firestore out of reach"));
    await expect(readCatalogFaqEntries()).resolves.toBeNull();
  });
});

describe("KostFacts (R10.2, R10.3)", () => {
  const render = (facts: Parameters<typeof KostFacts>[0]["facts"]) => renderToStaticMarkup(createElement(KostFacts, { facts }));

  it("renders nothing without facts", () => {
    expect(render([])).toBe("");
  });

  it("renders one item per fact with a decorative icon, its title, and its body when there is one", () => {
    const html = render(pickKostFacts(HOME_FACT_TOPICS, [entry("j1", "jaminan")], true));
    expect(html).toContain(">Kenapa di sini</h2>");
    expect([...html.matchAll(/data-testid="kost-fact" data-topic="([a-z_]+)"/g)].map((m) => m[1])).toEqual(["jaminan", "listrik"]);
    expect(html).toContain("Pertanyaan j1 (uji)");
    expect(html).toContain("Jawaban j1 (uji).");
    expect(html).toContain(ELECTRICITY_FACT_TEXT);
    expect(html.match(/<span aria-hidden="true"/g)).toHaveLength(2);
  });
});

describe("HomeFaq (R11.1–R11.4)", () => {
  const render = (entries: PublicFaqEntry[] | null) => renderToStaticMarkup(createElement(HomeFaq, { entries }));
  const six = ["a", "b", "c", "d", "e", "f"].map((id) => entry(id, "lainnya"));

  it("renders nothing without entries or when the FAQ could not be read", () => {
    expect(render([])).toBe("");
    expect(render(null)).toBe("");
  });

  it("shows native details rows, three on a phone and five from 1024 px, in the given order", () => {
    const html = render(six);
    expect(html.match(/<details/g)).toHaveLength(5);
    expect(html).not.toContain("Pertanyaan f (uji)");
    const rows = [...html.matchAll(/<li data-testid="home-faq-entry"( class="([^"]*)")?>/g)].map((m) => m[2] ?? "");
    expect(rows).toEqual(["", "", "", "hidden lg:block", "hidden lg:block"]);
    // The whole summary row is the target, at least 44 px high (R11.2).
    expect(html.match(/<summary class="[^"]*\bmin-h-11\b/g)).toHaveLength(5);
    // Exclusive HTML accordion: one question open at a time without JS/state.
    expect(html.match(/<details name="home-faq"/g)).toHaveLength(5);
    expect(html).not.toMatch(/<details[^>]* open/);
    expect(html.indexOf("Pertanyaan a (uji)")).toBeLessThan(html.indexOf("Pertanyaan b (uji)"));
  });

  it("links to /biaya-dan-aturan with the catalogue FAQ link (kost-faq R3.4)", () => {
    expect(render(six)).toMatch(/<a data-testid="catalog-faq-link"[^>]*href="\/biaya-dan-aturan"><span>Lihat semua<\/span>/);
  });
});
