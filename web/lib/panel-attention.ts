import { formatAvailableFrom } from "@/lib/available-from";
import type { OpenMaintenanceSummary } from "@/lib/maintenance-summary";
import { completenessReasonText } from "@/lib/room-completeness";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import { FAQ_PANEL_ROUTE, type AdminFaqEntry } from "@/lib/schemas/faq";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";
import { maintenanceFilterHref, OPEN_STATUS_FILTER } from "@/lib/schemas/maintenance-log";
import type { DashboardSummary } from "@/lib/server/room-dashboard";
import type { Settled } from "@/lib/settled";

// panel-figma-v4 R8 (K7, Q3; [turunan PF17, PF19]): the items of the
// "Perlu perhatian" card of the dashboard, in the fixed order of K7, each a
// link to the page that fixes it. A plain function over the room summary of
// the one room read and the extra reads; an extra read that failed gives an
// item that says so, in its place, never a 0 and never a silent gap (R8.7).
// It changes nothing: a passed availableFrom never changes a status (R8.9).

export const ATTENTION_TITLE = "Perlu perhatian";
export const ATTENTION_NONE_TEXT = "Tidak ada yang perlu diperhatikan.";
export const ATTENTION_DETAILS_LABEL = "Lihat rincian";
export const SIMULATED_LABEL = "Simulasi";
export const DRAFT_LABEL = "draf";
export const DRAFT_COMPLETE_TEXT = "Belum tampil di katalog sampai diverifikasi.";
export const OFFICIAL_DATE_MISSING_TEXT = "Tanggal mulai data resmi belum diisi";
export const MAINTENANCE_FAILED_TEXT = "Catatan perawatan belum bisa dimuat.";
export const FAQ_FAILED_TEXT = "Entri FAQ belum bisa dimuat.";
export const PROFILE_FAILED_TEXT = "Profil kost belum bisa dimuat.";

const ROOMS_ROUTE = "/pengelola/kamar";
const roomEditHref = (code: string) => `${ROOMS_ROUTE}/${encodeURIComponent(code)}`;

export const expiredDateText = (code: string, availableFrom: string) =>
  `Kamar ${code}: tanggal ${formatAvailableFrom(availableFrom)} sudah lewat`;
export const openMaintenanceText = (count: number) => `${count} catatan perawatan belum selesai`;
export const roomsToFinishText = (count: number) => `${count} kamar draf atau datanya belum lengkap`;
export const draftFaqText = (count: number) => `${count} entri FAQ masih draf`;
export const shareRoomsText = (count: number) => `${count} kamar tersedia siap dibagikan`;
export const simulatedRoomsText = (count: number) => `${count} kamar memakai data simulasi`;

// [turunan PF19] The small line under each item (Figma 28:48), and the one
// line of an item whose read failed.
export const ATTENTION_NOTES = {
  "expired-date": "Perbarui status atau tanggal tersedia.",
  maintenance: "Buka catatan perawatan yang belum selesai.",
  "rooms-to-finish": "Lengkapi datanya, lalu verifikasi kamar draf.",
  "faq-draft": "Belum tampil di halaman biaya & aturan.",
  "official-date": "Isi di profil kost untuk indikator.",
  share: "Bagikan ke grup kampus atau cetak poster.",
  simulated: "Data uji coba, bukan data usaha.",
} as const;
export const ATTENTION_FAILED_NOTE = "Muat ulang halaman ini sebentar lagi.";

export type AttentionKind =
  | "expired-date"
  | "maintenance"
  | "rooms-to-finish"
  | "faq-draft"
  | "official-date"
  | "share"
  | "simulated";

// One room of the details of item (3) (Q3): its code, the draft label, and
// what is missing, linked to its edit page.
export type AttentionDetail = { code: string; isDraft: boolean; text: string; href: string };

export type AttentionItem = {
  kind: AttentionKind;
  text: string;
  // The room code inside `text`, item (1) only: it is kept on one line (R16.6).
  code?: string;
  note: string;
  href: string;
  // false for a room's edit page and for /pengelola/perawatan (R8.3).
  prefetch: boolean;
  // The read of this item failed (R8.7); the item has no number.
  failed: boolean;
  // Item (7), an info item labelled "Simulasi".
  simulated: boolean;
  details?: AttentionDetail[];
};

