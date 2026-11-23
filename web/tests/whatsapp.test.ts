import { describe, expect, it } from "vitest";
import {
  generalMessage,
  roomMessage,
  WHATSAPP_MISSING_NOTE,
  whatsappDigits,
  whatsappGeneralUrl,
  whatsappRoomUrl,
} from "@/lib/whatsapp";
import { KOST_NAME } from "@/lib/server/site";

// public-catalog task 2: WhatsApp links (R3.1, R3.2, R3.3, R3.6, R3.9; C6,
// C7; CP5). The number is a labelled test value, never a real one.

const TEST_NUMBER = "620000000000";
const room = { code: "B-07", roomType: "Kamar mandi dalam" };

function textOf(url: string): string {
  const parsed = new URL(url);
  return parsed.searchParams.get("text") ?? "";
}

describe("messages (R3.2, R3.9)", () => {
  it("writes the room message with the kost name from KOST_NAME, the code, and the type", () => {
    expect(roomMessage(KOST_NAME, room)).toBe(
      "Halo, saya ingin bertanya tentang kamar B-07 (Kamar mandi dalam) di Kost Umik Susi. Apakah kamar ini masih tersedia?",
    );
  });

  it("writes the general message with the kost name and no room code", () => {
    expect(generalMessage(KOST_NAME)).toBe("Halo, saya ingin bertanya tentang kamar di Kost Umik Susi.");
  });

  it("takes the kost name as an argument instead of a copy of it", () => {
    expect(roomMessage("Kost Uji", room)).toContain("di Kost Uji.");
    expect(generalMessage("Kost Uji")).toBe("Halo, saya ingin bertanya tentang kamar di Kost Uji.");
  });
});

describe("whatsappDigits (C6)", () => {
  it.each([
    ["620000000000", "620000000000"],
    ["+62 000 0000 0000", "6200000000000"],
    ["62-000-0000-000", "620000000000"],
    [" 62 000 ", "62000"],
  ])("keeps only the digits of %j", (input, digits) => {
    expect(whatsappDigits(input)).toBe(digits);
  });

  it("does not turn a leading 0 into 62", () => {
    expect(whatsappDigits("0800 0000 000")).toBe("08000000000");
  });

  it.each([[null], [""], ["   "], ["tanpa angka"], ["+-"]])("treats %j as empty", (input) => {
    expect(whatsappDigits(input)).toBeNull();
  });
});

describe("whatsappRoomUrl (R3.1, R3.2, R3.3, R3.6; CP5)", () => {
  it("opens a chat with the number and the encoded room message", () => {
    const url = whatsappRoomUrl(TEST_NUMBER, KOST_NAME, room);
    expect(url).toBe(
      `https://wa.me/${TEST_NUMBER}?text=${encodeURIComponent(roomMessage(KOST_NAME, room))}`,
    );
    expect(textOf(url!)).toBe(roomMessage(KOST_NAME, room));
  });

  it("encodes characters that would break the link", () => {
    const tricky = { code: "A-01", roomType: "Tipe & ukuran #2 ?ya=1" };
    const url = whatsappRoomUrl(TEST_NUMBER, KOST_NAME, tricky)!;
    expect(url).not.toContain(" ");
    expect(url).not.toContain("#");
    expect(url.split("?")).toHaveLength(2);
    expect(textOf(url)).toBe(roomMessage(KOST_NAME, tricky));
  });

  it("uses the digits of a number written with spaces, dashes, or +", () => {
    expect(whatsappRoomUrl("+62 000-0000-0000", KOST_NAME, room)).toMatch(/^https:\/\/wa\.me\/6200000000000\?text=/);
  });

  it("holds nothing but the kost name, the code, and the type (CP5)", () => {
    const text = textOf(whatsappRoomUrl(TEST_NUMBER, KOST_NAME, room)!);
    const rest = text
      .replace(KOST_NAME, "")
      .replace(room.code, "")
      .replace(room.roomType, "");
    expect(rest).toBe("Halo, saya ingin bertanya tentang kamar  () di . Apakah kamar ini masih tersedia?");
  });

  it("is null without a number, so the page shows the note instead (R3.6, C7)", () => {
    expect(whatsappRoomUrl(null, KOST_NAME, room)).toBeNull();
    expect(whatsappRoomUrl("tanpa angka", KOST_NAME, room)).toBeNull();
    expect(WHATSAPP_MISSING_NOTE).toBe("Kontak WhatsApp pengelola belum tersedia.");
  });
});

describe("whatsappGeneralUrl (R3.9)", () => {
  it("opens a chat with the general message and no room code", () => {
    const url = whatsappGeneralUrl(TEST_NUMBER, KOST_NAME)!;
    expect(url).toBe(`https://wa.me/${TEST_NUMBER}?text=${encodeURIComponent(generalMessage(KOST_NAME))}`);
    expect(textOf(url)).toBe(generalMessage(KOST_NAME));
  });

  it("is null without a number", () => {
    expect(whatsappGeneralUrl(null, KOST_NAME)).toBeNull();
    expect(whatsappGeneralUrl("", KOST_NAME)).toBeNull();
  });
});
