// Pure promotion helpers for /pengelola/bagikan, /pengelola/poster, and
// /pengelola/poster/label (spec room-promotion R1, R2, R3; PR2, PR3, PR4).
// Plain functions without server or browser dependencies.

import { PRIVATE_BATHROOM_LABEL } from "@/lib/room-filter";
import { formatMonthlyPrice, formatWibDate, shownStatus } from "@/lib/room-format";
import { facilityLabel } from "@/lib/schemas/facilities";
import { appendTrafficSource, type PromotionSource } from "@/lib/traffic-source";
import { publicRoomUrl } from "@/lib/whatsapp";

export const PROMOTION_ROUTES = {
  share: "/pengelola/bagikan",
  poster: "/pengelola/poster",
  labels: "/pengelola/poster/label",
} as const;

export const SHARE_PAGE_TITLE = "Bagikan kamar kosong";
export const EMPTY_SHARE_ROOMS_MESSAGE = "Belum ada kamar tersedia untuk dibagikan";
export const COPY_TEXT_LABEL = "Salin teks";
export const SHARE_TEXT_LABEL = "Bagikan";
export const TEXT_COPIED_MESSAGE = "Teks tersalin. Tempel di grup atau WhatsApp lalu periksa sebelum mengirim.";
export const TEXT_NOT_COPIED_MESSAGE = "Teks belum tersalin. Salin teks di kotak ini secara manual.";
export const SHARE_FAILED_MESSAGE = "Gagal membuka menu bagikan. Gunakan tombol Salin teks.";
export const MANUAL_SEND_NOTE = "Pesan tidak dikirim otomatis. Anda bisa memeriksa atau mengubah teks sebelum mengirim.";
export const SIMULATED_SHARE_WARNING =
  "Daftar ini memuat kamar berlabel Simulasi. Jangan bagikan data simulasi sebagai kamar sungguhan.";

export const POSTER_PAGE_TITLE = "Poster cetak A4";
export const POSTER_HEADLINE = "Cek kamar kosong dan harga terbaru";
export const POSTER_QR_CAPTION = "Pindai QR untuk melihat kamar kosong dan harga terbaru";
export const POSTER_QR_MISSING_NOTE = "QR Code belum bisa dibuat. Buka alamat di bawah ini secara langsung.";
export const POSTER_NO_REAL_ROOMS_NOTE =
  "Keunggulan otomatis muncul setelah ada kamar asli yang terverifikasi.";

export const LABELS_PAGE_TITLE = "Label QR per kamar";
export const EMPTY_VERIFIED_LABELS_MESSAGE = "Belum ada kamar terverifikasi untuk dicetak labelnya.";
export const SELECT_ONE_ROOM_MESSAGE = "Pilih minimal satu kamar untuk dicetak.";
export const SELECT_ALL_ROOMS_LABEL = "Pilih semua";
export const CLEAR_SELECTED_ROOMS_LABEL = "Kosongkan pilihan";
export const PRINT_BUTTON_LABEL = "Cetak / simpan PDF";

export type PromotionRoom = {
  code: string;
  roomType: string;
  monthlyPrice: number | null;
  facilities: readonly string[];
  hasAc: boolean;
  status: string;
  isDataSimulated: boolean;
  isStatusSimulated: boolean;
};

// [turunan PR2] Builds the filtered public catalog URL for available rooms
// from PUBLIC_BASE_URL read on the server, never /pengelola. Optionally tags
// the closed promotion source (`dari=poster` or `dari=bagikan`, spec
// business-indicators R2.1).
export function publicAvailableCatalogUrl(
  publicBaseUrl: string,
  source?: PromotionSource,
): string {
  const base = publicBaseUrl.replace(/\/+$/, "");
  const url = `${base}/?tersedia=1`;
  return source ? appendTrafficSource(url, source) : url;
}

// Builds a public room URL tagged with a closed promotion source (`dari=label`
// or `dari=bagikan`, spec business-indicators R2.1). Canonical room URLs and
// WhatsApp message links remain untagged via `publicRoomUrl`.
export function publicPromotionRoomUrl(
  publicBaseUrl: string,
  code: string,
  source: PromotionSource,
): string {
  return appendTrafficSource(publicRoomUrl(publicBaseUrl, code), source);
}

