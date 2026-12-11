import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ELECTRICITY_FACT_TEXT } from "@/lib/catalog-hero-text";
import type { PublicFaqEntry } from "@/lib/schemas/faq";

// public-figma-v4 Task 11 (R10, R14.2; design.md 6.5 [asumsi Task 11] (b),
// 7.2): "Yang perlu diketahui" on a room page comes only from the public kost
// profile and verified, active FAQ entries (the loader returns those only).
// Made-up entries marked "(uji)"; no fact of the kost is written here.

const loadPublicFaqEntries = vi.fn<() => Promise<PublicFaqEntry[]>>();
const loadPublicKostFacts = vi.fn<() => Promise<{ gender: null; electricityIncluded: boolean }>>();
vi.mock("@/lib/server/faq-page", () => ({ loadPublicFaqEntries: () => loadPublicFaqEntries() }));
vi.mock("@/lib/server/public-kost-facts", () => ({ loadPublicKostFacts: () => loadPublicKostFacts() }));
vi.mock("@/lib/server/rooms", () => ({ listPublicRooms: vi.fn() }));

const { RoomKnowSection, ROOM_KNOW_MORE_LABEL, ROOM_KNOW_TITLE } = await import("@/components/catalog/room-know");

const entry = (id: string, topic: PublicFaqEntry["topic"]): PublicFaqEntry => ({
  id,
  topic,
  question: `Pertanyaan ${id} (uji)`,
  answer: `Jawaban ${id} (uji).`,
});

async function render(): Promise<string> {
  const element = await RoomKnowSection({});
  return element === null ? "" : renderToStaticMarkup(element);
}

const topicsOf = (html: string) => [...html.matchAll(/data-topic="([^"]+)"/g)].map(([, topic]) => topic);

beforeEach(() => {
  loadPublicFaqEntries.mockReset();
  loadPublicKostFacts.mockReset();
  loadPublicKostFacts.mockResolvedValue({ gender: null, electricityIncluded: false });
});

describe("Yang perlu diketahui (public-figma-v4 R10, R14.2)", () => {
  it("lists electricity, deposit, payment, and sharing in that order, from the entries, with the link to all costs and rules", async () => {
    loadPublicFaqEntries.mockResolvedValue([
      entry("s1", "sekamar_berdua"),
      entry("k1", "keamanan"),
      entry("p1", "pembayaran"),
      entry("j1", "jaminan"),
      entry("l1", "listrik"),
    ]);
    const html = await render();
    expect(html).toContain(ROOM_KNOW_TITLE);
    expect(topicsOf(html)).toEqual(["listrik", "jaminan", "pembayaran", "sekamar_berdua"]);
    expect(html).toContain("Pertanyaan p1 (uji)");
    expect(html).toContain("Jawaban s1 (uji).");
    expect(html).not.toContain("Pertanyaan k1 (uji)");
    expect(html).toMatch(/<a data-testid="room-faq-link" [^>]*href="\/biaya-dan-aturan">/);
    expect(html).toContain(ROOM_KNOW_MORE_LABEL.replace("&", "&amp;"));
  });

  it("shows payment (moving in mid-month) and sharing only with their entries (R10.4)", async () => {
    loadPublicFaqEntries.mockResolvedValue([entry("j1", "jaminan")]);
    const html = await render();
    expect(topicsOf(html)).toEqual(["jaminan"]);
    expect(html).not.toContain('data-topic="pembayaran"');
    expect(html).not.toContain('data-topic="sekamar_berdua"');
  });

  it("takes the electricity title from the profile, with the entry's answer when there is one (R10.5)", async () => {
    loadPublicKostFacts.mockResolvedValue({ gender: null, electricityIncluded: true });
    loadPublicFaqEntries.mockResolvedValue([entry("l1", "listrik")]);
    const html = await render();
    expect(html).toContain(ELECTRICITY_FACT_TEXT);
    expect(html).toContain("Jawaban l1 (uji).");
    expect(html).not.toContain("Pertanyaan l1 (uji)");
  });

  it("with no public entry shows the electricity fact only, without the link", async () => {
    loadPublicKostFacts.mockResolvedValue({ gender: null, electricityIncluded: true });
    loadPublicFaqEntries.mockResolvedValue([]);
    const html = await render();
    expect(topicsOf(html)).toEqual(["listrik"]);
    expect(html).not.toContain("room-faq-link");
  });

  it("with entries but no item for a room keeps only the link to all costs and rules (kost-faq R3.4)", async () => {
    loadPublicFaqEntries.mockResolvedValue([entry("k1", "keamanan"), entry("x1", "lainnya")]);
    const html = await render();
    expect(html).not.toContain(ROOM_KNOW_TITLE);
    expect(html).not.toContain("data-topic=");
    expect(html).toContain('data-testid="room-faq-link"');
  });

  it("renders nothing without entries and without electricity, and nothing when the FAQ cannot be read (R10.3, R10.7)", async () => {
    loadPublicFaqEntries.mockResolvedValue([]);
    expect(await render()).toBe("");
    loadPublicKostFacts.mockResolvedValue({ gender: null, electricityIncluded: true });
    loadPublicFaqEntries.mockRejectedValue(new Error("Firestore down (uji)"));
    expect(await render()).toBe("");
  });
});
