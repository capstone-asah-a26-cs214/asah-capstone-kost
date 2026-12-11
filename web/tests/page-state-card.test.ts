import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageStateCard, RETRY_LABEL } from "@/components/catalog/page-state-card";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-figma-v4 Task 17 (Figma 67:306, 67:339; design.md 9.3): the v4 card
// of a failed or missing page, shared by the room, FAQ, and catalogue
// failures and by the room not-found view.

const read = (...parts: string[]) => stripComments(readFileSync(path.join(webRoot, ...parts), "utf8"));

describe("PageStateCard (public-figma-v4 Task 17)", () => {
  it("is an alert card with the info circle, the title, the body, a plain retry link to the same URL, and the way back", () => {
    const html = renderToStaticMarkup(
      createElement(PageStateCard, {
        testId: "room-failed",
        alert: true,
        headingLevel: 1,
        title: "Data kamar belum bisa dimuat.",
        body: "Muat ulang halaman ini sebentar lagi.",
        retryHref: "/kamar/CONTOH-01",
        back: { href: "/", label: "Kembali ke katalog" },
      }),
    );
    expect(html).toMatch(/^<section role="alert" data-testid="room-failed" class="[^"]*rounded-\[20px\] bg-surface[^"]*shadow-card/);
    expect(html).toMatch(/rounded-full bg-primary-soft text-primary-strong"><svg[^>]*data-icon="info"/);
    // The old one-line text still reads the same, title and body apart.
    expect(html).toContain("<h1 ");
    expect(html).toMatch(/Data kamar belum bisa dimuat\.<\/h1> <p [^>]*>Muat ulang halaman ini sebentar lagi\.<\/p>/);
    const retry = html.match(/<a [^>]*data-testid="page-state-retry"[^>]*>/)?.[0] ?? "";
    expect(retry).toContain('href="/kamar/CONTOH-01"');
    expect(retry).toMatch(/border-primary bg-surface/);
    expect(retry).toContain("w-full");
    expect(html).toContain(`>${RETRY_LABEL}</a>`);
    const back = html.match(/<a [^>]*data-testid="page-state-back"[^>]*>/)?.[0] ?? "";
    expect(back).toContain('href="/"');
    expect(back).toContain("text-primary-strong underline");
  });

  it("has no retry and no alert role when not asked (not found), and an h2 when asked", () => {
    const html = renderToStaticMarkup(
      createElement(PageStateCard, { testId: "x", headingLevel: 2, title: "Judul.", body: "Isi." }),
    );
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain("page-state-retry");
    expect(html).not.toContain("page-state-back");
    expect(html).toContain("<h2 ");
  });

  it("is used by every failed or missing public view, each retry going to its own URL", () => {
    const room = read("app", "(public)", "kamar", "[code]", "page.tsx");
    expect(room).toMatch(/<PageStateCard\s+testId="room-failed"[\s\S]*?retryHref=\{`\/kamar\/\$\{encodeURIComponent\(code\)\}`\}/);
    const faq = read("app", "(public)", "biaya-dan-aturan", "page.tsx");
    expect(faq).toMatch(/<PageStateCard\s+testId="public-faq-failed"[\s\S]*?retryHref=\{FAQ_PUBLIC_ROUTE\}/);
    const catalog = read("components", "catalog", "catalog-rooms.tsx");
    expect(catalog).toMatch(/<PageStateCard\s+testId="catalog-failed"[\s\S]*?headingLevel=\{2\}[\s\S]*?retryHref=\{retryHref\}/);
    const notFound = read("app", "(public)", "kamar", "[code]", "not-found.tsx");
    expect(notFound).toMatch(/<CatalogHeader context="room" \/>/);
    expect(notFound).toMatch(/<PageStateCard[\s\S]*?title=\{NOT_FOUND_TITLE\}[\s\S]*?body=\{NOT_FOUND_BODY\}/);
    expect(notFound).not.toContain("retryHref");
    // The phone header shows on a failed room page, by CSS alone.
    expect(room).toContain('className="hidden lg:block [body:has([data-testid=room-failed])_&]:block"');
    for (const source of [room, faq, catalog]) expect(source).not.toMatch(/bg-error-bg/);
  });
});
