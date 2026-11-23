import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import qrcode from "qrcode-generator";
import { afterEach, describe, expect, it, vi } from "vitest";
import { qrCodeSvg } from "@/lib/server/qr-code";
import { QR_CODE_CAPTION, QrCode } from "@/components/catalog/qr-code";

// public-catalog task 4: the QR Code on the server (R4.3, R4.5; C8, C9). The
// URLs are test hosts, never the real PUBLIC_BASE_URL. Scanning a printed
// code stays [nyata] R4.8.

const ROOM_URL = "https://kost-uji.example.test/kamar/B-07";
const CATALOG_URL = "https://kost-uji.example.test/";

function libraryOutput(url: string): string {
  const code = qrcode(0, "M");
  code.addData(url, "Byte");
  code.make();
  return code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
}

afterEach(() => {
  vi.doUnmock("qrcode-generator");
  vi.resetModules();
});

describe("qrCodeSvg (R4.3, R4.5; C8)", () => {
  it("is the library's SVG for exactly that URL, with error correction M and a quiet zone of 4 modules", () => {
    expect(qrCodeSvg(ROOM_URL)).toBe(libraryOutput(ROOM_URL));
  });

  it("has a quiet zone of 4 modules around the code", () => {
    const code = qrcode(0, "M");
    code.addData(ROOM_URL, "Byte");
    code.make();
    const size = (code.getModuleCount() + 2 * 4) * 4;
    const svg = qrCodeSvg(ROOM_URL)!;
    expect(svg).toContain(`viewBox="0 0 ${size} ${size}"`);
    // The first dark module sits after 4 empty modules (16 units) on both axes.
    expect(svg).toMatch(/<path d="M16,16l/);
  });

  it("gives different codes for different URLs", () => {
    expect(qrCodeSvg(ROOM_URL)).not.toBe(qrCodeSvg(CATALOG_URL));
    expect(qrCodeSvg(CATALOG_URL)).toBe(libraryOutput(CATALOG_URL));
  });

  it("is made again on every call, with the same result for the same URL (C9)", () => {
    expect(qrCodeSvg(ROOM_URL)).toBe(qrCodeSvg(ROOM_URL));
  });

  it("gives null when the library fails", async () => {
    vi.doMock("qrcode-generator", () => ({
      default: () => {
        throw new Error("code length overflow");
      },
    }));
    vi.resetModules();
    const { qrCodeSvg: failing } = await import("@/lib/server/qr-code");
    expect(failing(ROOM_URL)).toBeNull();
  });
});

describe("QrCode (R4.3, R4.5)", () => {
  it("renders the SVG as a 192 x 192 data URI with its alt text and caption", () => {
    const html = renderToStaticMarkup(createElement(QrCode, { url: ROOM_URL }));
    const src = html.match(/src="data:image\/svg\+xml;base64,([^"]+)"/)?.[1];
    expect(src).toBeDefined();
    expect(Buffer.from(src!, "base64").toString("utf8")).toBe(qrCodeSvg(ROOM_URL));
    expect(html).toContain('width="192"');
    expect(html).toContain('height="192"');
    expect(html).toContain(`alt="QR Code untuk ${ROOM_URL}"`);
    expect(html).toContain(QR_CODE_CAPTION);
    expect(html).not.toMatch(/https?:\/\/(?!kost-uji\.example\.test)/);
  });

  it("renders nothing when the library fails", async () => {
    vi.doMock("qrcode-generator", () => ({
      default: () => {
        throw new Error("code length overflow");
      },
    }));
    vi.resetModules();
    const { QrCode: Failing } = await import("@/components/catalog/qr-code");
    expect(renderToStaticMarkup(createElement(Failing, { url: ROOM_URL }))).toBe("");
  });
});
