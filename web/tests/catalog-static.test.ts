import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskManagerLink } from "@/components/catalog/ask-manager-link";
import { generalMessage, WHATSAPP_MISSING_NOTE } from "@/lib/whatsapp";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// public-catalog task 8: the catalogue's general "Tanya pengelola" link
// (R3.6, R3.9; C7). The number is a labelled test value.

const TEST_NUMBER = "620000000000";
const KOST = "Kost Umik Susi";
const source = (file: string) => stripComments(readFileSync(path.join(webRoot, "components", "catalog", file), "utf8"));
const render = (whatsappNumber: string | null) =>
  renderToStaticMarkup(createElement(AskManagerLink, { whatsappNumber, kostName: KOST }));

describe("AskManagerLink (R3.9)", () => {
  it("is a plain link to wa.me with the general message, opened in a new tab", () => {
    const html = render(TEST_NUMBER);
    expect(html).toContain(`href="https://wa.me/${TEST_NUMBER}?text=${encodeURIComponent(generalMessage(KOST))}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain(">Tanya pengelola</a>");
    expect(html).not.toContain("onClick");
  });

  it("shows the note instead of a link when there is no number (R3.6, C7)", () => {
    for (const number of [null, "", "tanpa angka"]) {
      const html = render(number);
      expect(html).not.toContain("<a ");
      expect(html).toContain(WHATSAPP_MISSING_NOTE);
    }
  });

  it("sends no beacon and makes no request, so it is never counted as a click", () => {
    expect(source("ask-manager-link.tsx")).not.toMatch(/sendBeacon|fetch\(|whatsapp-clicks|"use client"/);
  });
});
