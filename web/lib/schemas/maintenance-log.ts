import { z } from "zod";
import { containsPrivateContact } from "@/lib/private-contact";
import type { RawSearchParams } from "@/lib/room-filter";
import type { FieldError } from "./errors";
import { isCalendarDate } from "./kost-profile";
import { roomCodeSchema } from "./room";

// Room maintenance notes kept by the manager only (spec maintenance-log,
// keputusan pemilik repo 8 Desember 2026). Pure module without lib/server
// imports so the form, the actions, the pages, and the tests share the same
// rules and labels. Values stored in Firestore are English keys; the labels
// are Indonesian. No tenant name, contact, or cost field exists (R1.7).

export const MAINTENANCE_ROUTE = "/pengelola/perawatan";
export const MAINTENANCE_TITLE = "Catatan perawatan kamar";
export const MAINTENANCE_LINK_TEXT = "Perawatan";
export const MAINTENANCE_ADD_TITLE = "Tambah catatan perawatan";
export const MAINTENANCE_ADD_BUTTON_LABEL = "Simpan catatan";
export const MAINTENANCE_CREATED_MESSAGE = "Catatan perawatan tersimpan dengan status Dilaporkan.";
export const MAINTENANCE_STATUS_SAVED_MESSAGE = "Status catatan perawatan tersimpan.";
export const MAINTENANCE_STATUS_BUTTON_LABEL = "Simpan status";
export const MAINTENANCE_FILTER_BUTTON_LABEL = "Terapkan saringan";
export const MAINTENANCE_NOTE_HINT =
  "Tulis singkat apa yang rusak, paling banyak 200 karakter. Jangan tulis nama, nomor telepon, atau data pribadi penghuni.";
export const MAINTENANCE_EMPTY_TEXT = "Belum ada catatan perawatan. Tambahkan catatan lewat formulir di atas.";
export const MAINTENANCE_NO_MATCH_TEXT = "Tidak ada catatan perawatan yang cocok dengan saringan ini.";
export const MAINTENANCE_INVALID_FILTER_MESSAGE =
  "Saringan yang diminta tidak bisa dipakai, jadi yang ditampilkan semua catatan untuk saringan itu.";
export const MAINTENANCE_NOT_FOUND_MESSAGE = "Catatan perawatan tidak ditemukan.";
export const MAINTENANCE_INVALID_MESSAGE =
  "Data catatan perawatan belum lengkap atau tidak sah. Perbaiki kolom yang ditandai.";

export const MAX_MAINTENANCE_NOTE_LENGTH = 200;
export const MAINTENANCE_LIST_LIMIT = 500;

// "shared" is lowercase; room codes are always uppercase, so they never meet.
export const SHARED_LOCATION = "shared";
export const SHARED_LOCATION_LABEL = "Area bersama";

export const MAINTENANCE_CATEGORY_OPTIONS = [
  { key: "electricity", label: "Listrik" },
  { key: "water", label: "Air" },
  { key: "bathroom", label: "Kamar mandi" },
  { key: "furniture", label: "Perabot" },
  { key: "door_lock", label: "Pintu/kunci" },
  { key: "internet", label: "Internet" },
  { key: "other", label: "Lainnya" },
] as const;

export type MaintenanceCategory = (typeof MAINTENANCE_CATEGORY_OPTIONS)[number]["key"];
export const MAINTENANCE_CATEGORY_KEYS = MAINTENANCE_CATEGORY_OPTIONS.map((option) => option.key) as [
  MaintenanceCategory,
  ...MaintenanceCategory[],
];

export const MAINTENANCE_STATUS_OPTIONS = [
  { key: "reported", label: "Dilaporkan" },
  { key: "in_progress", label: "Dikerjakan" },
  { key: "done", label: "Selesai" },
] as const;

export type MaintenanceStatus = (typeof MAINTENANCE_STATUS_OPTIONS)[number]["key"];
export const MAINTENANCE_STATUS_KEYS = MAINTENANCE_STATUS_OPTIONS.map((option) => option.key) as [
  MaintenanceStatus,
  ...MaintenanceStatus[],
];
export const OPEN_MAINTENANCE_STATUSES: readonly MaintenanceStatus[] = ["reported", "in_progress"];

const CATEGORY_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  MAINTENANCE_CATEGORY_OPTIONS.map((option) => [option.key, option.label]),
);
const STATUS_LABELS: Readonly<Record<string, string>> = Object.fromEntries(
  MAINTENANCE_STATUS_OPTIONS.map((option) => [option.key, option.label]),
);

export function isMaintenanceCategory(value: unknown): value is MaintenanceCategory {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, value);
}

export function isMaintenanceStatus(value: unknown): value is MaintenanceStatus {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(STATUS_LABELS, value);
}

export function maintenanceCategoryLabel(category: MaintenanceCategory): string {
  return CATEGORY_LABELS[category];
}

export function maintenanceStatusLabel(status: MaintenanceStatus): string {
  return STATUS_LABELS[status];
}

