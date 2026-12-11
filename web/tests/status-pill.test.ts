import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusPill } from "@/components/ui/status-pill";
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

// public-figma-v4 Task 21 (owner, 11 December 2026) replaced "StatusPill on
// the sign board" (four tests: the ring of each status, no ring by default,
// the ring's 3:1 against the old navy board, and the unused option): the old
// navy board left in Task 11, so its ring option and the two board tokens
// were removed. The pill has one look everywhere, the panel included, and
// every caller passes the status only.
describe("StatusPill has one look everywhere (public-figma-v4 Task 21)", () => {
  const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

  it("adds no ring to any status", () => {
    for (const status of ROOM_STATUSES) expect(render(status)).not.toContain("ring-");
  });

  it("takes the status only, in the pill and in RoomStatus", () => {
    expect(read("components/ui/status-pill.tsx")).toMatch(/export function StatusPill\(\{ status \}: \{ status: string \}\)/);
    expect(read("components/catalog/room-status.tsx")).toMatch(/<StatusPill status=\{status\} \/>/);
    expect(read("components/catalog/room-status.tsx")).toMatch(/export function RoomStatus\(\{ status, statusUpdatedAt \}: Props\)/);
  });

  it("is called with the status only by the card, the room page, and the panel", () => {
    expect(read("components/catalog/room-detail-view.tsx")).toMatch(/<StatusPill status=\{room\.status\} \/>/);
    // panel-figma-v4 Task 11: the edit page shows its status as the segment
    // (room-edit-status.tsx), so status-control.tsx and its pill are gone.
    for (const file of ["components/catalog/room-card.tsx", "components/rooms/room-list.tsx"]) {
      expect(read(file), file).toMatch(/<StatusPill status=\{[^}]+\} \/>/);
    }
  });
});
