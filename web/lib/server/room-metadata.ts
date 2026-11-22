import "server-only";

import type { Metadata } from "next";
import { formatMonthlyPrice, HOUSE_LABELS, photoAltText, SIMULATED_DATA_LABEL } from "@/lib/room-format";
import type { PublicRoom } from "./rooms";
import { KOST_NAME } from "./site";

// Metadata of /kamar/{code}: what a shared link shows in WhatsApp and other
// apps (requirement 18). Plain functions of the room and the public base URL,
// so they can be tested without rendering a page.
//
// - Title: code and room type, followed by the kost name (18.1, 18.11).
// - Description: the monthly price first, then room facts. Never the
//   occupancy status, which changes faster than apps refresh their saved
//   previews (18.2). Simulated data is said to be simulated (18.4).
// - Image: og.jpg of the first photo, or the fallback image (18.3).
// - Every URL starts with PUBLIC_BASE_URL and points to a public path (18.8).

export const PREVIEW_IMAGE_WIDTH = 1200;
export const PREVIEW_IMAGE_HEIGHT = 630;

// The fallback preview image, app/opengraph-image.tsx.
export const FALLBACK_PREVIEW_IMAGE_PATH = "/opengraph-image";

// [turunan] Said when only the occupancy status is simulated, without naming
// the status itself (18.2, 18.4).
export const PARTLY_SIMULATED_LABEL = "Sebagian data kamar ini simulasi.";

type Room = Pick<
  PublicRoom,
  | "code"
  | "roomType"
  | "monthlyPrice"
  | "facilities"
  | "houseLocation"
  | "hasAc"
  | "photos"
  | "isDataSimulated"
  | "isStatusSimulated"
>;

export function roomPageUrl(baseUrl: string, code: string): string {
  return `${baseUrl}/kamar/${encodeURIComponent(code)}`;
}

export function roomPreviewImageUrl(baseUrl: string, room: Pick<Room, "code" | "photos">): string {
  const [cover] = room.photos;
  if (!cover) return `${baseUrl}${FALLBACK_PREVIEW_IMAGE_PATH}`;
  return `${baseUrl}/foto/${encodeURIComponent(room.code)}/${encodeURIComponent(cover.id)}/og.jpg`;
}

// [turunan] Wording of the title.
export function roomTitle(room: Pick<Room, "code" | "roomType">): string {
  return `Kamar ${room.code} (${room.roomType}) | ${KOST_NAME}`;
}

// [turunan] Wording of the description.
export function roomDescription(room: Room): string {
  const parts = [`${formatMonthlyPrice(room.monthlyPrice)}.`];
  const facts = [
    `Tipe ${room.roomType}`,
    HOUSE_LABELS[room.houseLocation].toLowerCase(),
    room.hasAc ? "ber-AC" : "tanpa AC",
  ];
  parts.push(`${facts.join(", ")}.`);
  if (room.facilities.length > 0) parts.push(`Fasilitas: ${room.facilities.join(", ")}.`);
  if (room.isDataSimulated) parts.push(SIMULATED_DATA_LABEL);
  else if (room.isStatusSimulated) parts.push(PARTLY_SIMULATED_LABEL);
  return parts.join(" ");
}

export function buildRoomMetadata(baseUrl: string, room: Room): Metadata {
  const title = roomTitle(room);
  const description = roomDescription(room);
  const url = roomPageUrl(baseUrl, room.code);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: KOST_NAME,
      locale: "id_ID",
      url,
      title,
      description,
      images: [
        {
          url: roomPreviewImageUrl(baseUrl, room),
          width: PREVIEW_IMAGE_WIDTH,
          height: PREVIEW_IMAGE_HEIGHT,
          // The cover's own text, or the default text (room-management R7.10).
          alt: photoAltText(room.code, room.photos[0]?.altText ?? null),
        },
      ],
    },
  };
}