export function maintenanceLocationLabel(location: string): string {
  return location === SHARED_LOCATION ? SHARED_LOCATION_LABEL : `Kamar ${location}`;
}

// The shape every reader of maintenanceLogs works with.
export type MaintenanceLog = {
  id: string;
  location: string;
  category: MaintenanceCategory;
  note: string;
  status: MaintenanceStatus;
  reportedDay: string;
  doneDay: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

// Messages (R2).
export const MAINTENANCE_PRIVATE_CONTACT_MESSAGE =
  "Keterangan tidak boleh memuat nomor telepon atau alamat email. Hapus nomor atau email itu, dan jangan tulis data pribadi penghuni.";
export const MAINTENANCE_LOCATION_MESSAGE = "Pilih lokasi: kode kamar yang tercatat atau Area bersama.";
export const MAINTENANCE_UNKNOWN_ROOM_MESSAGE =
  "Kode kamar ini tidak tercatat. Pilih kamar dari daftar atau Area bersama.";
export const MAINTENANCE_CATEGORY_MESSAGE = "Pilih kategori dari daftar yang tersedia.";
export const MAINTENANCE_STATUS_MESSAGE = "Pilih status: Dilaporkan, Dikerjakan, atau Selesai.";
export const MAINTENANCE_REPORTED_DAY_MESSAGE = "Isi tanggal lapor dengan tanggal yang sah (hari, bulan, tahun).";
export const MAINTENANCE_REPORTED_DAY_FUTURE_MESSAGE = "Tanggal lapor tidak boleh lebih lambat dari hari ini.";
export const MAINTENANCE_DONE_DAY_MESSAGE = "Isi tanggal selesai dengan tanggal yang sah (hari, bulan, tahun).";
export const MAINTENANCE_DONE_DAY_FUTURE_MESSAGE = "Tanggal selesai tidak boleh lebih lambat dari hari ini.";
export const MAINTENANCE_DONE_BEFORE_REPORTED_MESSAGE =
  "Tanggal selesai tidak boleh lebih awal dari tanggal lapor.";

const OBJECT_ERROR = "Data catatan perawatan harus dikirim sebagai objek.";
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

// The WIB calendar date of now, as YYYY-MM-DD.
export function todayWibDay(now: Date = new Date()): string {
  return new Date(now.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export const maintenanceIdSchema = z
  .string({ error: "ID catatan perawatan harus berupa teks." })
  .trim()
  .min(1, "ID catatan perawatan wajib diisi.")
  .max(128, "ID catatan perawatan tidak sah.")
  .refine((value) => !value.includes("/"), "ID catatan perawatan tidak sah.");

// "shared", or a room code tidied like everywhere else (" a-01 " is A-01).
export const maintenanceLocationSchema = z
  .string({ error: MAINTENANCE_LOCATION_MESSAGE })
  .trim()
  .transform((value, context) => {
    if (value === SHARED_LOCATION) return value;
    const code = roomCodeSchema.safeParse(value);
    if (code.success) return code.data;
    context.addIssue({ code: "custom", message: MAINTENANCE_LOCATION_MESSAGE });
    return z.NEVER;
  });

export const maintenanceNoteSchema = z
  .string({ error: "Keterangan harus berupa teks." })
  .trim()
  .min(1, "Keterangan wajib diisi.")
  .max(MAX_MAINTENANCE_NOTE_LENGTH, `Keterangan paling panjang ${MAX_MAINTENANCE_NOTE_LENGTH} karakter.`)
  .refine((value) => !containsPrivateContact(value), MAINTENANCE_PRIVATE_CONTACT_MESSAGE);

function daySchema(invalidMessage: string, futureMessage: string) {
  return z
    .string({ error: invalidMessage })
    .trim()
    .refine(isCalendarDate, invalidMessage)
    .refine((value) => value <= todayWibDay(), futureMessage);
}

export const createMaintenanceLogSchema = z.strictObject(
  {
    location: maintenanceLocationSchema,
    category: z.enum(MAINTENANCE_CATEGORY_KEYS, { error: MAINTENANCE_CATEGORY_MESSAGE }),
    note: maintenanceNoteSchema,
    reportedDay: daySchema(MAINTENANCE_REPORTED_DAY_MESSAGE, MAINTENANCE_REPORTED_DAY_FUTURE_MESSAGE),
  },
  { error: OBJECT_ERROR },
);

// doneDay is only read for "done"; for the other statuses it is dropped and
// the stored date is cleared (R3.4).
export const updateMaintenanceStatusSchema = z
  .strictObject(
    {
      id: maintenanceIdSchema,
      status: z.enum(MAINTENANCE_STATUS_KEYS, { error: MAINTENANCE_STATUS_MESSAGE }),
      doneDay: z.string({ error: MAINTENANCE_DONE_DAY_MESSAGE }).nullable().optional(),
    },
    { error: OBJECT_ERROR },
  )
  .superRefine((value, context) => {
    if (value.status !== "done") return;
    const day = typeof value.doneDay === "string" ? value.doneDay.trim() : "";
    if (!isCalendarDate(day)) {
      context.addIssue({ code: "custom", path: ["doneDay"], message: MAINTENANCE_DONE_DAY_MESSAGE });
    } else if (day > todayWibDay()) {
      context.addIssue({ code: "custom", path: ["doneDay"], message: MAINTENANCE_DONE_DAY_FUTURE_MESSAGE });
    }
  })
  .transform((value) => ({
    id: value.id,
    status: value.status,
    doneDay: value.status === "done" && typeof value.doneDay === "string" ? value.doneDay.trim() : null,
  }));

export type CreateMaintenanceLogInput = z.output<typeof createMaintenanceLogSchema>;
export type UpdateMaintenanceStatusInput = z.output<typeof updateMaintenanceStatusSchema>;

export function firstMaintenanceFieldError(errors: readonly FieldError[] | undefined, field: string): string | null {
  if (!errors) return null;
  const hit = errors.find((item) => item.field === field);
  return hit ? hit.message : null;
}

// Filters of the list page (R4.2, R4.3), in Indonesian URL values.
export const MAINTENANCE_FILTER_PARAMS = { status: "status", location: "lokasi" } as const;
export const ALL_FILTER_VALUE = "semua";
export const SHARED_FILTER_VALUE = "area-bersama";

export const MAINTENANCE_STATUS_FILTER_OPTIONS = [
  { value: "semua", label: "Semua status", statuses: null },
  { value: "belum-selesai", label: "Belum selesai", statuses: ["reported", "in_progress"] },
  { value: "dilaporkan", label: "Dilaporkan", statuses: ["reported"] },
  { value: "dikerjakan", label: "Dikerjakan", statuses: ["in_progress"] },
  { value: "selesai", label: "Selesai", statuses: ["done"] },
] as const;

export type MaintenanceStatusFilter = (typeof MAINTENANCE_STATUS_FILTER_OPTIONS)[number]["value"];
export const OPEN_STATUS_FILTER: MaintenanceStatusFilter = "belum-selesai";

export type MaintenanceFilter = {
  status: MaintenanceStatusFilter;
  // "semua", "area-bersama", or a tidied room code.
  location: string;
  invalid: boolean;
};

function firstParam(raw: RawSearchParams | undefined, key: string): string | undefined {
  if (!raw || !Object.prototype.hasOwnProperty.call(raw, key)) return undefined;
  const value = raw[key];
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return typeof value[0] === "string" ? value[0] : undefined;
  return undefined;
}

export function parseMaintenanceFilter(raw: RawSearchParams | undefined): MaintenanceFilter {
  let invalid = false;
  let status: MaintenanceStatusFilter = ALL_FILTER_VALUE;
  const rawStatus = firstParam(raw, MAINTENANCE_FILTER_PARAMS.status);
  if (rawStatus !== undefined && rawStatus !== "") {
    const option = MAINTENANCE_STATUS_FILTER_OPTIONS.find((item) => item.value === rawStatus);
    if (option) status = option.value;
    else invalid = true;
  }
  let location = ALL_FILTER_VALUE;
  const rawLocation = firstParam(raw, MAINTENANCE_FILTER_PARAMS.location);
  if (rawLocation !== undefined && rawLocation !== "" && rawLocation !== ALL_FILTER_VALUE) {
    if (rawLocation === SHARED_FILTER_VALUE) location = SHARED_FILTER_VALUE;
    else {
      const code = roomCodeSchema.safeParse(rawLocation);
      if (code.success) location = code.data;
      else invalid = true;
    }
  }
  return { status, location, invalid };
}

export function filterMaintenanceLogs<T extends Pick<MaintenanceLog, "status" | "location">>(
  logs: readonly T[],
  filter: Pick<MaintenanceFilter, "status" | "location">,
): T[] {
  const option = MAINTENANCE_STATUS_FILTER_OPTIONS.find((item) => item.value === filter.status);
  const statuses: readonly string[] | null = option ? option.statuses : null;
  return logs.filter((log) => {
    if (statuses !== null && !statuses.includes(log.status)) return false;
    if (filter.location === ALL_FILTER_VALUE) return true;
    if (filter.location === SHARED_FILTER_VALUE) return log.location === SHARED_LOCATION;
    return log.location === filter.location;
  });
}

export function maintenanceFilterHref(filter: Partial<Pick<MaintenanceFilter, "status" | "location">>): string {
  const params = new URLSearchParams();
  if (filter.status && filter.status !== ALL_FILTER_VALUE) params.set(MAINTENANCE_FILTER_PARAMS.status, filter.status);
  if (filter.location && filter.location !== ALL_FILTER_VALUE) {
    params.set(MAINTENANCE_FILTER_PARAMS.location, filter.location);
  }
  const query = params.toString();
  return query ? `${MAINTENANCE_ROUTE}?${query}` : MAINTENANCE_ROUTE;
}
