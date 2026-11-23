import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusPill } from "@/components/ui/status-pill";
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
