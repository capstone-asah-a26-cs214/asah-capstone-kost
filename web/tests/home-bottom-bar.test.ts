import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeBottomBar } from "@/components/catalog/home-bottom-bar";
import { formatRupiah } from "@/lib/room-format";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-figma-v4 Task 10 (R6.3, R6.5, R15.13, R16.2; FV12; owner 11
// December 2026): the phone bottom bar of the home page. A synthetic price
// and an example number only.

const NUMBER = "6281200000000";
const KOST = "Kost Contoh";
const PRICE = 234567;
const render = (startingPrice: number | null, whatsappNumber: string | null) =>
  renderToStaticMarkup(createElement(HomeBottomBar, { startingPrice, whatsappNumber, kostName: KOST }));
const read = (...parts: string[]) => stripComments(readFileSync(path.join(webRoot, ...parts), "utf8"));

describe("HomeBottomBar", () => {
  it("is a fixed bar below 768 px only, marked as the sticky bar of the page, and not printed", () => {
    const html = render(PRICE, NUMBER);
    const classes = html.match(/^<div data-testid="home-bottom-bar" data-sticky-bar="" class="([^"]+)"/)?.[1] ?? "";
    for (const name of ["fixed", "bottom-0", "inset-x-0", "md:hidden", "print:hidden", "bg-surface"]) {
      expect(classes.split(" "), name).toContain(name);
    }
    expect(classes).toContain("env(safe-area-inset-bottom)");
  });

  it("shows 'Mulai dari', the price, and '/bln' on one line, and the blue general 'Tanya pengelola' link (R6.3)", () => {
    const html = render(PRICE, NUMBER);
    expect(html).toContain(">Mulai dari</span>");
    expect(html).toMatch(new RegExp(`whitespace-nowrap[^"]*">${formatRupiah(PRICE).replace(/\./g, "\\.")}<span[^>]*>/bln</span>`));
    const url = whatsappGeneralUrl(NUMBER, KOST) ?? "";
    expect(html).toContain(`href="${url.replace(/&/g, "&amp;")}"`);
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a [^>]*class="[^"]*bg-primary text-surface[^"]*"/);
    expect(html).toContain("Tanya pengelola</a>");
    expect(html).not.toContain(WHATSAPP_MISSING_NOTE);
  });

  it("keeps the button without a price (R6.5)", () => {
    const html = render(null, NUMBER);
    expect(html).not.toContain("Mulai dari");
    expect(html).toContain("Tanya pengelola</a>");
  });

  it("shows the missing-number note in place of the button, with or without a price (owner, 11 December 2026)", () => {
    for (const price of [PRICE, null]) {
      const html = render(price, null);
      expect(html).not.toContain("<a ");
      expect(html).toContain(`data-testid="whatsapp-missing"`);
      expect(html).toContain(WHATSAPP_MISSING_NOTE);
      expect(html.includes("Mulai dari")).toBe(price !== null);
    }
  });

  it("raises the chat launcher above any sticky bar, or 16 px from the bottom when the bar is hidden (R15.13)", () => {
    const widget = read("components", "catalog", "chat-widget.tsx");
    expect(widget).toContain('document.querySelector<HTMLElement>("[data-sticky-bar]")');
    expect(widget).toContain("setBarOffsetPx(height > 0 ? height + LAUNCHER_GAP_PX : 16);");
    expect(widget).not.toContain("hasStickyWhatsappBar");
    expect(read("components", "catalog", "whatsapp-bar.tsx")).toMatch(/data-testid="whatsapp-bar"\s+data-sticky-bar=""/);
  });

  it("keeps focus clear of the bar with scroll-padding below 768 px (R16.2)", () => {
    const css = readFileSync(path.join(webRoot, "app", "globals.css"), "utf8");
    expect(css).toMatch(
      /@media \(max-width: 767px\) \{\s*html:has\(\[data-testid="home-bottom-bar"\]\) \{\s*scroll-padding-bottom: 96px;/,
    );
  });
});
