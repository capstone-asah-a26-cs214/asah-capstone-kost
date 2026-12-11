import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AskManagerLink } from "@/components/catalog/ask-manager-link";
import { RoomGallery } from "@/components/catalog/room-gallery";
import { WhatsappBar } from "@/components/catalog/whatsapp-bar";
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

  // public-figma-v4 Task 10 replaced "is outlined from 1024 px in the
  // catalogue only (public-redesign R2.2a)": the ask block of / is gone, so
  // the FAQ page is the one user and the catalogue variant is removed.
  // public-figma-v4 Task 15 (Figma 66:283; design.md 9.2 (f)) replaced "the
  // accent fill" (bg-accent, border-ink, text-ink) with the blue Biru button.
  it("keeps one look, the blue Biru button, used by the FAQ page only", () => {
    const html =
      renderToStaticMarkup(createElement(AskManagerLink, { whatsappNumber: TEST_NUMBER, kostName: KOST })).match(
        /class="([^"]+)"/,
      )?.[1] ?? "";
    for (const name of ["bg-primary", "text-surface", "min-h-12"]) expect(html.split(" "), name).toContain(name);
    expect(html.split(" ")).not.toContain("bg-accent");
    expect(html).not.toContain("lg:bg-surface");
    // No catalogue variant prop is back; the shared button helper's own
    // `variant` argument is allowed since Task 15.
    expect(source("ask-manager-link.tsx")).not.toMatch(/variant\?:|"catalog"|CATALOG_CLASS/);
    expect(source("catalog-contact.tsx")).not.toContain("<AskManagerLink");
    expect(source("public-faq-view.tsx")).toContain("<AskManagerLink whatsappNumber={site.whatsappNumber} kostName={site.name} />");
  });
});

// public-catalog task 10, 15 & 16: the WhatsApp button and bar of a room page
// (R3.1 to R3.6; C12, C24; project-foundation 15.12 to 15.14). R3.10 was
// revoked on 3 December 2026: the editable-message note is never rendered.
const REVOKED_EDITABLE_NOTE = "Pesan bisa diubah sebelum dikirim.";

describe("WhatsappBar and WhatsappButton (R3)", () => {
  const TEST_BASE_URL = "https://kost.example.test";
  const room = { code: "UJI-W1", roomType: "Standar" };
  const renderBar = (whatsappNumber: string | null) =>
    renderToStaticMarkup(createElement(WhatsappBar, { whatsappNumber, kostName: KOST, room, publicBaseUrl: TEST_BASE_URL }));

  it("is a plain link to wa.me with the room message, opened in a new tab, without the revoked editable note", () => {
    const html = renderBar(TEST_NUMBER);
    const expectedUrl = whatsappRoomUrl(TEST_NUMBER, KOST, room, TEST_BASE_URL)!;
    expect(expectedUrl).toContain(`%0A${encodeURIComponent(`${TEST_BASE_URL}/kamar/${room.code}`)}`);
    expect(html).toContain(`href="${expectedUrl}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(WHATSAPP_BUTTON_LABEL);
    // public-figma-v4 Task 11: below 768 px only "WhatsApp" shows; the name
    // keeps the whole phone label through a screen-reader prefix.
    expect(html.replace(/<[^>]+>/g, "")).toContain(WHATSAPP_BUTTON_MOBILE_LABEL);
    expect(html).toContain('<span class="sr-only">Tanya lewat </span>WhatsApp');
    expect(html).not.toContain(REVOKED_EDITABLE_NOTE);
    expect(html).not.toContain('data-testid="message-editable"');
    expect(html).not.toContain(WHATSAPP_MISSING_NOTE);
  });

  it("shows only the note of C7 when there is no number (R3.6)", () => {
    for (const number of [null, "", "tanpa angka"]) {
      const html = renderBar(number);
      expect(html).not.toContain("<a ");
      expect(html).toContain(WHATSAPP_MISSING_NOTE);
      expect(html).not.toContain(REVOKED_EDITABLE_NOTE);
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

// public-catalog task 16 & responsive-public task 15 (C11, R3.3; repo owner,
// 3 December 2026): the phone dots sit on the photo inside a dark pill, each
// with a 24 x 44 px tap area, and neither dots nor counter show for one photo.
describe("RoomGallery dots on the photo (C11, responsive-public R3.3)", () => {
  const photosOf = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ id: `foto${index + 1}`, altText: null, width: 1280, height: 960 }));
  const renderGallery = (count: number) =>
    renderToStaticMarkup(createElement(RoomGallery, { code: "UJI-G1", photos: photosOf(count) }));
  const dotTags = (html: string) => html.match(/<a [^>]*data-testid="gallery-dot"[^>]*>/g) ?? [];

  it("gives 8 photos (MAX_PHOTOS_PER_ROOM) 8 dots of 24 x 44 px with a label, inside the photo box", () => {
    const html = renderGallery(8);
    const dots = dotTags(html);
    expect(dots).toHaveLength(8);
    dots.forEach((tag, index) => {
      expect(tag).toMatch(/\bh-11\b/);
      expect(tag).toMatch(/\bw-6\b/);
      expect(tag).toContain(`aria-label="Foto ${index + 1} dari 8"`);
      expect(tag).toContain(`href="#foto-${index + 1}"`);
    });
    // The dot list is absolutely placed in the same relative box as the photo
    // row, bottom centre, on a dark translucent pill, with no gap between dots.
    const list = html.match(/<ul [^>]*data-testid="gallery-dots"[^>]*>/)?.[0] ?? "";
    expect(list).toMatch(/\babsolute\b/);
    // public-figma-v4 Task 11: 40 px up, above the sheet that overlaps the photo.
    expect(list).toMatch(/\bbottom-10\b/);
    expect(list).toMatch(/\bleft-1\/2\b/);
    expect(list).toMatch(/\bbg-black\/45\b/);
    // public-figma-v4 Task 16 (Figma 74:730): the dots and the edge-to-edge
    // gallery stay up to 1023 px (were hidden and inset from 768 px).
    expect(list).toMatch(/\blg:hidden\b/);
    expect(list).not.toMatch(/\bmd:hidden\b/);
    expect(list).not.toMatch(/\bgap-/);
    const relativeBox = html.indexOf('class="relative -mx-5 md:-mx-6 lg:mx-0"');
    expect(relativeBox).toBeGreaterThanOrEqual(0);
    expect(html.indexOf('data-testid="gallery"')).toBeGreaterThan(relativeBox);
    expect(html.indexOf('data-testid="gallery-dots"')).toBeGreaterThan(html.indexOf('data-testid="gallery"'));
    expect(html.indexOf('data-testid="gallery-dots"')).toBeLessThan(html.indexOf('data-testid="gallery-thumbs"'));
    expect(html.match(/data-testid="photo-counter"/g) ?? []).toHaveLength(8);
  });

  it("shows no counter, dots, or thumbnails for one photo", () => {
    const html = renderGallery(1);
    expect(html).toContain('data-testid="gallery-photo"');
    expect(html).not.toContain('data-testid="photo-counter"');
    expect(html).not.toContain('data-testid="gallery-dots"');
    expect(html).not.toContain('data-testid="gallery-dot"');
    expect(html).not.toContain('data-testid="gallery-thumbs"');
  });
});
