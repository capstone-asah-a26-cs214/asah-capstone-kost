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

// [turunan] Wording of the simulation labels on the page and in the preview.
export const SIMULATED_DATA_LABEL = "Data simulasi, bukan data Kost Umik Susi.";
export const SIMULATED_STATUS_LABEL = "Status hunian simulasi.";