function compareCodes(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// Filters public rooms (already verified and active) to available status only,
// sorted by room code ascending without mutating the input (R1.2).
// Unconfirmed, occupied, and unknown statuses never match.
export function filterAvailablePromotionRooms<T extends Pick<PromotionRoom, "code" | "status">>(
  rooms: readonly T[],
): T[] {
  return rooms
    .filter((room) => shownStatus(room.status) === "available")
    .sort((a, b) => compareCodes(a.code, b.code));
}

export function isSimulatedPromotionRoom(
  room: Pick<PromotionRoom, "isDataSimulated" | "isStatusSimulated">,
): boolean {
  return room.isDataSimulated || room.isStatusSimulated;
}

export function availableRoomsCountText(count: number): string {
  return `Teks disusun dari ${count} kamar tersedia.`;
}

function roomFeatureLine(room: Pick<PromotionRoom, "hasAc" | "facilities">): string {
  const ac = room.hasAc ? "AC" : "Non-AC";
  const hasPrivateBathroom = room.facilities.includes(PRIVATE_BATHROOM_LABEL);
  return hasPrivateBathroom ? `${ac}, kamar mandi dalam` : ac;
}

// Composes the shareable text for verified, active, available rooms (R1.2 to
// R1.4, R1.10; PR2, PR3). Returns null when no available room exists so the
// screen never offers an empty copyable box (R1.8).
export function buildAvailableRoomsShareText(
  rooms: readonly PromotionRoom[],
  kostName: string,
  publicBaseUrl: string,
  now: Date = new Date(),
): string | null {
  const available = filterAvailablePromotionRooms(rooms);
  if (available.length === 0) return null;

  const dateWib = formatWibDate(now.toISOString());
  const header = dateWib
    ? `Kamar tersedia di ${kostName} (${dateWib})`
    : `Kamar tersedia di ${kostName}`;

  const blocks = available.map((room) => {
    const price = formatMonthlyPrice(room.monthlyPrice);
    const simulated = isSimulatedPromotionRoom(room) ? " [Simulasi]" : "";
    const url = publicPromotionRoomUrl(publicBaseUrl, room.code, "bagikan");
    return `- ${room.code} (${room.roomType}) — ${price}${simulated}\n  ${roomFeatureLine(room)}\n  ${url}`;
  });

  const catalogUrl = publicAvailableCatalogUrl(publicBaseUrl, "bagikan");
  const closing = [
    "Lihat semua kamar tersedia:",
    catalogUrl,
    "",
    "Minat atau mau tanya-tanya? Silakan hubungi pengelola lewat tombol WhatsApp di halaman kamar.",
  ].join("\n");

  return [header, "", ...blocks, "", closing].join("\n");
}

const BED_LABEL = facilityLabel("bed");
const WARDROBE_LABEL = facilityLabel("wardrobe");
const DESK_LABEL = facilityLabel("desk");
const CHAIR_LABEL = facilityLabel("chair");
const WIFI_LABEL = facilityLabel("wifi");

// [turunan PR3, PR4] Derives factual poster highlights exclusively from real
// verified active rooms (!isDataSimulated), with no room counts and no prices
// that could go stale after printing (R2.2, R2.3, R2.5).
export function derivePosterHighlights(rooms: readonly Pick<PromotionRoom, "hasAc" | "facilities" | "isDataSimulated">[]): string[] {
  const realVerified = rooms.filter((room) => !room.isDataSimulated);
  if (realVerified.length === 0) return [];

  const highlights: string[] = [];
  if (realVerified.some((room) => room.hasAc)) {
    highlights.push("Tersedia kamar ber-AC");
  }
  if (realVerified.some((room) => !room.hasAc)) {
    highlights.push("Tersedia pilihan kamar non-AC");
  }
  if (realVerified.some((room) => room.facilities.includes(PRIVATE_BATHROOM_LABEL))) {
    highlights.push("Tersedia kamar mandi dalam");
  }
  if (realVerified.some((room) => room.facilities.includes(WIFI_LABEL))) {
    highlights.push("Tersedia Wi-Fi");
  }
  if (
    realVerified.some(
      (room) => room.facilities.includes(BED_LABEL) && room.facilities.includes(WARDROBE_LABEL),
    )
  ) {
    highlights.push("Kamar dilengkapi kasur dan lemari");
  }
  if (
    realVerified.some(
      (room) => room.facilities.includes(DESK_LABEL) && room.facilities.includes(CHAIR_LABEL),
    )
  ) {
    highlights.push("Tersedia meja belajar dan kursi");
  }
  return highlights;
}
