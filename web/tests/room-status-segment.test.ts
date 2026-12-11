import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RoomStatusSegment } from "@/components/rooms/room-status-segment";
import { SEGMENT_STATUSES, segmentKeyAction } from "@/lib/status-segment";

// panel-figma-v4 Task 3 (R3.3, R4.6, R11; [turunan PF11]; design.md 4): the
// three-way status segment of the room list and the edit page. Not mounted on
// a page yet (Task 6 and Task 9).

const render = (props: Parameters<typeof RoomStatusSegment>[0]) => renderToStaticMarkup(createElement(RoomStatusSegment, props));

describe("RoomStatusSegment markup", () => {
  const html = render({ code: "CONTOH-01", value: "occupied", onSelect: () => undefined });

  it("is a radiogroup named after the room, with three radios in the order Tersedia, Terisi, Belum", () => {
    expect(html).toMatch(/role="radiogroup"[^>]*aria-label="Status kamar CONTOH-01"/);
    const radios = [...html.matchAll(/<button[^>]*role="radio"[^>]*>/g)].map(([tag]) => tag);
    expect(radios).toHaveLength(3);
    expect(radios.map((tag) => tag.match(/data-status="([a-z]+)"/)?.[1])).toEqual(["available", "occupied", "unconfirmed"]);
  });

  it("names 'Belum' in full for screen readers, and shows a visible label and an icon on every option", () => {
    expect(html).toMatch(/data-status="unconfirmed"[^>]*aria-label="Belum terkonfirmasi"/);
    expect(html).toContain(">Tersedia<");
    expect(html).toContain(">Terisi<");
    expect(html).toContain(">Belum<");
    for (const icon of ["check", "lock", "info"]) expect(html).toContain(`data-icon="${icon}"`);
  });

  it("checks only the stored status, and only that option is in the tab order", () => {
    expect(html).toMatch(/data-status="occupied"[^>]*aria-checked="true"/);
    for (const status of ["available", "unconfirmed"]) {
      expect(html).toMatch(new RegExp(`data-status="${status}"[^>]*aria-checked="false"`));
    }
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html.match(/tabindex="-1"/g)).toHaveLength(2);
  });

  it("gives every option a 44 px touch target", () => {
    for (const [tag] of html.matchAll(/<button[^>]*role="radio"[^>]*>/g)) expect(tag).toMatch(/\bmin-h-11\b/);
  });

  it("colours the chosen option with its status: green edge, slate edge, or a dashed orange edge for Belum", () => {
    const available = render({ code: "CONTOH-01", value: "available", onSelect: () => undefined });
    expect(available).toMatch(/data-status="available"[^>]*class="[^"]*bg-available-bg[^"]*border-available-ink/);
    expect(html).toMatch(/data-status="occupied"[^>]*class="[^"]*bg-occupied-soft-bg[^"]*border-occupied-soft-ink/);
    const unconfirmed = render({ code: "CONTOH-01", value: "unconfirmed", onSelect: () => undefined });
    expect(unconfirmed).toMatch(/data-status="unconfirmed"[^>]*class="[^"]*border-dashed[^"]*border-unconfirmed-line/);
    // An unchosen option takes no status colour, so "Belum" never looks available.
    expect(unconfirmed).not.toMatch(/data-status="available"[^>]*class="[^"]*bg-available-bg/);
  });

  it("is disabled without a handler (no JavaScript yet, R11.9), and while a save is pending", () => {
    const still = render({ code: "CONTOH-01", value: "available" });
    expect(still.match(/<button[^>]*role="radio"[^>]*disabled=""/g)).toHaveLength(3);
    const pending = render({ code: "CONTOH-01", value: "available", onSelect: () => undefined, pending: true });
    expect(pending.match(/<button[^>]*role="radio"[^>]*disabled=""/g)).toHaveLength(3);
    expect(pending).toMatch(/role="radiogroup"[^>]*aria-busy="true"/);
  });

  it("never uses the yellow accent", () => {
    expect(html).not.toMatch(/accent/);
  });
});

describe("segmentKeyAction (PF11: arrows move focus without saving; Enter and Space save)", () => {
  it("keeps the order of the three statuses", () => {
    expect(SEGMENT_STATUSES).toEqual(["available", "occupied", "unconfirmed"]);
  });

  it("moves right and down to the next option, wrapping", () => {
    expect(segmentKeyAction("ArrowRight", 0)).toEqual({ kind: "focus", index: 1 });
    expect(segmentKeyAction("ArrowDown", 1)).toEqual({ kind: "focus", index: 2 });
    expect(segmentKeyAction("ArrowRight", 2)).toEqual({ kind: "focus", index: 0 });
  });

  it("moves left and up to the previous option, wrapping", () => {
    expect(segmentKeyAction("ArrowLeft", 2)).toEqual({ kind: "focus", index: 1 });
    expect(segmentKeyAction("ArrowUp", 0)).toEqual({ kind: "focus", index: 2 });
  });

  it("jumps to the first and last option with Home and End", () => {
    expect(segmentKeyAction("Home", 2)).toEqual({ kind: "focus", index: 0 });
    expect(segmentKeyAction("End", 0)).toEqual({ kind: "focus", index: 2 });
  });

  it("saves the focused option with Enter or Space", () => {
    expect(segmentKeyAction("Enter", 1)).toEqual({ kind: "select", index: 1 });
    expect(segmentKeyAction(" ", 2)).toEqual({ kind: "select", index: 2 });
  });

  it("ignores other keys", () => {
    expect(segmentKeyAction("Tab", 0)).toEqual({ kind: "none" });
    expect(segmentKeyAction("a", 1)).toEqual({ kind: "none" });
  });
});
