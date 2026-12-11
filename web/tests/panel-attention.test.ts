import { describe, expect, it } from "vitest";
import {
  ATTENTION_FAILED_NOTE,
  ATTENTION_NOTES,
  buildAttentionItems,
  countDraftFaq,
  DRAFT_COMPLETE_TEXT,
  draftFaqText,
  expiredDateText,
  FAQ_FAILED_TEXT,
  MAINTENANCE_FAILED_TEXT,
  OFFICIAL_DATE_MISSING_TEXT,
  openMaintenanceText,
  PROFILE_FAILED_TEXT,
  roomsToFinishText,
  shareRoomsText,
  simulatedRoomsText,
  type AttentionInput,
} from "@/lib/panel-attention";
import { formatAvailableFrom } from "@/lib/available-from";
import { completenessReasonText } from "@/lib/room-completeness";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";
import { sumWhatsappClicks } from "@/lib/whatsapp-click-total";

// panel-figma-v4 Task 6 (R8.2 to R8.9, R7.3; K7, Q3; [turunan PF17, PF19]):
// the items of "Perlu perhatian", the draft FAQ count, and the WhatsApp click
// total. Made-up rooms CONTOH-0x only.

const NOTHING: AttentionInput = {
  summary: {
    expiredAvailability: [],
    hiddenRooms: [],
    incompleteRooms: [],
    catalog: { byStatus: { available: 0, unconfirmed: 1, occupied: 2 }, drafts: 0 },
    simulated: 0,
  },
  maintenance: settledOk({ count: 0 }),
  faqDrafts: settledOk(0),
  profile: settledOk({ officialDataFrom: "2026-11-01" }),
};

// Every kind of item at once.
const EVERYTHING: AttentionInput = {
  summary: {
    expiredAvailability: [
      { code: "CONTOH-02", availableFrom: "2026-11-01" },
      { code: "CONTOH-03", availableFrom: "2026-11-05" },
    ],
    hiddenRooms: [
      { code: "CONTOH-07", kind: "draft" },
      { code: "CONTOH-04", kind: "draft" },
      { code: "CONTOH-09", kind: "inactive" },
    ],
    incompleteRooms: [
      { code: "CONTOH-01", reasons: ["no_photo", "stale"], isDraft: false },
      { code: "CONTOH-04", reasons: ["no_size"], isDraft: true },
    ],
    catalog: { byStatus: { available: 3, unconfirmed: 1, occupied: 2 }, drafts: 2 },
    simulated: 2,
  },
  maintenance: settledOk({ count: 4 }),
  faqDrafts: settledOk(1),
  profile: settledOk({ officialDataFrom: null }),
};

