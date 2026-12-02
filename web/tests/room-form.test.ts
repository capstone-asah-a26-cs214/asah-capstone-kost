import { describe, expect, it } from "vitest";
import {
  changedFields,
  createInput,
  dimensionInput,
  EMPTY_ROOM_FORM,
  fieldMessages,
  isStoredFacilityProblem,
  newRequestId,
  priceInput,
  valuesFromRoom,
} from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import { createRoomActionSchema, requestIdSchema } from "@/lib/schemas/room";

// room-management task 10: the values of the room form and the input it
// sends (R2.2 to R2.4, R2.12). Prices are made up; none is Rp600 ribu.

const REQUEST_ID = "0b6f2c7e-8a41-4d3b-9c55-1f2e3d4c5b6a";

describe("priceInput", () => {
  it("reads an empty field as not filled in", () => {
    expect(priceInput("")).toBeNull();
    expect(priceInput("   ")).toBeNull();
  });

  it("reads digits, with or without dots between thousands", () => {
    expect(priceInput("750000")).toBe(750000);
    expect(priceInput("750.000")).toBe(750000);
    expect(priceInput("1.250.000")).toBe(1250000);
    expect(priceInput(" 900 000 ")).toBe(900000);
  });

  it("keeps a minus sign, so the schema says a price cannot be negative", () => {
    expect(priceInput("-750000")).toBe(-750000);
    const checked = createRoomActionSchema.safeParse(
      createInput({ ...EMPTY_ROOM_FORM, code: "A-1", roomType: "Standar", houseLocation: "back", hasAc: "no", monthlyPrice: "-5" }, REQUEST_ID),
    );
    expect(checked.success).toBe(false);
    expect(fieldMessages(toFieldErrors(checked.error!)).monthlyPrice).toBe("Harga per bulan tidak boleh negatif.");
  });

  it("keeps anything else as text, so the schema says it must be a number", () => {
    expect(priceInput("tujuh ratus")).toBe("tujuhratus");
    expect(priceInput("750,5")).toBe("750,5");
    expect(priceInput("75.00")).toBe("75.00");
  });
});

describe("createInput", () => {
  it("has no value of its own for an empty form, so the schema names every missing field (R2.3, 6.12)", () => {
    const checked = createRoomActionSchema.safeParse(createInput(EMPTY_ROOM_FORM, REQUEST_ID));
    expect(checked.success).toBe(false);
    const messages = fieldMessages(toFieldErrors(checked.error!));
    expect(Object.keys(messages).sort()).toEqual(["code", "hasAc", "houseLocation", "roomType"]);
  });

  it("sends manager for both sources, in writing (R2.12, K1)", () => {
    const input = createInput(
      {
        code: "e2e-1",
        name: "",
        roomType: "Standar",
        monthlyPrice: "",
        roomLengthM: "",
        roomWidthM: "",
        houseLocation: "front",
        hasAc: "yes",
        facilities: ["wifi", "bed"],
        otherFacilities: ["Rak sepatu"],
      },
      REQUEST_ID,
    );
    expect(input).toEqual({
      code: "e2e-1",
      requestId: REQUEST_ID,
      name: "",
      roomType: "Standar",
      monthlyPrice: null,
      roomLengthM: null,
      roomWidthM: null,
      facilities: ["wifi", "bed"],
      otherFacilities: ["Rak sepatu"],
      houseLocation: "front",
      hasAc: true,
      dataSource: "manager",
      statusSource: "manager",
    });
    const checked = createRoomActionSchema.parse(input);
    expect(checked).toMatchObject({ code: "E2E-1", name: null, monthlyPrice: null, facilities: ["bed", "wifi"] });
  });
});

describe("fieldMessages", () => {
  it("puts patch fields, standard facilities, and other facility rows where the form shows them", () => {
    expect(
      fieldMessages([
        { field: "patch.monthlyPrice", message: "harga" },
        { field: "facilities.2", message: "fasilitas" },
        { field: "facilities.0", message: "fasilitas lain" },
        { field: "otherFacilities.1", message: "baris" },
      ]),
    ).toEqual({ monthlyPrice: "harga", facilities: "fasilitas", "otherFacilities.1": "baris" });
    expect(fieldMessages(undefined)).toEqual({});
  });
});