// [turunan PF6]: an active FAQ entry that is not verified.
export function countDraftFaq(entries: readonly Pick<AdminFaqEntry, "active" | "status">[]): number {
  return entries.filter((entry) => entry.active && entry.status !== "verified").length;
}

export type AttentionInput = {
  summary: Pick<DashboardSummary, "expiredAvailability" | "hiddenRooms" | "incompleteRooms" | "catalog" | "simulated">;
  maintenance: Settled<Pick<OpenMaintenanceSummary, "count">>;
  faqDrafts: Settled<number>;
  profile: Settled<{ officialDataFrom: string | null } | null>;
};

// [turunan PF17] Item (3): the active drafts and the incomplete rooms, one
// per code, by code.
function roomsToFinish(summary: AttentionInput["summary"]): AttentionDetail[] {
  const byCode = new Map<string, AttentionDetail>();
  for (const issue of summary.incompleteRooms) {
    byCode.set(issue.code, {
      code: issue.code,
      isDraft: issue.isDraft,
      text: completenessReasonText(issue.reasons),
      href: roomEditHref(issue.code),
    });
  }
  for (const room of summary.hiddenRooms) {
    if (room.kind !== "draft" || byCode.has(room.code)) continue;
    byCode.set(room.code, { code: room.code, isDraft: true, text: DRAFT_COMPLETE_TEXT, href: roomEditHref(room.code) });
  }
  return [...byCode.values()].sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

const item = (
  kind: AttentionKind,
  text: string,
  href: string,
  extra: Partial<Pick<AttentionItem, "code" | "prefetch" | "failed" | "simulated" | "details">> = {},
): AttentionItem => ({
  kind,
  text,
  note: extra.failed ? ATTENTION_FAILED_NOTE : ATTENTION_NOTES[kind],
  href,
  prefetch: true,
  failed: false,
  simulated: false,
  ...extra,
});

export function buildAttentionItems({ summary, maintenance, faqDrafts, profile }: AttentionInput): AttentionItem[] {
  const items: AttentionItem[] = [];

  // (1) One item per catalogue room whose availableFrom has passed.
  for (const room of summary.expiredAvailability) {
    items.push(
      item("expired-date", expiredDateText(room.code, room.availableFrom), roomEditHref(room.code), { prefetch: false, code: room.code }),
    );
  }

  // (2) Open maintenance notes.
  const maintenanceHref = maintenanceFilterHref({ status: OPEN_STATUS_FILTER });
  if (!maintenance.ok) {
    items.push(item("maintenance", MAINTENANCE_FAILED_TEXT, maintenanceHref, { prefetch: false, failed: true }));
  } else if (maintenance.value.count > 0) {
    items.push(item("maintenance", openMaintenanceText(maintenance.value.count), maintenanceHref, { prefetch: false }));
  }

  // (3) Drafts and rooms with missing data, with the details of Q3.
  const toFinish = roomsToFinish(summary);
  if (toFinish.length > 0) {
    items.push(item("rooms-to-finish", roomsToFinishText(toFinish.length), ROOMS_ROUTE, { details: toFinish }));
  }

  // (4) FAQ entries still in draft.
  if (!faqDrafts.ok) {
    items.push(item("faq-draft", FAQ_FAILED_TEXT, FAQ_PANEL_ROUTE, { failed: true }));
  } else if (faqDrafts.value > 0) {
    items.push(item("faq-draft", draftFaqText(faqDrafts.value), FAQ_PANEL_ROUTE));
  }

  // (5) The start date of the official data is empty (also without a profile).
  if (!profile.ok) {
    items.push(item("official-date", PROFILE_FAILED_TEXT, KOST_PROFILE_ROUTE, { failed: true }));
  } else if (!profile.value?.officialDataFrom) {
    items.push(item("official-date", OFFICIAL_DATE_MISSING_TEXT, KOST_PROFILE_ROUTE));
  }

  // (6) Available rooms to share, one item with their number.
  const available = summary.catalog.byStatus.available;
  if (available > 0) items.push(item("share", shareRoomsText(available), PROMOTION_ROUTES.share));

  // (7) Rooms with simulated data, as information.
  if (summary.simulated > 0) {
    items.push(item("simulated", simulatedRoomsText(summary.simulated), ROOMS_ROUTE, { simulated: true }));
  }

  return items;
}
