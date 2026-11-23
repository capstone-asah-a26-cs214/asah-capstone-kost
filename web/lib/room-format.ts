// Display text for room facts, shared by the room page and its link preview.
// Plain functions without server or browser dependencies.

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(amount)}`;
}

export function formatMonthlyPrice(price: number | null): string {
  return price === null ? "Harga belum tersedia" : `${formatRupiah(price)} per bulan`;
}

export const HOUSE_LABELS = {
  front: "Rumah depan",
  back: "Rumah belakang",
} as const;

// The alternative text of a room photo (room-management R7.10): its own
// text when it has one, or "Foto kamar {kode}". The one place that writes
// the default text; the room page, the link preview, the manager's pages,
// and the chatbot when it needs one all call this.
export function photoAltText(code: string, altText: string | null): string {
  return altText ? altText : `Foto kamar ${code}`;
}

// Labels of the three statuses (room-management R4.1). "Belum terkonfirmasi"
// never reads or looks like "Tersedia" (R1.4, R4.5).
export const ROOM_STATUS_LABELS = {
  available: "Tersedia",
  occupied: "Terisi",
  unconfirmed: "Belum terkonfirmasi",
} as const;

// Who a room's data or status came from (R3.7, R4.4).
export const SOURCE_LABELS = {
  manager: "Pengelola",
  interview: "Wawancara tim",
  simulated: "Simulasi",
} as const;

export const VERIFICATION_LABELS = {
  draft: "Draf",
  verified: "Terverifikasi",
} as const;

// The panel's text for a price that is not filled in yet (R1.2).
export const PRICE_NOT_FILLED_LABEL = "Harga belum diisi";

const WIB_FORMAT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

// A stored moment as WIB date and time, for example
// "1 Januari 2026 pukul 07.00 WIB", or null when there is none.
export function formatWibDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : `${WIB_FORMAT.format(time)} WIB`;
}

// [turunan] Wording of the simulation labels on the page and in the preview.
export const SIMULATED_DATA_LABEL = "Data simulasi, bukan data Kost Umik Susi.";
export const SIMULATED_STATUS_LABEL = "Status hunian simulasi.";
