import { describe, expect, it } from "vitest";
import {
  generalMessage,
  publicRoomUrl,
  roomMessage,
  WHATSAPP_MISSING_NOTE,
  whatsappDigits,
  whatsappGeneralUrl,
  whatsappRoomUrl,
} from "@/lib/whatsapp";
import { KOST_NAME } from "@/lib/server/site";

// public-catalog task 2 & task 15: WhatsApp links (R3.1, R3.2, R3.3, R3.6,
// R3.9; C6, C7, C24; CP5). The number and base URL are labelled test values,
// never real ones.

const TEST_NUMBER = "620000000000";
const TEST_BASE_URL = "https://kost.example.test";
const room = { code: "B-07", roomType: "Kamar mandi dalam" };

function textOf(url: string): string {
  const parsed = new URL(url);
  return parsed.searchParams.get("text") ?? "";
}

describe("publicRoomUrl (R3.2, C24)", () => {
  it("builds the absolute public room URL from PUBLIC_BASE_URL without trailing slashes", () => {
    expect(publicRoomUrl(TEST_BASE_URL, "B-07")).toBe(`${TEST_BASE_URL}/kamar/B-07`);
    expect(publicRoomUrl(`${TEST_BASE_URL}///`, "B-07")).toBe(`${TEST_BASE_URL}/kamar/B-07`);
  });

  it("encodes special characters in the room code and never points to /pengelola", () => {
    const built = publicRoomUrl(TEST_BASE_URL, "A 01/2#?&%");
    expect(built).toBe(`${TEST_BASE_URL}/kamar/A%2001%2F2%23%3F%26%25`);
    expect(built).not.toContain("/pengelola");
    expect(new URL(built).pathname).toBe("/kamar/A%2001%2F2%23%3F%26%25");
  });
});

describe("messages (R3.2, R3.9)", () => {
  it("writes the room message with the kost name from KOST_NAME, the code, the type, and the public room URL on the last line", () => {
    const message = roomMessage(KOST_NAME, room, TEST_BASE_URL);
    expect(message).toBe(
      `Halo, saya ingin bertanya tentang kamar B-07 (Kamar mandi dalam) di Kost Umik Susi. Apakah kamar ini masih tersedia?\n${TEST_BASE_URL}/kamar/B-07`,
    );
    const lines = message.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe(`${TEST_BASE_URL}/kamar/B-07`);
    expect(lines[1]).not.toContain("/pengelola");
  });

  it("follows the given PUBLIC_BASE_URL and encodes the room code in the URL", () => {
    const otherBase = "https://lain.example.test";
    const encodedRoom = { code: "K 01/A#2", roomType: "Standar" };
    const message = roomMessage(KOST_NAME, encodedRoom, `${otherBase}/`);
    expect(message.split("\n")[1]).toBe(`${otherBase}/kamar/K%2001%2FA%232`);
  });

  it("writes the general message with the kost name and no room code or room URL", () => {
    const message = generalMessage(KOST_NAME);
    expect(message).toBe("Halo, saya ingin bertanya tentang kamar di Kost Umik Susi.");
    expect(message).not.toContain("\n");
    expect(message).not.toContain("http");
    expect(message).not.toContain("/kamar/");
  });

  it("takes the kost name as an argument instead of a copy of it", () => {
    expect(roomMessage("Kost Uji", room, TEST_BASE_URL)).toContain("di Kost Uji.");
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
  it("opens a chat with the number, %0A newline, and the encoded room URL on the last line", () => {
    const url = whatsappRoomUrl(TEST_NUMBER, KOST_NAME, room, TEST_BASE_URL)!;
    expect(url).toBe(
      `https://wa.me/${TEST_NUMBER}?text=${encodeURIComponent(roomMessage(KOST_NAME, room, TEST_BASE_URL))}`,
    );
    expect(url).toContain(`%0A${encodeURIComponent(`${TEST_BASE_URL}/kamar/B-07`)}`);
    expect(textOf(url)).toBe(roomMessage(KOST_NAME, room, TEST_BASE_URL));
  });

  it("encodes characters in room code and type that would break the link", () => {
    const tricky = { code: "A 01/2#?", roomType: "Tipe & ukuran #2 ?ya=1" };
    const url = whatsappRoomUrl(TEST_NUMBER, KOST_NAME, tricky, TEST_BASE_URL)!;
    expect(url).not.toContain(" ");
    expect(url).not.toContain("#");
    expect(url.split("?")).toHaveLength(2);
    expect(url).toContain(`%0A${encodeURIComponent(`${TEST_BASE_URL}/kamar/A%2001%2F2%23%3F`)}`);
    const decoded = textOf(url);
    expect(decoded).toBe(roomMessage(KOST_NAME, tricky, TEST_BASE_URL));
    expect(decoded.split("\n")[1]).toBe(`${TEST_BASE_URL}/kamar/A%2001%2F2%23%3F`);
  });

  it("uses the digits of a number written with spaces, dashes, or +", () => {
    expect(whatsappRoomUrl("+62 000-0000-0000", KOST_NAME, room, TEST_BASE_URL)).toMatch(
      /^https:\/\/wa\.me\/6200000000000\?text=/,
    );
  });

  it("holds nothing but the kost name, the code, the type, and the public room URL (CP5)", () => {
    const text = textOf(whatsappRoomUrl(TEST_NUMBER, KOST_NAME, room, TEST_BASE_URL)!);
    const roomUrl = `${TEST_BASE_URL}/kamar/${room.code}`;
    const rest = text
      .replace(roomUrl, "")
      .replace(KOST_NAME, "")
      .replace(room.code, "")
      .replace(room.roomType, "");
    expect(rest).toBe("Halo, saya ingin bertanya tentang kamar  () di . Apakah kamar ini masih tersedia?\n");
  });

  it("is null without a number, so the page shows the note instead (R3.6, C7)", () => {
    expect(whatsappRoomUrl(null, KOST_NAME, room, TEST_BASE_URL)).toBeNull();
    expect(whatsappRoomUrl("tanpa angka", KOST_NAME, room, TEST_BASE_URL)).toBeNull();
    expect(WHATSAPP_MISSING_NOTE).toBe("Kontak WhatsApp pengelola belum tersedia.");
  });
});

describe("whatsappGeneralUrl (R3.9)", () => {
  it("opens a chat with the general message and no room code or room URL", () => {
    const url = whatsappGeneralUrl(TEST_NUMBER, KOST_NAME)!;
    expect(url).toBe(`https://wa.me/${TEST_NUMBER}?text=${encodeURIComponent(generalMessage(KOST_NAME))}`);
    expect(url).not.toContain("%0A");
    expect(textOf(url)).toBe(generalMessage(KOST_NAME));
    expect(textOf(url)).not.toContain("/kamar/");
  });

  it("is null without a number", () => {
    expect(whatsappGeneralUrl(null, KOST_NAME)).toBeNull();
    expect(whatsappGeneralUrl("", KOST_NAME)).toBeNull();
  });
});
