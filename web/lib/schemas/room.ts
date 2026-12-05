import { z } from "zod";
import { AVAILABLE_FROM_FORMAT_MESSAGE, AVAILABLE_FROM_STATUS_MESSAGE, isCalendarDate } from "@/lib/available-from";
import type { FieldError } from "./errors";
import {
  AC_IN_OTHER_FACILITIES_MESSAGE,
  FACILITY_KEYS,
  inStandardOrder,
  isAirConditioningText,
  OTHER_FACILITIES_MAX_COUNT,
  OTHER_FACILITY_MAX_LENGTH,
} from "./facilities";

// The room schema shared by the admin form and the repository in
// lib/server/rooms.ts (6.19). Field names and values follow design.md,
// "Data Models", `rooms/{code}`. Every message tells the user what to fix.
//
// No field gets a default value. In particular monthlyPrice, hasAc,
// statusSource, and dataSource must be sent explicitly (6.12), so nothing is
// filled in without the manager noticing.

export const HOUSE_LOCATIONS = ["front", "back"] as const;
export const ROOM_STATUSES = ["available", "occupied", "unconfirmed"] as const;
export const ROOM_SOURCES = ["manager", "interview", "simulated"] as const;
export const VERIFICATION_STATUSES = ["draft", "verified"] as const;

export type HouseLocation = (typeof HOUSE_LOCATIONS)[number];
export type RoomStatus = (typeof ROOM_STATUSES)[number];
export type RoomSource = (typeof ROOM_SOURCES)[number];
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

// [turunan] T19: limits that keep a room document small. Not from the UMKM.
export const ROOM_CODE_MAX_LENGTH = 20;
export const ROOM_TEXT_MAX_LENGTH = 50;

// Letters A-Z, digits, and hyphens, after trimming and upper-casing (6.2, 6.3).
export const ROOM_CODE_PATTERN = /^[A-Z0-9-]+$/;

// Picks the message for a missing value or for a value of the wrong kind.
function typeError(missing: string, wrong: string) {
  return (issue: { input?: unknown }) => (issue.input === undefined ? missing : wrong);
}

export const roomCodeSchema = z
  .string({ error: typeError("Kode kamar wajib diisi.", "Kode kamar harus berupa teks.") })
  .trim()
  .toUpperCase()
  .min(1, "Kode kamar wajib diisi.")
  .max(
    ROOM_CODE_MAX_LENGTH,
    `Kode kamar paling panjang ${ROOM_CODE_MAX_LENGTH} karakter. Singkat kodenya.`,
  )
  .regex(
    ROOM_CODE_PATTERN,
    "Kode kamar hanya boleh berisi huruf A-Z, angka, dan tanda hubung (-), tanpa spasi.",
  );

const roomTypeSchema = z
  .string({ error: typeError("Tipe kamar wajib diisi.", "Tipe kamar harus berupa teks.") })
  .trim()
  .min(1, "Tipe kamar wajib diisi.")
  .max(ROOM_TEXT_MAX_LENGTH, `Tipe kamar paling panjang ${ROOM_TEXT_MAX_LENGTH} karakter.`);

// Optional label. An empty text means "no name" and is stored as null.
const nameSchema = z
  .string({ error: "Nama kamar harus berupa teks, atau dikosongkan." })
  .trim()
  .max(ROOM_TEXT_MAX_LENGTH, `Nama kamar paling panjang ${ROOM_TEXT_MAX_LENGTH} karakter.`)
  .nullable()
  .transform((value) => (value ? value : null));

// Whole rupiah per month. null means "not filled in yet", which only a draft
// may have (6.10, 6.11).
const monthlyPriceSchema = z
  .number({
    error: "Harga per bulan harus berupa angka rupiah, atau dikosongkan selama kamar masih draf.",
  })
  .int("Harga per bulan harus bilangan bulat rupiah, tanpa koma atau sen.")
  .nonnegative("Harga per bulan tidak boleh negatif.")
  .nullable();

