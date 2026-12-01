import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAvailableRoomsShareText,
  derivePosterHighlights,
  filterAvailablePromotionRooms,
  publicAvailableCatalogUrl,
  publicPromotionRoomUrl,
  type PromotionRoom,
} from "@/lib/room-promotion";
import { facilityLabel } from "@/lib/schemas/facilities";
import { qrCodeDataUri, qrCodeSvg } from "@/lib/server/qr-code";

// room-promotion Task 1 (R1.2 to R1.4, R1.8, R2.2, R2.3, R2.5, R2.6, R3.1):
// pure share-text composer, factual poster highlights, and server QR data URI.

const BASE_URL = "https://kost-uji.example.test";
const KOST_NAME = "Kost Umik Susi";

function room(overrides: Partial<PromotionRoom> = {}): PromotionRoom {
  return {
    code: "A-01",
    roomType: "Standar",
    monthlyPrice: 850000,
    facilities: [facilityLabel("bed"), facilityLabel("wardrobe")],
    hasAc: false,
    status: "available",
    isDataSimulated: false,
    isStatusSimulated: false,
    ...overrides,
  };
}

afterEach(() => {
  vi.doUnmock("qrcode-generator");
  vi.resetModules();
});

describe("publicAvailableCatalogUrl and publicPromotionRoomUrl (R1.4, R2.2; PR2; business-indicators R2.1)", () => {
  it("builds <PUBLIC_BASE_URL>/?tersedia=1 with optional closed source tag without double slashes or /pengelola", () => {
    expect(publicAvailableCatalogUrl(BASE_URL)).toBe("https://kost-uji.example.test/?tersedia=1");
    expect(publicAvailableCatalogUrl(`${BASE_URL}/`, "poster")).toBe(
      "https://kost-uji.example.test/?tersedia=1&dari=poster",
    );
    expect(publicAvailableCatalogUrl(`${BASE_URL}///`, "bagikan")).toBe(
      "https://kost-uji.example.test/?tersedia=1&dari=bagikan",
    );
    expect(publicAvailableCatalogUrl(BASE_URL, "poster")).not.toContain("/pengelola");
    expect(publicPromotionRoomUrl(`${BASE_URL}/`, "A 01/UJI", "bagikan")).toBe(
      "https://kost-uji.example.test/kamar/A%2001%2FUJI?dari=bagikan",
    );
  });
});

describe("filterAvailablePromotionRooms (R1.2)", () => {
  it("keeps only available rooms sorted by code, rejecting unconfirmed, occupied, and unknown statuses", () => {
    const input = [
      room({ code: "B-02", status: "available" }),
      room({ code: "A-01", status: "unconfirmed" }),
      room({ code: "A-02", status: "occupied" }),
      room({ code: "A-03", status: "tersedia" }),
      room({ code: "A-04", status: "available" }),
    ];
    const snapshot = [...input];
    const filtered = filterAvailablePromotionRooms(input);
    expect(filtered.map((item) => item.code)).toEqual(["A-04", "B-02"]);
    expect(input).toEqual(snapshot);
  });
});

