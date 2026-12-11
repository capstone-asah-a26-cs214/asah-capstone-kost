import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// The form calls the panel's Server Actions and moves through the App Router;
// a server render needs neither, so both are stood in for here.
vi.mock("@/app/pengelola/(panel)/actions", () => ({ createRoomAction: vi.fn(), updateRoomAction: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import { NEW_ROOM_BAR_NOTE, RoomForm } from "@/components/rooms/room-form";

// panel-figma-v4 Task 10 (R12.1, R12.2, K14; [turunan PF24]): the add-room
// form in the v4 look, read from the server render (the tests run without a
// DOM, so the markup is read as text).

const html = renderToStaticMarkup(createElement(RoomForm));

// The markup of the element that starts at `start`, up to its closing tag.
function block(start: number, tag: string): string {
  let depth = 0;
  const pattern = new RegExp(`<${tag}[\\s>]|</${tag}>`, "g");
  pattern.lastIndex = start;
  for (let match = pattern.exec(html); match; match = pattern.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index + match[0].length);
  }
  throw new Error(`no closing </${tag}>`);
}

function card(name: string): string {
  return block(html.lastIndexOf("<section", html.indexOf(`data-form-card="${name}"`)), "section");
}

describe("the add-room form (panel-figma-v4 R12)", () => {
  it("has the cards Data kamar, Fasilitas kamar, and Sumber data, in that order", () => {
    const names = Array.from(html.matchAll(/data-form-card="([a-z]+)"/g), (match) => match[1]);
    expect(names).toEqual(["data", "facilities", "source"]);
    expect(card("data")).toMatch(/<h2[^>]*>Data kamar<\/h2>/);
    expect(card("facilities")).toMatch(/<h2[^>]*>Fasilitas kamar<\/h2>/);
    expect(card("source")).toMatch(/<h2[^>]*>Sumber data<\/h2>/);
  });

  it("puts each choice of Letak kamar and Pendingin as a native radio inside its chip label, in the data card (R12.2)", () => {
    const data = card("data");
    for (const [name, labels] of [
      ["houseLocation", ["Rumah depan", "Rumah belakang"]],
      ["hasAc", ["Ada AC", "Tanpa AC"]],
    ] as const) {
      const chips = Array.from(data.matchAll(new RegExp(`<label data-choice-chip="${name}" class="([^"]*)">(<input[^>]*>)([^<]*)</label>`, "g")));
      expect(chips.map((chip) => chip[3])).toEqual(labels);
      for (const chip of chips) {
        expect(chip[1]).toContain("min-h-11");
        expect(chip[2]).toContain('type="radio"');
        expect(chip[2]).toContain(`name="${name}"`);
      }
    }
    // AC is never a facility box (room-management R11.9).
    expect(card("facilities")).not.toContain('name="hasAc"');
  });

  it("shows the banknote icon at the price, hidden from screen readers (K14)", () => {
    const icon = html.match(/data-field-icon="monthlyPrice"[^>]*>(<svg[^>]*>)/);
    expect(icon?.[1]).toContain('data-icon="banknote"');
    expect(icon?.[1]).toContain('aria-hidden="true"');
    expect(html).not.toContain('data-icon="bolt"');
  });

  it("has its one submit button in the sticky save bar of the same form, with the draft note", () => {
    expect(html.match(/<form[\s>]/g)).toHaveLength(1);
    const form = block(html.indexOf("<form"), "form");
    const barStart = form.indexOf("<div data-panel-save-bar");
    expect(barStart).toBeGreaterThan(0);
    const bar = form.slice(barStart);
    expect(bar).toMatch(/class="sticky bottom-0 /);
    expect(html.match(/type="submit"/g)).toHaveLength(1);
    expect(bar).toMatch(/<button type="submit"[^>]*>Simpan kamar<\/button>/);
    expect(bar).toContain(NEW_ROOM_BAR_NOTE);
  });
});