// Optional room dimensions in meters (price-prediction Tahap 2, PP17).
// Stored on AdminRoom only, never on PublicRoom.
export const ROOM_DIMENSION_MIN_M = 0.5;
export const ROOM_DIMENSION_MAX_M = 20;
export const ROOM_DIMENSION_PAIR_MESSAGE =
  "Isi panjang dan lebar kamar keduanya, atau kosongkan keduanya.";

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
}

function dimensionSchema(label: "Panjang" | "Lebar") {
  return z
    .number({
      error: `${label} kamar harus berupa angka dalam meter, atau dikosongkan.`,
    })
    .finite(`${label} kamar harus berupa angka yang sah.`)
    .min(
      ROOM_DIMENSION_MIN_M,
      `${label} kamar paling kecil ${ROOM_DIMENSION_MIN_M.toString().replace(".", ",")} meter.`,
    )
    .max(ROOM_DIMENSION_MAX_M, `${label} kamar paling besar ${ROOM_DIMENSION_MAX_M} meter.`)
    .refine(hasAtMostTwoDecimals, `${label} kamar paling banyak 2 angka di belakang koma.`)
    .nullable();
}

const roomLengthSchema = dimensionSchema("Panjang");
const roomWidthSchema = dimensionSchema("Lebar");

export function checkRoomDimensions(room: {
  roomLengthM: number | null;
  roomWidthM: number | null;
}): FieldError[] {
  if (room.roomLengthM !== null && room.roomWidthM === null) {
    return [{ field: "roomWidthM", message: ROOM_DIMENSION_PAIR_MESSAGE }];
  }
  if (room.roomLengthM === null && room.roomWidthM !== null) {
    return [{ field: "roomLengthM", message: ROOM_DIMENSION_PAIR_MESSAGE }];
  }
  return [];
}

// PERUBAHAN BENTUK DOKUMEN (room-management R11.3): keys of the standard
// list, each once, stored in the order of the list. Air conditioning is
// `hasAc`, not a key (R11.9).
export const DUPLICATE_FACILITY_MESSAGE = "Setiap fasilitas baku hanya boleh dipilih sekali.";

const facilitiesSchema = z
  .array(z.enum(FACILITY_KEYS, { error: "Pilih fasilitas dari daftar fasilitas baku." }), {
    error: typeError(
      "Daftar fasilitas wajib dikirim. Kirim daftar kosong bila belum ada fasilitas.",
      "Fasilitas harus berupa daftar pilihan dari daftar fasilitas baku.",
    ),
  })
  .refine((keys) => new Set(keys).size === keys.length, DUPLICATE_FACILITY_MESSAGE)
  .transform(inStandardOrder);

// "Fasilitas lainnya": free text outside the standard list (K8), never "AC"
// (K11).
const otherFacilitiesSchema = z
  .array(
    z
      .string({ error: "Setiap fasilitas lainnya harus berupa teks." })
      .trim()
      .min(1, "Fasilitas lainnya tidak boleh kosong. Hapus baris yang kosong.")
      .max(OTHER_FACILITY_MAX_LENGTH, `Fasilitas lainnya paling panjang ${OTHER_FACILITY_MAX_LENGTH} karakter.`)
      .refine((text) => !isAirConditioningText(text), AC_IN_OTHER_FACILITIES_MESSAGE),
    {
      error: typeError(
        "Daftar fasilitas lainnya wajib dikirim. Kirim daftar kosong bila tidak ada.",
        "Fasilitas lainnya harus berupa daftar teks.",
      ),
    },
  )
  .max(OTHER_FACILITIES_MAX_COUNT, `Fasilitas lainnya paling banyak ${OTHER_FACILITIES_MAX_COUNT} butir.`);

const houseLocationSchema = z.enum(HOUSE_LOCATIONS, {
  error: "Pilih letak kamar: rumah depan (front) atau rumah belakang (back).",
});

const hasAcSchema = z.boolean({ error: "Pilih apakah kamar ber-AC atau tidak." });

const statusSourceSchema = z.enum(ROOM_SOURCES, {
  error: "Pilih sumber status hunian: pengelola (manager), wawancara (interview), atau simulasi (simulated).",
});

