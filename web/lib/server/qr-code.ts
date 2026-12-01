import "server-only";

import qrcode from "qrcode-generator";

// QR Code of a public URL, made on the server (public-catalog R4.3, R4.5).
// [turunan C8] Error correction M and a quiet zone of 4 modules, as SVG.
// [turunan C9] Made on every request, without a cache: for about 20 rooms the
// cost is small, and the code always follows the URL it is given.

const ERROR_CORRECTION = "M";
const CELL_SIZE = 4;
const QUIET_ZONE_MODULES = 4;

// Raised by the library when the text does not fit a QR Code. Any failure
// gives null, so the page leaves the code out and keeps the text link.
export function qrCodeSvg(url: string): string | null {
  try {
    const code = qrcode(0, ERROR_CORRECTION);
    code.addData(url, "Byte");
    code.make();
    return code.createSvgTag({ cellSize: CELL_SIZE, margin: CELL_SIZE * QUIET_ZONE_MODULES, scalable: true });
  } catch {
    return null;
  }
}

// [turunan PR6] Base64 SVG data URI built on the server so poster and label
// screens never ship qrcode-generator to the browser bundle.
export function qrCodeDataUri(url: string): string | null {
  const svg = qrCodeSvg(url);
  if (svg === null) return null;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
