import type { FacilityKey } from "@/lib/schemas/facilities";
import type { FieldError } from "@/lib/schemas/errors";
import type { HouseLocation } from "@/lib/schemas/room";

// The values of the room form as the browser holds them, and the input the
// form sends (room-management design "Komponen", R2.2 to R2.4). Plain
// functions without browser or server dependencies, so unit tests can call
// them. Nothing here has a default value: an empty field stays empty, and
// the schema that the repository also uses says what is missing (6.12).

export type RoomFormValues = {
  code: string;
  name: string;
  roomType: string;
  // As typed. Empty means "not filled in yet".
  monthlyPrice: string;
  // Optional room dimensions in meters (as typed; empty means null).
  roomLengthM: string;
  roomWidthM: string;
  houseLocation: HouseLocation | "";
  // "" until the manager picks "Ada AC" or "Tanpa AC" (K11).
  hasAc: "yes" | "no" | "";
  facilities: FacilityKey[];
  otherFacilities: string[];
};

export const EMPTY_ROOM_FORM: RoomFormValues = {
  code: "",
  name: "",
  roomType: "",
  monthlyPrice: "",
  roomLengthM: "",
  roomWidthM: "",
  houseLocation: "",
  hasAc: "",
  facilities: [],
  otherFacilities: [],
};

// A typed price as the schema gets it. Empty is null (not filled in). Digits,
// with dots between thousands as people write rupiah, and an optional minus
// sign become a number, so a negative price gets the schema's own message.
// Anything else stays text, so the schema says it must be a number.
export function priceInput(typed: string): number | string | null {
  const text = typed.replace(/\s/g, "");
  if (text === "") return null;
  if (/^-?\d{1,3}(\.\d{3})+$/.test(text) || /^-?\d+$/.test(text)) return Number(text.replace(/\./g, ""));
  return text;
}

// A typed dimension in meters as the schema gets it. Accepts comma or dot as
// decimal separator; empty is null. Invalid text stays text so the schema
// gives its Indonesian message.
export function dimensionInput(typed: string): number | string | null {
  const text = typed.trim().replace(",", ".");
  if (text === "") return null;
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  return text;
}

// The fields of the content shape of the schema, from the form's values.
export function contentInput(values: RoomFormValues): Record<string, unknown> {
  return {
    name: values.name,
    roomType: values.roomType,
    monthlyPrice: priceInput(values.monthlyPrice),
    roomLengthM: dimensionInput(values.roomLengthM),
    roomWidthM: dimensionInput(values.roomWidthM),
    facilities: values.facilities,
    otherFacilities: values.otherFacilities,
    houseLocation: values.houseLocation === "" ? undefined : values.houseLocation,
    hasAc: values.hasAc === "" ? undefined : values.hasAc === "yes",
  };
}

// The input of createRoomAction. Both sources are "manager", sent in writing
// (R2.12, K1).
export function createInput(values: RoomFormValues, requestId: string): Record<string, unknown> {
  return {
    code: values.code,
    requestId,
    ...contentInput(values),
    dataSource: "manager",
    statusSource: "manager",
  };
}

// Field messages by the form's own field names. A message of the patch of
// the change form ("patch.monthlyPrice") belongs to its field; a message of
// one standard facility ("facilities.2") belongs to the group of boxes;
// "otherFacilities.1" stays with its row. The first message of a field is
// kept, as the server does.
export function fieldMessages(details: readonly FieldError[] | undefined): Record<string, string> {
  const messages: Record<string, string> = {};
  for (const { field, message } of details ?? []) {
    let name = field.startsWith("patch.") ? field.slice("patch.".length) : field;
    if (name.startsWith("facilities.")) name = "facilities";
    if (!(name in messages)) messages[name] = message;
  }
  return messages;
}

// A version 4 UUID for the request ID of the add-room form (6.23, 6.24),
// from crypto.getRandomValues, which browsers also offer on a page that is
// not a secure context, unlike crypto.randomUUID.
export function newRequestId(random: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes)): string {
  const bytes = random(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// The values of the change form for a stored room, in the manager's shape
// (R3.1). Nothing is made up: an empty name or price stays empty.
export function valuesFromRoom(room: {
  code: string;
  name: string | null;
  roomType: string;
  monthlyPrice: number | null;
  roomLengthM?: number | null;
  roomWidthM?: number | null;
  houseLocation: HouseLocation;
  hasAc: boolean;
  facilities: FacilityKey[];
  otherFacilities: string[];
}): RoomFormValues {
  return {
    code: room.code,
    name: room.name ?? "",
    roomType: room.roomType,
    monthlyPrice: room.monthlyPrice === null ? "" : String(room.monthlyPrice),
    roomLengthM: room.roomLengthM == null ? "" : String(room.roomLengthM),
    roomWidthM: room.roomWidthM == null ? "" : String(room.roomWidthM),
    houseLocation: room.houseLocation,
    hasAc: room.hasAc ? "yes" : "no",
    facilities: [...room.facilities],
    otherFacilities: [...room.otherFacilities],
  };
}

const sameList = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

const tidy = (texts: readonly string[]) => texts.map((text) => text.trim());

// The patch of the change form (R3.3): the fields whose value differs from
// what was stored, as the schema reads them, so a space typed after a name
// is not a change. [turunan] K14: the standard facilities and the other
// facilities go together when either changed, or when `facilities` is set
// (K15), so the state the repository checks always has both in the new
// shape. Dimensions also travel together when either changes so paired
// validation runs immediately in the browser. An empty result means nothing changed.
export function changedFields(
  initial: RoomFormValues,
  current: RoomFormValues,
  options: { facilities?: boolean } = {},
): Record<string, unknown> {
  const before = contentInput(initial);
  const after = contentInput(current);
  const patch: Record<string, unknown> = {};
  const text = (value: unknown) => (typeof value === "string" ? value.trim() : value);
  for (const field of ["name", "roomType", "monthlyPrice", "houseLocation", "hasAc"] as const) {
    if (text(before[field]) !== text(after[field])) patch[field] = after[field];
  }
  if (
    text(before.roomLengthM) !== text(after.roomLengthM) ||
    text(before.roomWidthM) !== text(after.roomWidthM)
  ) {
    patch.roomLengthM = after.roomLengthM;
    patch.roomWidthM = after.roomWidthM;
  }
  const facilitiesChanged =
    !sameList([...initial.facilities].sort(), [...current.facilities].sort()) ||
    !sameList(tidy(initial.otherFacilities), tidy(current.otherFacilities));
  if (options.facilities || facilitiesChanged) {
    patch.facilities = after.facilities;
    patch.otherFacilities = after.otherFacilities;
  }
  return patch;
}

// Whether a failure names the stored facility fields. The change form sees
// this when a save without facilities meets a document from before the
// standard list (R11.8): the repository checks the whole stored state.
export function isStoredFacilityProblem(details: readonly FieldError[] | undefined): boolean {
  return (details ?? []).some(({ field }) => {
    const name = field.startsWith("patch.") ? field.slice("patch.".length) : field;
    return /^(facilities|otherFacilities)(\.|$)/.test(name);
  });
}

// [turunan] K15: what the change form says for such a document.
export const OLD_FACILITIES_MESSAGE =
  "Fasilitas kamar ini masih tersimpan dengan bentuk lama, jadi perubahan lain belum bisa disimpan. " +
  "Periksa pilihan fasilitas, ubah bila perlu, lalu simpan lagi: fasilitas ikut tersimpan bersama perubahan ini.";
