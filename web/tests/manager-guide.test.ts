import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADD_ROOM_TEXT,
  DASHBOARD_GREETING,
  DASHBOARD_TITLE,
  TOTAL_LABEL,
  TOTAL_NOTE,
  WHATSAPP_CLICKS_DETAILS_LABEL,
  WHATSAPP_CLICKS_FAILED_TEXT,
  WHATSAPP_CLICKS_NOTE,
  WHATSAPP_CLICKS_TITLE,
} from "@/components/dashboard/dashboard-view";
import {
  MOST_ASKED_PANEL_FAILED_TEXT,
  MOST_ASKED_PANEL_NOTE,
  MOST_ASKED_PANEL_TITLE,
} from "@/components/dashboard/panel-most-asked";
import {
  PROMOTE_TEXT,
  PROMOTE_TITLE,
  QUICK_ACTIONS_TITLE,
  QUICK_ADD_ROOM_TEXT,
  QUICK_CATALOG_TEXT,
  QUICK_POSTER_TEXT,
  QUICK_SHARE_TEXT,
} from "@/components/dashboard/quick-actions";
import { RECENT_ROOMS_ALL_TEXT } from "@/components/dashboard/recent-rooms-card";
import { ROOM_LIST_CHIPS } from "@/lib/room-list-filter";
import {
  ATTENTION_DETAILS_LABEL,
  ATTENTION_NONE_TEXT,
  ATTENTION_TITLE,
  DRAFT_COMPLETE_TEXT,
  FAQ_FAILED_TEXT,
  MAINTENANCE_FAILED_TEXT,
  OFFICIAL_DATE_MISSING_TEXT,
  PROFILE_FAILED_TEXT,
  SIMULATED_LABEL,
} from "@/lib/panel-attention";
import {
  BOTTOM_TABS,
  LAINNYA_NOTE,
  LAINNYA_TITLE,
  MORE_ITEMS,
  VIEW_CATALOG_CARD_LABEL,
  VIEW_CATALOG_LABEL,
  VIEW_CATALOG_NOTE,
} from "@/lib/panel-nav";
import { MOST_ASKED_TITLE } from "@/components/catalog/most-asked-rooms";
import { SESSION_UNAVAILABLE_TITLE } from "@/components/panel/admin-gate";
import { SIGN_OUT_BUSY_LABEL, SIGN_OUT_LABEL } from "@/components/panel/sign-out-button";
import {
  PHOTO_LIMIT_REACHED_MESSAGE,
  PHOTO_REMINDER,
  PICK_PHOTO_LABEL,
  NO_FILE_CHOSEN_TEXT,
  UPLOAD_LOST_MESSAGE,
} from "@/components/rooms/photo-manager";
import { CREATE_CONNECTION_LOST_MESSAGE } from "@/components/rooms/room-form";
import {
  COUNTS_CAPTION,
  DRAFTS_TITLE,
  emptyFilterText,
  INACTIVE_TITLE,
  NO_CATALOG_ROOMS_TEXT,
  NOT_IN_CATALOG_TEXT,
  ROW_HINT_TEXT,
  SHOW_ALL_ROOMS_TEXT,
  showHiddenRoomsText,
} from "@/components/rooms/room-list";
import { SIGN_IN_AGAIN_LABEL, UNDO_LABEL } from "@/components/panel/status-toast";
import { statusSavedText } from "@/lib/undo-status";
import { FORGOT_PASSWORD_LABEL } from "@/components/sign-in/login-form";
import { HIDE_PASSWORD_LABEL, SHOW_PASSWORD_LABEL } from "@/components/sign-in/password-field";
import { RESET_BUSY_LABEL, RESET_BUTTON_LABEL } from "@/components/sign-in/password-reset-fields";
import { SIGN_IN_BUSY_LABEL, SIGN_IN_BUTTON_LABEL } from "@/components/sign-in/sign-in-fields";
import { CONNECTION_LOST_MESSAGE } from "@/lib/action-client";
import {
  INDICATOR_APPLY_FILTER_LABEL,
  INDICATOR_CHATBOT_EMPTY_MESSAGE,
  INDICATOR_CHATBOT_PRIVACY_NOTE,
  INDICATOR_CHATBOT_TITLE,
  INDICATOR_CSV_PRIVACY_NOTE,
  INDICATOR_DOWNLOAD_DAILY_LABEL,
  INDICATOR_DOWNLOAD_STATUS_LABEL,
  INDICATOR_DOWNLOAD_TITLE,
  INDICATOR_NO_AVAILABLE_ROOMS_MESSAGE,
  INDICATOR_NO_MATCHING_ROOMS_MESSAGE,
  INDICATOR_NO_REAL_ROOMS_MESSAGE,
  INDICATOR_OCCUPANCY_TITLE,
  INDICATOR_PAGE_TITLE,
  INDICATOR_RECORDED_DISCLAIMER,
  INDICATOR_RESET_FILTER_LABEL,
  INDICATOR_TRAFFIC_DISCLAIMER,
  INDICATOR_TRAFFIC_TITLE,
} from "@/lib/business-indicators";
import { UNREADABLE_PHOTO_MESSAGE } from "@/lib/photo-resize";
import {
  PRICE_ESTIMATE_DISCLAIMER,
  PRICE_ESTIMATE_INCOMPLETE_TITLE,
  PRICE_ESTIMATE_TITLE,
  PRICE_ESTIMATE_UNAVAILABLE_TEXT,
  PRICE_POSITION_LABELS,
  PRICE_SIMULATION_NOTE,
  PRICE_SIMULATION_RESET_LABEL,
  PRICE_SIMULATION_TITLE,
} from "@/lib/price-estimate";
import { ROOM_STATUS_LABELS, UNCONFIRMED_NOTE, VERIFICATION_LABELS } from "@/lib/room-format";
import {
  COPY_TEXT_LABEL,
  EMPTY_SHARE_ROOMS_MESSAGE,
  MANUAL_SEND_NOTE,
  POSTER_HEADLINE,
  POSTER_NO_REAL_ROOMS_NOTE,
  POSTER_PAGE_TITLE,
  PRINT_BUTTON_LABEL,
  SHARE_TEXT_LABEL,
  SIMULATED_SHARE_WARNING,
  TEXT_COPIED_MESSAGE,
  TEXT_NOT_COPIED_MESSAGE,
} from "@/lib/room-promotion";
import { FACILITY_OPTIONS } from "@/lib/schemas/facilities";
import {
  FAQ_ADD_BUTTON_LABEL,
  FAQ_CREATED_MESSAGE,
  FAQ_DEACTIVATE_BUTTON_LABEL,
  FAQ_DEACTIVATED_MESSAGE,
  FAQ_PANEL_LINK_TEXT,
  FAQ_PANEL_TITLE,
  FAQ_PUBLIC_EMPTY_MESSAGE,
  FAQ_PUBLIC_LINK_LABEL,
  FAQ_PUBLIC_TITLE,
  FAQ_REACTIVATE_BUTTON_LABEL,
  FAQ_REACTIVATED_MESSAGE,
  FAQ_SAVE_EDIT_LABEL,
  FAQ_UNVERIFIED_MESSAGE,
  FAQ_UNVERIFY_BUTTON_LABEL,
  FAQ_UPDATED_MESSAGE,
  FAQ_VERIFIED_MESSAGE,
  FAQ_VERIFY_BUTTON_LABEL,
} from "@/lib/schemas/faq";
import {
  KOST_PROFILE_PAGE_TITLE,
  KOST_PROFILE_SAVE_LABEL,
  KOST_PROFILE_SAVED_MESSAGE,
} from "@/lib/schemas/kost-profile";
import { NO_CHANGE_MESSAGE, VERIFIED_WITHOUT_PRICE_MESSAGE } from "@/lib/schemas/room";
import {
  NETWORK_MESSAGE,
  RESET_SENT_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  WRONG_CREDENTIALS_MESSAGE,
} from "@/lib/sign-in-messages";
import { SIGNED_OUT_THIS_DEVICE_NOTICE } from "@/lib/sign-out-notice";
import { TRAFFIC_SOURCE_LABELS } from "@/lib/traffic-source";
import { AUTH_UNAVAILABLE_MESSAGE, FIRESTORE_UNAVAILABLE_MESSAGE, STORAGE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { PHOTO_UPLOAD_UNCERTAIN_MESSAGE } from "@/lib/server/photo-store";
import { PHOTO_FORMAT_MESSAGE, PHOTO_TOO_LARGE_MESSAGE } from "@/lib/server/photos";
import {
  MOST_ASKED_COUNT_LABEL,
  MOST_ASKED_EMPTY_MESSAGE,
  MOST_ASKED_SOURCE_LABEL,
} from "@/lib/server/whatsapp-clicks";

import {
  AVAILABLE_FROM_FIELD_HINT,
  AVAILABLE_FROM_FIELD_LABEL,
  AVAILABLE_FROM_FORMAT_MESSAGE,
  AVAILABLE_FROM_PREFIX,
  AVAILABLE_FROM_STATUS_MESSAGE,
} from "@/lib/available-from";
import { COMPLETENESS_REASON_LABELS } from "@/lib/room-completeness";
import { AVAILABLE_ROOMS_NOTE, AVAILABLE_ROOMS_TITLE, SIMILAR_ROOMS_NOTE, SIMILAR_ROOMS_TITLE } from "@/lib/similar-rooms";
import {
  OWNER_SUMMARY_MOVES_NOTE,
  OWNER_SUMMARY_NO_CHAT_TEXT,
  OWNER_SUMMARY_NO_ROOMS_TEXT,
  OWNER_SUMMARY_NO_TRAFFIC_TEXT,
  OWNER_SUMMARY_NO_VACANT_TEXT,
  OWNER_SUMMARY_PRINT_LABEL,
  OWNER_SUMMARY_TRAFFIC_NOTE,
} from "@/components/owner-summary/owner-summary-view";
import {
  CHAT_ANSWERS_EMPTY_MESSAGE,
  CHAT_ANSWERS_LINK_TEXT,
  CHAT_ANSWERS_NOTE,
  CHAT_ANSWERS_TITLE,
  REPLY_TYPE_LABELS,
} from "@/lib/chat-topics";
import {
  INDICATOR_UNANSWERED_EMPTY_MESSAGE,
  INDICATOR_UNANSWERED_NOTE,
  INDICATOR_UNANSWERED_TITLE,
} from "@/lib/business-indicators";
import {
  OWNER_SUMMARY_INVALID_MONTH_MESSAGE,
  OWNER_SUMMARY_LINK_TEXT,
  OWNER_SUMMARY_TITLE,
  trialNote,
} from "@/lib/owner-summary";
import { OFFICIAL_DATA_FROM_FUTURE_MESSAGE, OFFICIAL_DATA_FROM_LABEL } from "@/lib/schemas/kost-profile";
import {
  MAINTENANCE_ADD_BUTTON_LABEL,
  MAINTENANCE_ADD_TITLE,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_CREATED_MESSAGE,
  MAINTENANCE_EMPTY_TEXT,
  MAINTENANCE_FILTER_BUTTON_LABEL,
  MAINTENANCE_LINK_TEXT,
  MAINTENANCE_NO_MATCH_TEXT,
  MAINTENANCE_NOTE_HINT,
  MAINTENANCE_PRIVATE_CONTACT_MESSAGE,
  MAINTENANCE_STATUS_BUTTON_LABEL,
  MAINTENANCE_STATUS_OPTIONS,
  MAINTENANCE_TITLE,
} from "@/lib/schemas/maintenance-log";
import {
  OWNER_SUMMARY_MAINTENANCE_TITLE,
  OWNER_SUMMARY_NO_MAINTENANCE_TEXT,
} from "@/components/owner-summary/owner-summary-view";

const REPO_ROOT = path.resolve(process.cwd(), "..");
const GUIDE_PATH = path.join(REPO_ROOT, "docs", "panduan-pengelola.md");

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

// Button labels, headings, and status messages that live as literals inside
// component files (not exported as standalone constants). Each entry must
// appear in BOTH the source file and docs/panduan-pengelola.md.
const LITERAL_UI_QUOTES: ReadonlyArray<{ text: string; source: string }> = [
  { text: "Masuk pengelola", source: "web/app/pengelola/masuk/page.tsx" },
  { text: "Lupa kata sandi", source: "web/components/sign-in/password-reset-fields.tsx" },
  { text: "Kembali ke masuk", source: "web/components/sign-in/password-reset-fields.tsx" },
  // panel-figma-v4 R5 (K10): the navigation replaced the panel header and its
  // "Kamar", "FAQ", "Indikator" quotes; its labels are exported from
  // lib/panel-nav.ts (EXPORTED_UI_QUOTES below).
  // panel-figma-v4 Task 10 ([turunan PF24]): one back link for the add and
  // edit pages; the cards and the "Pendingin" choice of the add-room form.
  { text: "Kembali ke daftar kamar", source: "web/components/rooms/back-to-rooms-link.tsx" },
  { text: "Simpan kamar", source: "web/components/rooms/room-form.tsx" },
  { text: "Data kamar", source: "web/components/rooms/room-form.tsx" },
  { text: "Fasilitas kamar", source: "web/components/rooms/room-form.tsx" },
  { text: "Pendingin", source: "web/components/rooms/room-form.tsx" },
  { text: "Simpan perubahan", source: "web/components/rooms/room-form.tsx" },
  { text: "Perubahan tersimpan.", source: "web/components/rooms/room-form.tsx" },
  { text: "Ada isian yang perlu diperbaiki. Lihat pesan di setiap kolom.", source: "web/components/rooms/room-form.tsx" },
  { text: "Rumah depan", source: "web/components/rooms/room-form.tsx" },
  { text: "Rumah belakang", source: "web/components/rooms/room-form.tsx" },
  { text: "Ada AC", source: "web/components/rooms/room-form.tsx" },
  { text: "Tanpa AC", source: "web/components/rooms/room-form.tsx" },
  { text: "Tambah fasilitas lainnya", source: "web/components/rooms/facility-fields.tsx" },
  { text: "Unggah foto", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Memperkecil foto…", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Mengunggah foto…", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Foto tersimpan.", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Muat ulang daftar foto", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Foto pertama dipakai sebagai sampul dan gambar pratinjau tautan.", source: "web/components/rooms/photo-manager.tsx" },
  { text: "Naik", source: "web/components/rooms/photo-list.tsx" },
  { text: "Turun", source: "web/components/rooms/photo-list.tsx" },
  { text: "Hapus", source: "web/components/rooms/photo-list.tsx" },
  { text: "Ya, hapus", source: "web/components/rooms/photo-list.tsx" },
  { text: "Simpan teks", source: "web/components/rooms/photo-list.tsx" },
  { text: "Urutan foto tersimpan.", source: "web/components/rooms/photo-list.tsx" },
  { text: "Foto dihapus.", source: "web/components/rooms/photo-list.tsx" },
  { text: "Teks alternatif tersimpan.", source: "web/components/rooms/photo-list.tsx" },
  // panel-figma-v4 Task 11 ([turunan PF25], K15, Q4, Q5): the status card,
  // the date, and the verification segment of the edit page replace
  // "Simpan status", "Tandai terverifikasi", and "Kembalikan ke draf".
  { text: "Status masih benar", source: "web/components/rooms/room-edit-status.tsx" },
  { text: "Simpan tanggal", source: "web/components/rooms/room-edit-status.tsx" },
  { text: "Tanggal tersedia dikosongkan.", source: "web/components/rooms/room-edit-status.tsx" },
  { text: "Tanggal tersimpan: ", source: "web/components/rooms/room-edit-status.tsx" },
  {
    text: "Menyimpan status yang sama tetap memperbarui waktunya, sebagai tanda status sudah dipastikan ulang.",
    source: "web/components/rooms/room-edit-status.tsx",
  },
  { text: "Status kamar", source: "web/app/pengelola/(panel)/kamar/[code]/page.tsx" },
  { text: "Foto kamar", source: "web/lib/room-format.ts" },
  { text: "Lihat publik", source: "web/app/pengelola/(panel)/kamar/[code]/page.tsx" },
  { text: "Belum tampil di katalog", source: "web/app/pengelola/(panel)/kamar/[code]/page.tsx" },
  { text: "Kode tidak bisa diubah setelah kamar dibuat.", source: "web/components/rooms/room-form.tsx" },
  { text: "Terakhir disimpan", source: "web/components/rooms/room-form.tsx" },
  { text: "Internal", source: "web/lib/price-estimate.ts" },
  { text: "Kamar ditandai terverifikasi.", source: "web/components/rooms/verification-control.tsx" },
  { text: "Kamar dikembalikan ke draf.", source: "web/components/rooms/verification-control.tsx" },
  {
    text: "Kamar draf tidak tampil di katalog. Kamar terverifikasi tampil di katalog selama kamar itu aktif.",
    source: "web/components/rooms/verification-control.tsx",
  },
  { text: "Nonaktifkan", source: "web/components/rooms/activity-control.tsx" },
  { text: "Ya, nonaktifkan", source: "web/components/rooms/activity-control.tsx" },
  { text: "Aktifkan kembali", source: "web/components/rooms/activity-control.tsx" },
  { text: "Kamar dinonaktifkan dan tidak tampil di katalog.", source: "web/components/rooms/activity-control.tsx" },
  {
    text: "Kamar aktif lagi dengan status Belum terkonfirmasi.",
    source: "web/components/rooms/activity-control.tsx",
  },
  { text: "Muat ulang", source: "web/components/rooms/load-failed.tsx" },
  // public-figma-v4 Task 7: the house-order note left with the house routes;
  // the guide now quotes the list and grid titles of the catalogue.
  { text: "Kamar tersedia", source: "web/components/catalog/catalog-rooms.tsx" },
  { text: "Hasil saringan", source: "web/components/catalog/catalog-rooms.tsx" },
  {
    text: "Tanyakan dulu ke pengelola apakah kamar ini masih kosong sebelum datang.",
    source: "web/components/catalog/room-detail-view.tsx",
  },
];

// Exported constants imported directly from the application modules.
const EXPORTED_UI_QUOTES: readonly string[] = [
  SIGN_IN_BUTTON_LABEL,
  SIGN_IN_BUSY_LABEL,
  SHOW_PASSWORD_LABEL,
  HIDE_PASSWORD_LABEL,
  FORGOT_PASSWORD_LABEL,
  RESET_BUTTON_LABEL,
  RESET_BUSY_LABEL,
  SIGN_OUT_LABEL,
  SIGN_OUT_BUSY_LABEL,
  DASHBOARD_TITLE,
  DASHBOARD_GREETING,
  // panel-figma-v4 R5 (K10): the tabs, the side menu, and Lainnya.
  ...BOTTOM_TABS.map((item) => item.label),
  ...MORE_ITEMS.map((item) => item.label),
  LAINNYA_TITLE,
  LAINNYA_NOTE,
  VIEW_CATALOG_LABEL,
  VIEW_CATALOG_CARD_LABEL,
  VIEW_CATALOG_NOTE,
  FAQ_PANEL_LINK_TEXT,
  FAQ_PANEL_TITLE,
  FAQ_PUBLIC_TITLE,
  FAQ_PUBLIC_LINK_LABEL,
  FAQ_ADD_BUTTON_LABEL,
  FAQ_SAVE_EDIT_LABEL,
  FAQ_CREATED_MESSAGE,
  FAQ_UPDATED_MESSAGE,
  FAQ_VERIFIED_MESSAGE,
  FAQ_UNVERIFIED_MESSAGE,
  FAQ_DEACTIVATED_MESSAGE,
  FAQ_REACTIVATED_MESSAGE,
  FAQ_VERIFY_BUTTON_LABEL,
  FAQ_UNVERIFY_BUTTON_LABEL,
  FAQ_DEACTIVATE_BUTTON_LABEL,
  FAQ_REACTIVATE_BUTTON_LABEL,
  FAQ_PUBLIC_EMPTY_MESSAGE,
  KOST_PROFILE_PAGE_TITLE,
  KOST_PROFILE_SAVE_LABEL,
  KOST_PROFILE_SAVED_MESSAGE,
  PRICE_ESTIMATE_TITLE,
  PRICE_ESTIMATE_INCOMPLETE_TITLE,
  PRICE_ESTIMATE_UNAVAILABLE_TEXT,
  PRICE_ESTIMATE_DISCLAIMER,
  PRICE_SIMULATION_TITLE,
  PRICE_SIMULATION_NOTE,
  PRICE_SIMULATION_RESET_LABEL,
  ...Object.values(PRICE_POSITION_LABELS),
  ADD_ROOM_TEXT,
  INDICATOR_PAGE_TITLE,
  INDICATOR_OCCUPANCY_TITLE,
  INDICATOR_TRAFFIC_TITLE,
  INDICATOR_CHATBOT_TITLE,
  INDICATOR_CHATBOT_EMPTY_MESSAGE,
  INDICATOR_CHATBOT_PRIVACY_NOTE,
  INDICATOR_DOWNLOAD_TITLE,
  INDICATOR_NO_REAL_ROOMS_MESSAGE,
  INDICATOR_NO_MATCHING_ROOMS_MESSAGE,
  INDICATOR_NO_AVAILABLE_ROOMS_MESSAGE,
  INDICATOR_RECORDED_DISCLAIMER,
  INDICATOR_TRAFFIC_DISCLAIMER,
  INDICATOR_CSV_PRIVACY_NOTE,
  INDICATOR_DOWNLOAD_STATUS_LABEL,
  INDICATOR_DOWNLOAD_DAILY_LABEL,
  INDICATOR_APPLY_FILTER_LABEL,
  INDICATOR_RESET_FILTER_LABEL,
  COPY_TEXT_LABEL,
  SHARE_TEXT_LABEL,
  TEXT_COPIED_MESSAGE,
  TEXT_NOT_COPIED_MESSAGE,
  MANUAL_SEND_NOTE,
  EMPTY_SHARE_ROOMS_MESSAGE,
  SIMULATED_SHARE_WARNING,
  POSTER_PAGE_TITLE,
  POSTER_HEADLINE,
  POSTER_NO_REAL_ROOMS_NOTE,
  PRINT_BUTTON_LABEL,
  COUNTS_CAPTION,
  NOT_IN_CATALOG_TEXT,
  INACTIVE_TITLE,
  MOST_ASKED_TITLE,
  MOST_ASKED_SOURCE_LABEL,
  MOST_ASKED_COUNT_LABEL,
  MOST_ASKED_EMPTY_MESSAGE,
  PICK_PHOTO_LABEL,
  NO_FILE_CHOSEN_TEXT,
  PHOTO_REMINDER,
  PHOTO_LIMIT_REACHED_MESSAGE,
  UPLOAD_LOST_MESSAGE,
  CREATE_CONNECTION_LOST_MESSAGE,
  CONNECTION_LOST_MESSAGE,
  PHOTO_UPLOAD_UNCERTAIN_MESSAGE,
  PHOTO_TOO_LARGE_MESSAGE,
  PHOTO_FORMAT_MESSAGE,
  UNREADABLE_PHOTO_MESSAGE,
  NO_CHANGE_MESSAGE,
  VERIFIED_WITHOUT_PRICE_MESSAGE,
  WRONG_CREDENTIALS_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  NETWORK_MESSAGE,
  RESET_SENT_MESSAGE,
  SIGNED_OUT_THIS_DEVICE_NOTICE,
  SESSION_UNAVAILABLE_TITLE,
  AUTH_UNAVAILABLE_MESSAGE,
  FIRESTORE_UNAVAILABLE_MESSAGE,
  STORAGE_UNAVAILABLE_MESSAGE,
  UNCONFIRMED_NOTE,
  ...Object.values(ROOM_STATUS_LABELS),
  ...Object.values(VERIFICATION_LABELS),
  ...Object.values(TRAFFIC_SOURCE_LABELS),
  ...FACILITY_OPTIONS.map((option) => option.label),
  // catalog-reach R1, R2, R3.4, R4, R9. panel-figma-v4 R8.1 (K7): the
  // completeness card and the passed-date reminder (COMPLETENESS_TITLE,
  // _NOTE, _ALL_DONE_TEXT, EXPIRED_AVAILABLE_FROM_TITLE) became items of
  // "Perlu perhatian"; the reasons are still shown in its details.
  ...Object.values(COMPLETENESS_REASON_LABELS),
  AVAILABLE_FROM_PREFIX,
  AVAILABLE_FROM_FIELD_LABEL,
  AVAILABLE_FROM_FIELD_HINT,
  AVAILABLE_FROM_STATUS_MESSAGE,
  AVAILABLE_FROM_FORMAT_MESSAGE,
  SIMILAR_ROOMS_TITLE,
  SIMILAR_ROOMS_NOTE,
  AVAILABLE_ROOMS_TITLE,
  AVAILABLE_ROOMS_NOTE,
  // owner-insights R1, R2, R3.5, R4.7 (8 Dec 2026).
  OWNER_SUMMARY_TITLE,
  OWNER_SUMMARY_LINK_TEXT,
  OWNER_SUMMARY_INVALID_MONTH_MESSAGE,
  OWNER_SUMMARY_PRINT_LABEL,
  OWNER_SUMMARY_NO_ROOMS_TEXT,
  OWNER_SUMMARY_NO_VACANT_TEXT,
  OWNER_SUMMARY_NO_TRAFFIC_TEXT,
  OWNER_SUMMARY_NO_CHAT_TEXT,
  OWNER_SUMMARY_MOVES_NOTE,
  OWNER_SUMMARY_TRAFFIC_NOTE,
  trialNote({ trial: "unset", officialDataFrom: null }) ?? "",
  CHAT_ANSWERS_TITLE,
  CHAT_ANSWERS_LINK_TEXT,
  CHAT_ANSWERS_EMPTY_MESSAGE,
  CHAT_ANSWERS_NOTE,
  REPLY_TYPE_LABELS.answer,
  REPLY_TYPE_LABELS.no_data,
  REPLY_TYPE_LABELS.handoff,
  INDICATOR_UNANSWERED_TITLE,
  INDICATOR_UNANSWERED_EMPTY_MESSAGE,
  INDICATOR_UNANSWERED_NOTE,
  OFFICIAL_DATA_FROM_LABEL,
  OFFICIAL_DATA_FROM_FUTURE_MESSAGE,
  // maintenance-log R2.2, R4, R6, R7, R9.1 (8 Dec 2026).
  MAINTENANCE_TITLE,
  MAINTENANCE_LINK_TEXT,
  MAINTENANCE_ADD_TITLE,
  MAINTENANCE_ADD_BUTTON_LABEL,
  MAINTENANCE_CREATED_MESSAGE,
  MAINTENANCE_NOTE_HINT,
  MAINTENANCE_PRIVATE_CONTACT_MESSAGE,
  MAINTENANCE_STATUS_BUTTON_LABEL,
  MAINTENANCE_FILTER_BUTTON_LABEL,
  MAINTENANCE_EMPTY_TEXT,
  MAINTENANCE_NO_MATCH_TEXT,
  ...MAINTENANCE_STATUS_OPTIONS.map((option) => option.label),
  ...MAINTENANCE_CATEGORY_OPTIONS.map((option) => option.label),
  // panel-figma-v4 R8 (K7) replaced the maintenance card of the dashboard
  // (OPEN_MAINTENANCE_TITLE, _NONE_TEXT, _FAILED_TEXT, _LINK_TEXT) with an
  // item of "Perlu perhatian"; its texts are quoted below.
  OWNER_SUMMARY_MAINTENANCE_TITLE,
  OWNER_SUMMARY_NO_MAINTENANCE_TEXT,
  // room-management R12 (8 Dec 2026): catalogue rooms by default.
  TOTAL_LABEL,
  TOTAL_NOTE,
  NO_CATALOG_ROOMS_TEXT,
  // The hidden rooms left the dashboard (panel-figma-v4 R9.6); the button
  // stays on /pengelola/kamar.
  showHiddenRoomsText(0).replace("(0)", "(N)"),
  // panel-figma-v4 R10 (Task 8): the room list and its status chips.
  ROW_HINT_TEXT,
  SHOW_ALL_ROOMS_TEXT,
  DRAFTS_TITLE,
  emptyFilterText("occupied"),
  ...ROOM_LIST_CHIPS.map((chip) => chip.label),
  // panel-figma-v4 R11 (Task 9): the status notice of the room list.
  UNDO_LABEL,
  SIGN_IN_AGAIN_LABEL,
  statusSavedText("[kode]"),
  "Status [kode] dikembalikan ke [status].",
  // panel-figma-v4 R7.3, R8 (Task 6): the "Klik WhatsApp" card and
  // "Perlu perhatian".
  WHATSAPP_CLICKS_TITLE,
  WHATSAPP_CLICKS_DETAILS_LABEL,
  WHATSAPP_CLICKS_NOTE,
  WHATSAPP_CLICKS_FAILED_TEXT,
  ATTENTION_TITLE,
  ATTENTION_NONE_TEXT,
  ATTENTION_DETAILS_LABEL,
  DRAFT_COMPLETE_TEXT,
  OFFICIAL_DATE_MISSING_TEXT,
  MAINTENANCE_FAILED_TEXT,
  FAQ_FAILED_TEXT,
  PROFILE_FAILED_TEXT,
  SIMULATED_LABEL,
  // panel-figma-v4 R9 (Task 7): the lower cards of the dashboard.
  QUICK_ACTIONS_TITLE,
  QUICK_ADD_ROOM_TEXT,
  QUICK_SHARE_TEXT,
  QUICK_POSTER_TEXT,
  QUICK_CATALOG_TEXT,
  PROMOTE_TITLE,
  PROMOTE_TEXT,
  MOST_ASKED_PANEL_TITLE,
  MOST_ASKED_PANEL_NOTE,
  MOST_ASKED_PANEL_FAILED_TEXT,
  RECENT_ROOMS_ALL_TEXT,
  ...ROOM_LIST_CHIPS.map((chip) => chip.label),
];

describe("docs/panduan-pengelola.md", () => {
  const guide = fs.readFileSync(GUIDE_PATH, "utf8");

  it("quotes every exported UI label and message verbatim", () => {
    const missing = EXPORTED_UI_QUOTES.filter((text) => !guide.includes(text));
    expect(missing).toEqual([]);
  });

  it("matches every literal UI button and message against the current source file", () => {
    const missingInSource: string[] = [];
    const missingInGuide: string[] = [];
    for (const { text, source } of LITERAL_UI_QUOTES) {
      if (!readRepoFile(source).includes(text)) missingInSource.push(`${source}: ${text}`);
      if (!guide.includes(text)) missingInGuide.push(text);
    }
    expect(missingInSource).toEqual([]);
    expect(missingInGuide).toEqual([]);
  });

  it("uses [alamat situs] placeholder and holds no real URL, email, phone number, or Rp600 example", () => {
    expect(guide).toContain("[alamat situs]");
    expect(guide).not.toMatch(/https?:\/\//i);
    expect(guide).not.toMatch(/run\.app/i);
    expect(guide).not.toMatch(/\S+@\S+/);
    expect(guide).not.toMatch(/\b(?:08|628)\d{7,}\b/);
    expect(guide).not.toMatch(/(?:Rp\s*600|600\.000|600000)/i);
  });

  it("links only to existing screenshot files under docs/panduan/", () => {
    const matches = [...guide.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
    expect(matches.length).toBeGreaterThan(0);
    for (const rel of matches) {
      expect(rel.startsWith("panduan/")).toBe(true);
      const fullPath = path.join(REPO_ROOT, "docs", rel);
      expect(fs.existsSync(fullPath), `missing image ${rel}`).toBe(true);
    }
  });
});
