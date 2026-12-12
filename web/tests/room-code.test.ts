import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LONG_ROOM_CODE, RoomCode, TextWithRoomCode } from "@/components/ui/room-code";
import { ROOM_CODE_MAX_LENGTH } from "@/lib/schemas/room";

// panel-figma-v4 Task 21 (R16.6, K20, T13-10; [turunan PF33]). The lines and
// the widths are measured in e2e/room-code-one-line.spec.ts.

const code = (value: string, longClass?: string) => renderToStaticMarkup(createElement(RoomCode, { code: value, longClass }));
const text = (value: string, inside?: string) =>
  renderToStaticMarkup(createElement(TextWithRoomCode, { text: value, code: inside }));

describe("RoomCode", () => {
  it("keeps the code on one line, with the smaller type only for a long code", () => {
    expect(code("CONTOH-01", "text-[12px]")).toBe('<span class="whitespace-nowrap">CONTOH-01</span>');
    const long = "A".repeat(ROOM_CODE_MAX_LENGTH);
    expect(long.length).toBeGreaterThanOrEqual(LONG_ROOM_CODE);
    expect(code(long, "text-[12px]")).toBe(`<span class="whitespace-nowrap text-[12px]">${long}</span>`);
  });
});

describe("TextWithRoomCode", () => {
  it("wraps only the code and leaves the text as it is", () => {
    expect(text("Status CONTOH-01 disimpan.", "CONTOH-01")).toBe('Status <span class="whitespace-nowrap">CONTOH-01</span> disimpan.');
  });

  it("shows a text without the code as it is, and escapes it", () => {
    expect(text("Area bersama", "shared")).toBe("Area bersama");
    expect(text("Gagal <b>", undefined)).toBe("Gagal &lt;b&gt;");
    expect(text("Kosong", "")).toBe("Kosong");
  });
});