describe("buildAttentionItems (R8.2 to R8.8)", () => {
  it("has no item when there is nothing to look at (R8.8)", () => {
    expect(buildAttentionItems(NOTHING)).toEqual([]);
  });

  it("puts the items in the order of K7, each linked to the page that fixes it (R8.2, R8.3)", () => {
    const items = buildAttentionItems(EVERYTHING);
    expect(items.map((item) => [item.kind, item.text, item.href, item.prefetch])).toEqual([
      ["expired-date", expiredDateText("CONTOH-02", "2026-11-01"), "/pengelola/kamar/CONTOH-02", false],
      ["expired-date", expiredDateText("CONTOH-03", "2026-11-05"), "/pengelola/kamar/CONTOH-03", false],
      ["maintenance", openMaintenanceText(4), "/pengelola/perawatan?status=belum-selesai", false],
      ["rooms-to-finish", roomsToFinishText(3), "/pengelola/kamar", true],
      ["faq-draft", draftFaqText(1), "/pengelola/faq", true],
      ["official-date", OFFICIAL_DATE_MISSING_TEXT, "/pengelola/profil-kost", true],
      ["share", shareRoomsText(3), "/pengelola/bagikan", true],
      ["simulated", simulatedRoomsText(2), "/pengelola/kamar", true],
    ]);
    expect(items.every((item) => !item.failed)).toBe(true);
    expect(items.map((item) => item.note)).toEqual([
      ATTENTION_NOTES["expired-date"],
      ATTENTION_NOTES["expired-date"],
      ATTENTION_NOTES.maintenance,
      ATTENTION_NOTES["rooms-to-finish"],
      ATTENTION_NOTES["faq-draft"],
      ATTENTION_NOTES["official-date"],
      ATTENTION_NOTES.share,
      ATTENTION_NOTES.simulated,
    ]);
  });

  it("writes the texts of [turunan PF19]", () => {
    expect(expiredDateText("CONTOH-02", "2026-11-01")).toBe(`Kamar CONTOH-02: tanggal ${formatAvailableFrom("2026-11-01")} sudah lewat`);
    expect(openMaintenanceText(4)).toBe("4 catatan perawatan belum selesai");
    expect(roomsToFinishText(3)).toBe("3 kamar draf atau datanya belum lengkap");
    expect(draftFaqText(1)).toBe("1 entri FAQ masih draf");
    expect(OFFICIAL_DATE_MISSING_TEXT).toBe("Tanggal mulai data resmi belum diisi");
    expect(shareRoomsText(3)).toBe("3 kamar tersedia siap dibagikan");
    expect(simulatedRoomsText(2)).toBe("2 kamar memakai data simulasi");
  });

  it("joins the drafts and the incomplete rooms by code, with the draft label and what is missing (R8.5, Q3, [turunan PF17])", () => {
    const toFinish = buildAttentionItems(EVERYTHING).find((item) => item.kind === "rooms-to-finish");
    expect(toFinish?.details).toEqual([
      { code: "CONTOH-01", isDraft: false, text: completenessReasonText(["no_photo", "stale"]), href: "/pengelola/kamar/CONTOH-01" },
      { code: "CONTOH-04", isDraft: true, text: completenessReasonText(["no_size"]), href: "/pengelola/kamar/CONTOH-04" },
      { code: "CONTOH-07", isDraft: true, text: DRAFT_COMPLETE_TEXT, href: "/pengelola/kamar/CONTOH-07" },
    ]);
    // An inactive room is not an item.
    expect(JSON.stringify(buildAttentionItems(EVERYTHING))).not.toContain("CONTOH-09");
  });

  it("labels the simulated rooms as information, and only them (R8.2 (7))", () => {
    const items = buildAttentionItems(EVERYTHING);
    expect(items.filter((item) => item.simulated).map((item) => item.kind)).toEqual(["simulated"]);
  });

  it("shows each item only when its case is there (R8.4)", () => {
    const only = (patch: Partial<AttentionInput["summary"]>, more: Partial<AttentionInput> = {}) =>
      buildAttentionItems({ ...NOTHING, ...more, summary: { ...NOTHING.summary, ...patch } }).map((item) => item.kind);
    expect(only({ catalog: { byStatus: { available: 1, unconfirmed: 0, occupied: 0 }, drafts: 0 } })).toEqual(["share"]);
    expect(only({ simulated: 1 })).toEqual(["simulated"]);
    expect(only({ hiddenRooms: [{ code: "CONTOH-09", kind: "inactive" }] })).toEqual([]);
    expect(only({}, { faqDrafts: settledOk(2) })).toEqual(["faq-draft"]);
    expect(only({}, { maintenance: settledOk({ count: 1 }) })).toEqual(["maintenance"]);
    // No kost profile yet: the official date is empty too.
    expect(only({}, { profile: settledOk(null) })).toEqual(["official-date"]);
  });

  it("gives a failed read its own item in its place, never a hidden gap or a 0 (R8.7)", () => {
    const items = buildAttentionItems({
      ...EVERYTHING,
      maintenance: SETTLED_FAILED,
      faqDrafts: SETTLED_FAILED,
      profile: SETTLED_FAILED,
    });
    expect(items.map((item) => [item.kind, item.failed])).toEqual([
      ["expired-date", false],
      ["expired-date", false],
      ["maintenance", true],
      ["rooms-to-finish", false],
      ["faq-draft", true],
      ["official-date", true],
      ["share", false],
      ["simulated", false],
    ]);
    const failed = items.filter((item) => item.failed);
    expect(failed.map((item) => item.text)).toEqual([MAINTENANCE_FAILED_TEXT, FAQ_FAILED_TEXT, PROFILE_FAILED_TEXT]);
    expect(failed.every((item) => item.note === ATTENTION_FAILED_NOTE)).toBe(true);
    expect(failed.map((item) => item.text).join(" ")).not.toMatch(/\d/);
  });

  it("never changes the summary it reads (R8.9)", () => {
    const before = JSON.stringify(EVERYTHING);
    buildAttentionItems(EVERYTHING);
    expect(JSON.stringify(EVERYTHING)).toBe(before);
  });
});

describe("countDraftFaq ([turunan PF6])", () => {
  it("counts the active entries that are not verified", () => {
    expect(
      countDraftFaq([
        { active: true, status: "draft" },
        { active: true, status: "verified" },
        { active: false, status: "draft" },
        { active: true, status: "draft" },
      ]),
    ).toBe(2);
    expect(countDraftFaq([])).toBe(0);
  });
});

describe("sumWhatsappClicks (R7.3)", () => {
  it("sums every source of every day, and ignores values that are not counts", () => {
    expect(
      sumWhatsappClicks([
        { day: "2026-11-01", bySource: { poster: 2, langsung: 1 } },
        { day: "2026-11-02", bySource: { bagikan: 3, tautan: 0 } },
        { day: "2026-11-03", bySource: { poster: -1 as number, langsung: 1.5 as number } },
      ]),
    ).toBe(6);
    expect(sumWhatsappClicks([])).toBe(0);
  });
});
