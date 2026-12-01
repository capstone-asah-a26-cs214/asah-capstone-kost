import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskManagerLink } from "@/components/catalog/ask-manager-link";
import { MESSAGE_EDITABLE_NOTE, WhatsappBar } from "@/components/catalog/whatsapp-bar";
import {
  WHATSAPP_BUTTON_LABEL,
  WHATSAPP_BUTTON_MOBILE_LABEL,
  WHATSAPP_CLICKS_PATH,
} from "@/components/catalog/whatsapp-button";
import { generalMessage, WHATSAPP_MISSING_NOTE, whatsappRoomUrl } from "@/lib/whatsapp";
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

// public-catalog task 10 & task 15: the WhatsApp button and bar of a room page
// (R3.1 to R3.6, R3.10; C12, C24; project-foundation 15.12 to 15.14).
describe("WhatsappBar and WhatsappButton (R3)", () => {
  const TEST_BASE_URL = "https://kost.example.test";
  const room = { code: "UJI-W1", roomType: "Standar" };
  const renderBar = (whatsappNumber: string | null) =>
    renderToStaticMarkup(createElement(WhatsappBar, { whatsappNumber, kostName: KOST, room, publicBaseUrl: TEST_BASE_URL }));

  it("is a plain link to wa.me with the room message, opened in a new tab, and the editable note", () => {
    const html = renderBar(TEST_NUMBER);
    const expectedUrl = whatsappRoomUrl(TEST_NUMBER, KOST, room, TEST_BASE_URL)!;
    expect(expectedUrl).toContain(`%0A${encodeURIComponent(`${TEST_BASE_URL}/kamar/${room.code}`)}`);
    expect(html).toContain(`href="${expectedUrl}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(WHATSAPP_BUTTON_LABEL);
    expect(html).toContain(WHATSAPP_BUTTON_MOBILE_LABEL);
    expect(html).toContain(MESSAGE_EDITABLE_NOTE);
    expect(html).not.toContain(WHATSAPP_MISSING_NOTE);
  });

  it("shows only the note of C7 when there is no number (R3.6)", () => {
    for (const number of [null, "", "tanpa angka"]) {
      const html = renderBar(number);
      expect(html).not.toContain("<a ");
      expect(html).toContain(WHATSAPP_MISSING_NOTE);
      expect(html).not.toContain(MESSAGE_EDITABLE_NOTE);
    }
  });

  it("is sticky at the bottom, never fixed, so it covers no content at the end (C12)", () => {
    const bar = source("whatsapp-bar.tsx");
    expect(bar).toMatch(/\bsticky\b/);
    expect(bar).toMatch(/\bbottom-0\b/);
    expect(bar).not.toMatch(/\bfixed\b/);
  });

  it("sends the beacon inside try and never prevents the link (R3.4, R3.5, CP4)", () => {
    const button = source("whatsapp-button.tsx");
    expect(button).not.toMatch(/preventDefault|stopPropagation|await|fetch\(/);
    expect(button).toMatch(
      /try\s*\{[\s\S]*navigator\.sendBeacon\?\.\(\s*WHATSAPP_CLICKS_PATH,\s*JSON\.stringify\(\{\s*room_code:\s*roomCode,\s*source\s*\}\),\s*\)/,
    );
    expect(WHATSAPP_CLICKS_PATH).toBe("/api/whatsapp-clicks");
  });
});