const dataSourceSchema = z.enum(ROOM_SOURCES, {
  error: "Pilih sumber data kamar: pengelola (manager), wawancara (interview), atau simulasi (simulated).",
});

export const roomStatusSchema = z.enum(ROOM_STATUSES, {
  error: "Pilih status kamar: tersedia (available), terisi (occupied), atau belum terkonfirmasi (unconfirmed).",
});

export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES, {
  error: "Pilih status verifikasi: draf (draft) atau terverifikasi (verified).",
});

// Fields the manager fills in. Status, verification, activity, photos, and
// time fields are set by the repository, never sent with these.
const contentShape = {
  name: nameSchema,
  roomType: roomTypeSchema,
  monthlyPrice: monthlyPriceSchema,
  roomLengthM: roomLengthSchema,
  roomWidthM: roomWidthSchema,
  facilities: facilitiesSchema,
  otherFacilities: otherFacilitiesSchema,
  houseLocation: houseLocationSchema,
  hasAc: hasAcSchema,
  statusSource: statusSourceSchema,
  dataSource: dataSourceSchema,
};

// One random ID per opening of the add-room form, sent with every save from
// that form (6.23, 6.24). Saving again with the same ID after the first save
// went through is answered as a success, so a save cut off by a deadline is
// safe to repeat (6.22).
export const requestIdSchema = z.uuid({
  version: "v4",
  error: typeError(
    "ID permintaan tidak ada. Muat ulang form tambah kamar, lalu simpan lagi.",
    "ID permintaan tidak sah. Muat ulang form tambah kamar, lalu simpan lagi.",
  ),
});

export const ROOM_CONTENT_FIELDS = Object.keys(contentShape) as Array<keyof typeof contentShape>;

const OBJECT_ERROR = "Data kamar harus dikirim sebagai objek berisi kolom kamar.";

// Creating a room. `name`, `monthlyPrice`, `roomLengthM`, and `roomWidthM`
// may be left out, which means "not filled in" (null), not a default value.
// Unknown fields are rejected.
const roomCreateBaseSchema = z.strictObject(
  {
    code: roomCodeSchema,
    requestId: requestIdSchema,
    ...contentShape,
    name: nameSchema.optional().transform((value) => value ?? null),
    monthlyPrice: monthlyPriceSchema.optional().transform((value) => value ?? null),
    roomLengthM: roomLengthSchema.optional().transform((value) => value ?? null),
    roomWidthM: roomWidthSchema.optional().transform((value) => value ?? null),
  },
  { error: OBJECT_ERROR },
);

export const roomCreateSchema = roomCreateBaseSchema.superRefine((room, context) => {
  for (const { field, message } of checkRoomDimensions(room)) {
    context.addIssue({ code: "custom", path: [field], message });
  }
});

export type RoomCreateInput = z.input<typeof roomCreateSchema>;
export type RoomCreate = z.output<typeof roomCreateSchema>;

// Changing fields other than `status` (6.14). Only the fields sent are
// changed. The code, status, activity, photos, and time fields cannot be
// sent here.
export const NO_CHANGE_MESSAGE = "Belum ada kolom yang diubah. Ubah minimal satu kolom.";

function changeSchema<Shape extends z.ZodRawShape>(shape: Shape) {
  return z
    .strictObject(shape, { error: OBJECT_ERROR })
    .partial()
    .refine((patch) => Object.values(patch).some((value) => value !== undefined), {
      message: NO_CHANGE_MESSAGE,
    });
}

export const roomUpdateSchema = changeSchema({ ...contentShape, verificationStatus: verificationStatusSchema });

export type RoomUpdateInput = z.input<typeof roomUpdateSchema>;
export type RoomUpdate = z.output<typeof roomUpdateSchema>;

// Schemas of the panel actions (room-management design "Server Action
// baru", K1). The repository checks again with its own schemas.

// [turunan] K1: a room added in the panel comes from the manager, for its
// data and for its status. The form sends both in writing (6.12).
const MANAGER_SOURCE_MESSAGE = "Kamar yang ditambah lewat panel bersumber pengelola (manager).";

