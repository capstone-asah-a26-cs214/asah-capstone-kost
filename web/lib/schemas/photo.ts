import { z } from "zod";

// A photo entry in a room document (design.md, "Foto"), as the repository
// receives it. createdAt is set by the repository.

// Requirement 11.5 and docs/api-contract.md 3.1.
export const MAX_PHOTOS_PER_ROOM = 8;
export const PHOTO_ALT_TEXT_MAX_LENGTH = 150;

export const photoEntrySchema = z.strictObject(
  {
    // The derivatives are stored under this ID before the entry is written,
    // so the caller makes it with newPhotoId() (UUID version 4 [turunan]).
    id: z.uuid({ version: "v4", error: "ID foto tidak sah." }),
    // Optional. An empty text means "no text" and is stored as null.
    altText: z
      .string({ error: "Teks alternatif foto harus berupa teks, atau dikosongkan." })
      .trim()
      .max(
        PHOTO_ALT_TEXT_MAX_LENGTH,
        `Teks alternatif foto paling panjang ${PHOTO_ALT_TEXT_MAX_LENGTH} karakter.`,
      )
      .nullable()
      .transform((value) => (value ? value : null)),
    // Size of the large derivative, to keep the layout from shifting.
    width: z.number({ error: "Lebar foto harus berupa angka." }).int().positive(),
    height: z.number({ error: "Tinggi foto harus berupa angka." }).int().positive(),
  },
  { error: "Data foto harus dikirim sebagai objek." },
);

export type PhotoEntryInput = z.input<typeof photoEntrySchema>;

// Schemas of the photo actions of the panel (room-management task 8). The
// code and the photo ID are checked again by the repository, which answers
// NOT_FOUND for a code that cannot exist.
const actionCodeSchema = z.string({ error: "Kode kamar harus berupa teks." });
const actionPhotoIdSchema = z.string({ error: "ID foto harus berupa teks." });
const ACTION_OBJECT_ERROR = "Data foto harus dikirim sebagai objek.";

export const deletePhotoActionSchema = z.strictObject(
  { code: actionCodeSchema, photoId: actionPhotoIdSchema },
  { error: ACTION_OBJECT_ERROR },
);

export const reorderPhotosActionSchema = z.strictObject(
  {
    code: actionCodeSchema,
    photoIds: z.array(actionPhotoIdSchema, { error: "Urutan foto harus berupa daftar ID foto." }),
  },
  { error: ACTION_OBJECT_ERROR },
);

// The same text rule as a photo entry; the repository checks it again.
export const setPhotoAltTextActionSchema = z.strictObject(
  { code: actionCodeSchema, photoId: actionPhotoIdSchema, altText: photoEntrySchema.shape.altText },
  { error: ACTION_OBJECT_ERROR },
);

// The alternative text alone, with the rule of a photo entry: trimmed, at
// most 150 characters, and empty stored as null (room-management R8.7).
export const photoAltTextSchema = z.strictObject(
  { altText: photoEntrySchema.shape.altText },
  { error: "Data foto harus dikirim sebagai objek." },
);