// room-management task 11: the change form sends only what changed (R3.3).
describe("changedFields (R3.3, K14)", () => {
  const stored = valuesFromRoom({
    code: "E2E-1",
    name: null,
    roomType: "Standar",
    monthlyPrice: 750000,
    houseLocation: "back",
    hasAc: false,
    facilities: ["bed", "desk"],
    otherFacilities: ["Rak sepatu"],
  });

  it("reads a stored room without making anything up", () => {
    expect(stored).toEqual({
      code: "E2E-1",
      name: "",
      roomType: "Standar",
      monthlyPrice: "750000",
      roomLengthM: "",
      roomWidthM: "",
      houseLocation: "back",
      hasAc: "no",
      facilities: ["bed", "desk"],
      otherFacilities: ["Rak sepatu"],
    });
    expect(
      valuesFromRoom({
        ...stored,
        name: "Sudut",
        monthlyPrice: null,
        roomLengthM: 3.5,
        roomWidthM: 4,
        hasAc: true,
        houseLocation: "front",
      }),
    ).toMatchObject({
      name: "Sudut",
      monthlyPrice: "",
      roomLengthM: "3.5",
      roomWidthM: "4",
      hasAc: "yes",
    });
  });

  it("parses decimal room dimensions with comma or dot and sends both together when either changes", () => {
    expect(dimensionInput("")).toBeNull();
    expect(dimensionInput("3,5")).toBe(3.5);
    expect(dimensionInput("4.25")).toBe(4.25);
    expect(dimensionInput("abc")).toBe("abc");
    expect(changedFields(stored, { ...stored, roomLengthM: "3,5", roomWidthM: "4" })).toEqual({
      roomLengthM: 3.5,
      roomWidthM: 4,
    });
    expect(changedFields(stored, { ...stored, roomLengthM: "3" })).toEqual({
      roomLengthM: 3,
      roomWidthM: null,
    });
  });

  it("is empty when nothing changed, also after spaces or a new order of boxes", () => {
    expect(changedFields(stored, stored)).toEqual({});
    expect(
      changedFields(stored, {
        ...stored,
        roomType: " Standar ",
        monthlyPrice: "750.000",
        facilities: ["desk", "bed"],
        otherFacilities: ["Rak sepatu "],
      }),
    ).toEqual({});
  });

  it("sends only the fields that changed", () => {
    expect(changedFields(stored, { ...stored, monthlyPrice: "900000" })).toEqual({ monthlyPrice: 900000 });
    expect(changedFields(stored, { ...stored, name: "Sudut", hasAc: "yes" })).toEqual({ name: "Sudut", hasAc: true });
    // Emptying the price is a change to "not filled in".
    expect(changedFields(stored, { ...stored, monthlyPrice: "" })).toEqual({ monthlyPrice: null });
  });

  it("sends both facility fields together when either changed", () => {
    expect(changedFields(stored, { ...stored, facilities: ["bed"] })).toEqual({
      facilities: ["bed"],
      otherFacilities: ["Rak sepatu"],
    });
    expect(changedFields(stored, { ...stored, otherFacilities: [] })).toEqual({
      facilities: ["bed", "desk"],
      otherFacilities: [],
    });
  });

  it("sends both facility fields when asked to, for a document in the old shape (K15)", () => {
    expect(changedFields(stored, { ...stored, roomType: "Besar" }, { facilities: true })).toEqual({
      roomType: "Besar",
      facilities: ["bed", "desk"],
      otherFacilities: ["Rak sepatu"],
    });
  });

  it("finds a failure about the stored facility fields", () => {
    expect(isStoredFacilityProblem([{ field: "facilities.0", message: "x" }])).toBe(true);
    expect(isStoredFacilityProblem([{ field: "otherFacilities", message: "x" }])).toBe(true);
    expect(isStoredFacilityProblem([{ field: "patch.facilities", message: "x" }])).toBe(true);
    expect(isStoredFacilityProblem([{ field: "monthlyPrice", message: "x" }])).toBe(false);
    expect(isStoredFacilityProblem(undefined)).toBe(false);
  });
});

describe("newRequestId (R2.1, project-foundation 6.24)", () => {
  it("makes version 4 UUIDs that the schema accepts, each different", () => {
    const ids = new Set(Array.from({ length: 50 }, () => newRequestId()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(requestIdSchema.safeParse(id).success, id).toBe(true);
  });

  it("sets the version and variant bits whatever the random bytes are", () => {
    expect(newRequestId((bytes) => bytes.fill(0xff))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
    expect(newRequestId((bytes) => bytes.fill(0))).toBe("00000000-0000-4000-8000-000000000000");
  });
});
