import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ON_SIGN_RING, StatusPill } from "@/components/ui/status-pill";
import { PUBLIC_THEME_OVERRIDES } from "@/lib/public-theme";
import { webRoot } from "./helpers/repo-files";
import { ROOM_STATUS_LABELS } from "@/lib/room-format";
import { ROOM_STATUSES } from "@/lib/schemas/room";

// public-catalog task 4a: StatusPill shows text, icon, and colour (R7.11, C4;
// R1.5), and unconfirmed never takes the check icon or the available look.

const render = (status: string) => renderToStaticMarkup(createElement(StatusPill, { status }));
const iconOf = (html: string) => html.match(/data-icon="([a-z-]+)"/)?.[1];

describe("StatusPill (R7.11)", () => {
  it.each(ROOM_STATUSES)("writes the label of %s as text next to a hidden icon", (status) => {
    const html = render(status);
    expect(html).toContain(`data-status="${status}"`);
    expect(html).toContain(`>${ROOM_STATUS_LABELS[status]}</span>`);
    expect(html).toMatch(/<svg[^>]*aria-hidden="true"/);
    expect(html.match(/<svg/g)).toHaveLength(1);
  });

  it("gives each status its own icon and colours: check, lock, and info", () => {
    expect(ROOM_STATUSES.map((status) => iconOf(render(status)))).toEqual(["check", "lock", "info"]);
    expect(render("available")).toContain("bg-available-bg text-available-ink");
    expect(render("occupied")).toContain("bg-occupied-bg text-occupied-ink");
    expect(render("unconfirmed")).toContain("border-dashed border-unconfirmed-line bg-unconfirmed-bg");
  });

  it("never shows unconfirmed with the check icon, the available colours, or the word Tersedia (R1.5)", () => {
    const html = render("unconfirmed");
    expect(iconOf(html)).toBe("info");
    expect(html).not.toContain('data-icon="check"');
    expect(html).not.toContain("available");
    expect(html).not.toContain(">Tersedia<");
  });

  it("shows a status outside the list as unconfirmed", () => {
    expect(render("booked")).toBe(render("unconfirmed"));
  });
});

// Owner, 10 December 2026: on the navy sign board the pill gets a light 1 px
// ring so its edge against the board is at least 3:1, for every status; the
// pill elsewhere and in the panel is unchanged.
describe("StatusPill on the sign board", () => {
  const renderOnSign = (status: string) => renderToStaticMarkup(createElement(StatusPill, { status, onSign: true }));
  const css = readFileSync(path.join(webRoot, "app/globals.css"), "utf8");
  const token = (name: string) => {
    const value = css.match(new RegExp(`--color-${name}:\\s*(#[0-9A-Fa-f]{6})`))?.[1];
    if (!value) throw new Error(`--color-${name} not found in globals.css`);
    return value;
  };
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each(ROOM_STATUSES)("rings the %s pill in sign-ink-2 and keeps its look, icon, and text", (status) => {
    const html = renderOnSign(status);
    expect(html).toContain(ON_SIGN_RING);
    expect(ON_SIGN_RING).toBe("ring-1 ring-sign-ink-2");
    // Same pill otherwise: the default markup plus the ring classes only.
    expect(html.replace(` ${ON_SIGN_RING}`, "")).toBe(render(status));
  });

  it("adds no ring by default", () => {
    for (const status of ROOM_STATUSES) expect(render(status)).not.toContain("ring-");
  });

  it("gives the ring at least 3:1 against the board, where the pill's own edge falls short", () => {
    const sign = token("sign");
    expect(contrast(token("sign-ink-2"), sign)).toBeGreaterThanOrEqual(3);
    // Why the ring is needed: the occupied fill and the dashed unconfirmed
    // line (public value) are below 3:1 against the board.
    expect(contrast(token("occupied-bg"), sign)).toBeLessThan(3);
    expect(contrast(PUBLIC_THEME_OVERRIDES["unconfirmed-line"], sign)).toBeLessThan(3);
  });

  // public-figma-v4 Task 11 removed the navy room board, so no page uses the
  // ring any more; RoomStatus keeps the option.
  it("is no longer used: the room page pill has no ring, like the card and the panel", () => {
    const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");
    expect(read("components/catalog/room-status.tsx")).toMatch(/<StatusPill status=\{status\} onSign=\{onSign\} \/>/);
    expect(read("components/catalog/room-detail-view.tsx")).toMatch(/<StatusPill status=\{room\.status\} \/>/);
    expect(read("components/catalog/room-detail-view.tsx")).not.toContain("onSign");
    for (const file of ["components/catalog/room-card.tsx", "components/rooms/room-list.tsx", "components/rooms/status-control.tsx"]) {
      expect(read(file), file).toMatch(/<StatusPill status=\{[^}]+\} \/>/);
      expect(read(file), file).not.toContain("onSign");
    }
  });
});
