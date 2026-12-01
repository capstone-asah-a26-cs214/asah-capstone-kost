import { qrCodeSvg } from "@/lib/server/qr-code";

// The QR Code of a public page (public-catalog R4.3, R4.5; C8): a data URI,
// so the image loads nothing from outside and can be saved or printed. When
// the library fails, nothing is rendered and the text link stays (design
// "QR Code").

export const QR_CODE_SIZE_PX = 192;
export const QR_CODE_CAPTION = "Pindai untuk membuka halaman ini";

export function qrCodeAlt(url: string): string {
  return `QR Code untuk ${url}`;
}

export function QrCode({
  url,
  imageClassName,
  figureClassName,
}: {
  url: string;
  imageClassName?: string;
  figureClassName?: string;
}) {
  const svg = qrCodeSvg(url);
  if (svg === null) return null;
  const src = `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  return (
    <figure className={`flex flex-col items-start gap-2${figureClassName ? ` ${figureClassName}` : ""}`}>
      {/* A data URI needs no image optimisation (next/image would only pass it through). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        width={QR_CODE_SIZE_PX}
        height={QR_CODE_SIZE_PX}
        alt={qrCodeAlt(url)}
        className={imageClassName}
      />
      <figcaption className="text-sm">{QR_CODE_CAPTION}</figcaption>
    </figure>
  );
}