export const createRoomActionSchema = roomCreateBaseSchema
  .extend({
    dataSource: z.literal("manager", { error: MANAGER_SOURCE_MESSAGE }),
    statusSource: z.literal("manager", { error: MANAGER_SOURCE_MESSAGE }),
  })
  .superRefine((room, context) => {
    for (const { field, message } of checkRoomDimensions(room)) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  });

// The code of the room an action is about, as the page has it. The
// repository answers NOT_FOUND for a code that cannot exist (6.17).
const actionCodeSchema = z.string({ error: "Kode kamar harus berupa teks." });

// [turunan] K1: the change form cannot send either source, so a simulated
// room keeps its labels (R3.7, R4.8). dataSource and statusSource are
// unknown fields here. Team scripts still call updateRoom directly.
const managerContentShape = z.object(contentShape).omit({ dataSource: true, statusSource: true }).shape;

export const roomManagerUpdateSchema = changeSchema({
  ...managerContentShape,
  verificationStatus: verificationStatusSchema,
}).superRefine((patch, context) => {
  if (patch.roomLengthM !== undefined && patch.roomWidthM !== undefined) {
    for (const { field, message } of checkRoomDimensions({
      roomLengthM: patch.roomLengthM,
      roomWidthM: patch.roomWidthM,
    })) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  }
});

export const updateRoomActionSchema = z.strictObject(
  { code: actionCodeSchema, patch: roomManagerUpdateSchema },
  { error: OBJECT_ERROR },
);

// The date an occupied room is free again (catalog-reach R2.1, R2.6): a
// real calendar date YYYY-MM-DD, or null for "no date". The range against
// today (R2.7) is checked by the repository, which knows today's WIB date.
export const availableFromSchema = z
  .string({ error: AVAILABLE_FROM_FORMAT_MESSAGE })
  .refine(isCalendarDate, AVAILABLE_FROM_FORMAT_MESSAGE)
  .nullable();

// A date may only go with the status "occupied" (R2.8).
export function checkAvailableFromStatus(input: {
  status: RoomStatus;
  availableFrom?: string | null;
}): FieldError[] {
  if (input.availableFrom != null && input.status !== "occupied") {
    return [{ field: "availableFrom", message: AVAILABLE_FROM_STATUS_MESSAGE }];
  }
  return [];
}

export const setRoomStatusActionSchema = z
  .strictObject(
    { code: actionCodeSchema, status: roomStatusSchema, availableFrom: availableFromSchema.optional() },
    { error: OBJECT_ERROR },
  )
  .superRefine((input, context) => {
    for (const { field, message } of checkAvailableFromStatus(input)) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  });

export const roomCodeActionSchema = z.strictObject({ code: actionCodeSchema }, { error: OBJECT_ERROR });

export const VERIFIED_WITHOUT_PRICE_MESSAGE =
  "Isi harga per bulan sebelum kamar ditandai terverifikasi.";

// A verified room must have a price (6.10); a draft may not have one yet
// (6.11). Used on the state a write would leave behind.
export function checkVerifiedPrice(room: {
  verificationStatus: VerificationStatus;
  monthlyPrice: number | null;
}): FieldError[] {
  if (room.verificationStatus === "verified" && room.monthlyPrice === null) {
    return [{ field: "monthlyPrice", message: VERIFIED_WITHOUT_PRICE_MESSAGE }];
  }
  return [];
}

// The content and verification of a room as stored, for checking the result
// of a change before it is written. Optional dimensions absent from older
// documents are read as null without requiring migration.
export const roomStateSchema = z
  .object({
    ...contentShape,
    roomLengthM: roomLengthSchema.optional().transform((value) => value ?? null),
    roomWidthM: roomWidthSchema.optional().transform((value) => value ?? null),
    verificationStatus: verificationStatusSchema,
  })
  .superRefine((room, context) => {
    for (const { field, message } of checkVerifiedPrice(room)) {
      context.addIssue({ code: "custom", path: [field], message });
    }
    for (const { field, message } of checkRoomDimensions(room)) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  });

export type RoomState = z.output<typeof roomStateSchema>;