describe("buildAvailableRoomsShareText (R1.2 to R1.4, R1.8, R1.10; PR2, PR3)", () => {
  it("returns null when there are no available rooms", () => {
    expect(buildAvailableRoomsShareText([], KOST_NAME, BASE_URL)).toBeNull();
    expect(
      buildAvailableRoomsShareText(
        [
          room({ code: "A-01", status: "unconfirmed" }),
          room({ code: "A-02", status: "occupied" }),
          room({ code: "A-03", status: "unknown" }),
        ],
        KOST_NAME,
        BASE_URL,
      ),
    ).toBeNull();
  });

  it("formats WIB date, price, AC/Non-AC, private bathroom, encoded public URLs, and closing link", () => {
    // 2026-12-01T17:30:00Z is 2026-12-02 00:30 WIB (Asia/Jakarta rolls to 2 Desember 2026).
    const now = new Date("2026-12-01T17:30:00.000Z");
    const rooms = [
      room({
        code: "B-05",
        roomType: "Non-AC Hemat",
        monthlyPrice: 750000,
        hasAc: false,
        facilities: [facilityLabel("bed")],
      }),
      room({
        code: "A-01",
        roomType: "AC Premium",
        monthlyPrice: 1200000,
        hasAc: true,
        facilities: [facilityLabel("bed"), facilityLabel("private_bathroom")],
      }),
      room({ code: "C-01", status: "occupied", monthlyPrice: 900000 }),
      room({ code: "C-02", status: "unconfirmed", monthlyPrice: 900000 }),
    ];

    const text = buildAvailableRoomsShareText(rooms, KOST_NAME, `${BASE_URL}/`, now);
    expect(text).not.toBeNull();
    const lines = text!.split("\n");

    expect(lines[0]).toBe("Kamar tersedia di Kost Umik Susi (2 Desember 2026)");
    expect(text).toContain("- A-01 (AC Premium) — Rp1.200.000 per bulan\n  AC, kamar mandi dalam\n  https://kost-uji.example.test/kamar/A-01?dari=bagikan");
    expect(text).toContain("- B-05 (Non-AC Hemat) — Rp750.000 per bulan\n  Non-AC\n  https://kost-uji.example.test/kamar/B-05?dari=bagikan");
    expect(text).not.toContain("C-01");
    expect(text).not.toContain("C-02");
    expect(text).toContain("https://kost-uji.example.test/?tersedia=1&dari=bagikan");
    expect(text).toMatch(/hubungi pengelola/i);
    expect(text).not.toContain("/pengelola");
    expect(text).not.toContain("[Simulasi]");
    // A-01 appears before B-05 (sorted by code).
    expect(text!.indexOf("A-01")).toBeLessThan(text!.indexOf("B-05"));
  });

  it("encodes special characters in room codes and labels simulated rooms clearly", () => {
    const text = buildAvailableRoomsShareText(
      [
        room({
          code: "A 01/UJI",
          roomType: "Contoh",
          monthlyPrice: 750000,
          isDataSimulated: true,
        }),
      ],
      KOST_NAME,
      "https://contoh-lain.example.test",
      new Date("2026-12-01T05:00:00.000Z"),
    );

    expect(text).not.toBeNull();
    expect(text).toContain("1 Desember 2026");
    expect(text).toContain("[Simulasi]");
    expect(text).toContain("https://contoh-lain.example.test/kamar/A%2001%2FUJI?dari=bagikan");
    expect(text).toContain("https://contoh-lain.example.test/?tersedia=1&dari=bagikan");
  });

  it("handles a null monthly price gracefully without NaN", () => {
    const text = buildAvailableRoomsShareText(
      [room({ code: "A-09", monthlyPrice: null })],
      KOST_NAME,
      BASE_URL,
      new Date("2026-12-01T05:00:00.000Z"),
    );
    expect(text).toContain("Harga belum tersedia");
    expect(text).not.toContain("NaN");
  });
});

describe("derivePosterHighlights (R2.2, R2.3, R2.5; PR3, PR4)", () => {
  it("returns empty list when there are no real verified rooms or only simulated rooms", () => {
    expect(derivePosterHighlights([])).toEqual([]);
    expect(
      derivePosterHighlights([
        room({
          hasAc: true,
          facilities: [facilityLabel("private_bathroom"), facilityLabel("wifi"), facilityLabel("bed"), facilityLabel("wardrobe")],
          isDataSimulated: true,
        }),
      ]),
    ).toEqual([]);
  });

  it("includes only claims proven by real verified rooms, with no room counts or prices", () => {
    const nonAcOnly = derivePosterHighlights([
      room({ hasAc: false, facilities: [facilityLabel("bed"), facilityLabel("wardrobe")] }),
    ]);
    expect(nonAcOnly).toEqual([
      "Tersedia pilihan kamar non-AC",
      "Kamar dilengkapi kasur dan lemari",
    ]);
    expect(nonAcOnly).not.toContain("Tersedia kamar ber-AC");
    expect(nonAcOnly).not.toContain("Tersedia kamar mandi dalam");
    expect(nonAcOnly).not.toContain("Tersedia Wi-Fi");

    const full = derivePosterHighlights([
      room({ hasAc: true, facilities: [facilityLabel("private_bathroom"), facilityLabel("wifi")] }),
      room({
        hasAc: false,
        facilities: [
          facilityLabel("bed"),
          facilityLabel("wardrobe"),
          facilityLabel("desk"),
          facilityLabel("chair"),
        ],
      }),
    ]);
    expect(full).toEqual([
      "Tersedia kamar ber-AC",
      "Tersedia pilihan kamar non-AC",
      "Tersedia kamar mandi dalam",
      "Tersedia Wi-Fi",
      "Kamar dilengkapi kasur dan lemari",
      "Tersedia meja belajar dan kursi",
    ]);
    for (const item of full) {
      expect(item).not.toMatch(/\d|Rp/i);
    }
  });
});

describe("qrCodeDataUri (R2.6, R3.1; PR6)", () => {
  it("encodes the exact SVG output of qrCodeSvg as a base64 data URI", () => {
    const url = publicAvailableCatalogUrl(BASE_URL);
    const uri = qrCodeDataUri(url);
    expect(uri).not.toBeNull();
    expect(uri!.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const decoded = Buffer.from(uri!.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8");
    expect(decoded).toBe(qrCodeSvg(url));
  });

  it("returns null when qrcode-generator fails", async () => {
    vi.doMock("qrcode-generator", () => ({
      default: () => {
        throw new Error("overflow");
      },
    }));
    vi.resetModules();
    const { qrCodeDataUri: failing } = await import("@/lib/server/qr-code");
    expect(failing("https://kost-uji.example.test/?tersedia=1")).toBeNull();
  });
});
