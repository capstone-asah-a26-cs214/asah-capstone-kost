import "server-only";

import { roomSize } from "@/lib/room-size";
import { shownStatus } from "@/lib/room-format";
import type { PublicRoom } from "./rooms";

// schema.org structured data for search engines (spec catalog-reach R7;
// design 8). Built on the server from allow-listed fields only: no tenant
// data, no manager data, no data sources, no phone number, coordinates, or
// map link (R7.4, CR6).

const SCHEMA_CONTEXT = "https://schema.org";

// Characters written as \u escapes inside the script element (R7.3).
// JSON.stringify alone would let "</script>" in an address or a room name
// close the element; <, >, and & are escaped, and JSON parsers read the
// escapes back as the same characters. U+2028 and U+2029 are escaped too,
// since older script parsers treat them as line ends. Built from char codes
// so this source holds no invisible characters.
const ESCAPED_CHAR_CODES = [0x3c, 0x3e, 0x26, 0x2028, 0x2029];

function unicodeEscape(code: number): string {
  return `\\u${code.toString(16).padStart(4, "0")}`;
}

export function serializeJsonLd(value: unknown): string {
  let text = JSON.stringify(value);
  for (const code of ESCAPED_CHAR_CODES) {
    text = text.split(String.fromCharCode(code)).join(unicodeEscape(code));
  }
  return text;
}

export type HomeJsonLdInput = { baseUrl: string; name: string; address: string; city: string };

// The home page as a lodging business (R7.1). The address is KOST_ADDRESS,
// read by the caller at request time.
export function homeJsonLd({ baseUrl, name, address, city }: HomeJsonLdInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "LodgingBusiness",
    name,
    url: `${baseUrl}/`,
    address: {
      "@type": "PostalAddress",
      streetAddress: address,
      addressLocality: city,
      addressCountry: "ID",
    },
  };
}

const AVAILABILITY = {
  available: `${SCHEMA_CONTEXT}/InStock`,
  occupied: `${SCHEMA_CONTEXT}/OutOfStock`,
} as const;

// One room as a product and a room [turunan CR7]: `offers` belongs to
// Product and `floorSize` to Room. Availability (R7.2): InStock for an
// available room, OutOfStock for an occupied one with availabilityStarts
// when a date is in effect, and none for an unconfirmed room or a simulated
// status, which is never presented as available.
export function roomJsonLd(room: PublicRoom, baseUrl: string) {
  const url = `${baseUrl}/kamar/${encodeURIComponent(room.code)}`;
  const name = room.name ? `Kamar ${room.code} · ${room.name}` : `Kamar ${room.code} · ${room.roomType}`;
  const [cover] = room.photos;
  const size = roomSize(room.roomLengthM, room.roomWidthM);
  const status = shownStatus(room.status);

  const offer: Record<string, unknown> = { "@type": "Offer", url, priceCurrency: "IDR" };
  if (room.monthlyPrice !== null) {
    offer.price = room.monthlyPrice;
    offer.priceSpecification = {
      "@type": "UnitPriceSpecification",
      price: room.monthlyPrice,
      priceCurrency: "IDR",
      unitCode: "MON",
      referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
    };
  }
  if (!room.isStatusSimulated && (status === "available" || status === "occupied")) {
    offer.availability = AVAILABILITY[status];
    if (status === "occupied" && room.availableFrom !== null) offer.availabilityStarts = room.availableFrom;
  }

  const data: Record<string, unknown> = {
    "@context": SCHEMA_CONTEXT,
    "@type": ["Product", "Room"],
    name,
    url,
  };
  // [turunan CR10] The large cover photo as a full URL; none without photos.
  if (cover) data.image = `${baseUrl}/foto/${encodeURIComponent(room.code)}/${encodeURIComponent(cover.id)}/large.webp`;
  if (size) {
    data.floorSize = { "@type": "QuantitativeValue", value: size.areaM2, unitCode: "MTK" };
  }
  data.offers = offer;
  return data;
}
