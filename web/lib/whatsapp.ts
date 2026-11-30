// WhatsApp links of the public pages (public-catalog R3). Plain functions
// without server or browser dependencies.
//
// A link only opens a chat with a message the visitor can still edit; nothing
// is ever sent from kost-web (R3.3). The kost name is passed in by the page,
// from KOST_NAME in lib/server/site.ts, so the message and the page title use
// the same constant (R3.2).

export type WhatsappRoom = { code: string; roomType: string };

// [turunan C24] Builds the room's public URL from PUBLIC_BASE_URL read on the
// server, always under /kamar/{encoded-code} and never /pengelola (R3.2).
export function publicRoomUrl(publicBaseUrl: string, code: string): string {
  const base = publicBaseUrl.replace(/\/+$/, "");
  return `${base}/kamar/${encodeURIComponent(code)}`;
}

// [asumsi] Wording of both messages until the UMKM confirms it (R3.2, R3.9).
// The room message holds the kost name, the code, the type, and on the last
// line the public room URL from PUBLIC_BASE_URL, and nothing else (CP5).
export function roomMessage(kostName: string, room: WhatsappRoom, publicBaseUrl: string): string {
  const roomUrl = publicRoomUrl(publicBaseUrl, room.code);
  return `Halo, saya ingin bertanya tentang kamar ${room.code} (${room.roomType}) di ${kostName}. Apakah kamar ini masih tersedia?\n${roomUrl}`;
}

export function generalMessage(kostName: string): string {
  return `Halo, saya ingin bertanya tentang kamar di ${kostName}.`;
}

// [turunan C6] Only the digits of WHATSAPP_NUMBER are used; a value without
// digits counts as empty. The prefix is not changed: a number that does not
// start with 62 is a configuration check of gcp-deployment, not a rewrite.
export function whatsappDigits(number: string | null): string | null {
  if (number === null) return null;
  const digits = number.replace(/\D/g, "");
  return digits === "" ? null : digits;
}

function chatUrl(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// The room page's button (R3.1), or null when there is no number, so the page
// shows the note instead (R3.6, C7).
export function whatsappRoomUrl(
  number: string | null,
  kostName: string,
  room: WhatsappRoom,
  publicBaseUrl: string,
): string | null {
  const digits = whatsappDigits(number);
  return digits === null ? null : chatUrl(digits, roomMessage(kostName, room, publicBaseUrl));
}

// The catalogue's "Tanya pengelola" link (R3.9), or null as above.
export function whatsappGeneralUrl(number: string | null, kostName: string): string | null {
  const digits = whatsappDigits(number);
  return digits === null ? null : chatUrl(digits, generalMessage(kostName));
}

// [turunan C7] Shown instead of the button and the link when there is no
// number (R3.6, R3.9).
export const WHATSAPP_MISSING_NOTE = "Kontak WhatsApp pengelola belum tersedia.";
