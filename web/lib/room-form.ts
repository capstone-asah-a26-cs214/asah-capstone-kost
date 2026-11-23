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

// The fields of the content shape of the schema, from the form's values.
export function contentInput(values: RoomFormValues): Record<string, unknown> {
  return {
    name: values.name,
    roomType: values.roomType,
    monthlyPrice: priceInput(values.monthlyPrice),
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
