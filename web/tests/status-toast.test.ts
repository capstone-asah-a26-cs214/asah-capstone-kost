import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  CLOSE_NOTICE_LABEL,
  SIGN_IN_AGAIN_LABEL,
  SIGN_IN_AGAIN_PATH,
  StatusToast,
  UNDO_LABEL,
} from "@/components/panel/status-toast";

// panel-figma-v4 Task 3 (R11.4–R11.8, R3.5, R4.6; design.md 6 and 7): the
// notice after a status change. Not mounted on a page yet (Task 6).

const render = (props: Parameters<typeof StatusToast>[0]) => renderToStaticMarkup(createElement(StatusToast, props));
const noop = () => undefined;

describe("StatusToast", () => {
  it("keeps an empty polite live region on the page when there is no notice, so later notices are announced", () => {
    const html = render({ notice: null, onClose: noop });
    expect(html).toMatch(/<div[^>]*aria-live="polite"[^>]*>\s*<\/div>/);
    expect(html).not.toContain(UNDO_LABEL);
  });

  it("shows a success notice on navy with white text, an 'Urungkan' button with a yellow edge, and a close button", () => {
    const html = render({
      notice: { kind: "success", message: "Status CONTOH-01 menjadi Terisi." },
      onUndo: noop,
      onClose: noop,
    });
    expect(html).toMatch(/aria-live="polite"/);
    expect(html).toContain("Status CONTOH-01 menjadi Terisi.");
    expect(html).toMatch(/class="[^"]*bg-navy[^"]*text-surface/);
    expect(html).toMatch(/class="[^"]*on-navy/);
    expect(html).not.toMatch(/role="alert"/);
    const undo = html.match(/<button[^>]*>[^<]*Urungkan<\/button>/)?.[0] ?? "";
    expect(undo).toMatch(/\bmin-h-11\b/);
    expect(undo).toMatch(/\bborder-accent\b/);
    expect(undo).toMatch(/\btext-accent\b/);
    expect(html).toMatch(new RegExp(`<button[^>]*aria-label="${CLOSE_NOTICE_LABEL}"[^>]*class="[^"]*\\bh-11\\b[^"]*\\bw-11\\b`));
  });

  it("puts an error inside role=alert, and offers 'Urungkan' only when a handler is given", () => {
    const failed = render({ notice: { kind: "error", message: "Status belum tersimpan. Coba lagi." }, onClose: noop });
    expect(failed).toMatch(/role="alert"[^>]*>[\s\S]*Status belum tersimpan\. Coba lagi\./);
    expect(failed).not.toContain(UNDO_LABEL);
    // "Urungkan" failed: the message is an alert and "Urungkan" stays (design.md 7.3).
    const undoFailed = render({
      notice: { kind: "error", message: "Status belum dikembalikan. Coba lagi." },
      onUndo: noop,
      onClose: noop,
    });
    expect(undoFailed).toMatch(/role="alert"/);
    expect(undoFailed).toContain(UNDO_LABEL);
  });

  it("disables 'Urungkan' while it runs", () => {
    const html = render({ notice: { kind: "success", message: "Status CONTOH-01 menjadi Terisi." }, onUndo: noop, onClose: noop, undoPending: true });
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>[^<]*Urungkan<\/button>/);
  });

  it("links to the sign-in page, 44 px tall, when the session ended (R11.12, PF23)", () => {
    const html = render({
      notice: { kind: "error", message: "Sesi pengelola tidak sah atau sudah berakhir. Silakan masuk lagi.", signIn: true },
      onClose: noop,
    });
    const link = html.match(/<a[^>]*>[^<]*Masuk lagi<\/a>/)?.[0] ?? "";
    expect(link).toContain(`href="${SIGN_IN_AGAIN_PATH}"`);
    expect(link).toMatch(/\bmin-h-11\b/);
    expect(html).toMatch(/role="alert"/);
    expect(html).not.toContain(UNDO_LABEL);
    expect(render({ notice: { kind: "error", message: "Gagal." }, onClose: noop })).not.toContain(SIGN_IN_AGAIN_LABEL);
  });

  it("uses text of 12 px or larger", () => {
    const html = render({ notice: { kind: "success", message: "Status CONTOH-01 menjadi Terisi." }, onUndo: noop, onClose: noop });
    for (const [, size] of html.matchAll(/text-\[(\d+)px\]/g)) expect(Number(size)).toBeGreaterThanOrEqual(12);
  });
});
