import { describe, expect, it } from "vitest";
import { toFieldErrors, UNKNOWN_FIELD_MESSAGE } from "@/lib/schemas/errors";
import {
  createRoomActionSchema,
  NO_CHANGE_MESSAGE,
  roomCodeActionSchema,
  roomManagerUpdateSchema,
  setRoomStatusActionSchema,
  updateRoomActionSchema,
} from "@/lib/schemas/room";

// room-management task 7: the input schemas of the room actions (R2.12,
// R3.7, R4.8; design K1). Rooms and prices are made up.

const room = {
  code: "B-01",
  requestId: "3f1c2a9e-8b7d-4c6e-9a5f-0d2b4e6f8a1c",
  roomType: "Standar",
  monthlyPrice: 715_000,
  facilities: ["bed"],
  otherFacilities: [],
  houseLocation: "back",
  hasAc: false,
  statusSource: "manager",
  dataSource: "manager",
};

function errorsOf(result: { success: boolean; error?: unknown }) {
  expect(result.success).toBe(false);
  return toFieldErrors(result.error as Parameters<typeof toFieldErrors>[0]);
}

describe("createRoomActionSchema (R2.12, K1)", () => {
  it("accepts a room whose two sources are manager", () => {
    expect(createRoomActionSchema.parse(room)).toMatchObject({ dataSource: "manager", statusSource: "manager" });
  });

  it.each([
    ["dataSource", "interview"],
    ["dataSource", "simulated"],
    ["statusSource", "interview"],
    ["statusSource", "simulated"],
  ])("refuses %s = %s", (field, value) => {
    expect(errorsOf(createRoomActionSchema.safeParse({ ...room, [field]: value }))).toEqual([
      { field, message: "Kamar yang ditambah lewat panel bersumber pengelola (manager)." },
    ]);
  });

  it("still asks for both sources in writing, without a default (6.12)", () => {
    const withoutSources: Record<string, unknown> = { ...room };
    delete withoutSources.dataSource;
    delete withoutSources.statusSource;
    expect(errorsOf(createRoomActionSchema.safeParse(withoutSources)).map(({ field }) => field).sort()).toEqual([
      "dataSource",
      "statusSource",
    ]);
  });

  it("keeps every other rule of roomCreateSchema", () => {
    expect(errorsOf(createRoomActionSchema.safeParse({ ...room, monthlyPrice: -1, otherFacilities: ["AC"] })).map(({ field }) => field).sort()).toEqual([
      "monthlyPrice",
      "otherFacilities.0",
    ]);
  });
});

describe("updateRoomActionSchema (R3.7, R4.8, K1)", () => {
  it("accepts a code and a change of the room's fields", () => {
    expect(updateRoomActionSchema.parse({ code: "b-01", patch: { roomType: " Besar ", facilities: ["desk", "bed"] } })).toEqual({
      code: "b-01",
      patch: { roomType: "Besar", facilities: ["bed", "desk"] },
    });
    expect(updateRoomActionSchema.parse({ code: "B-01", patch: { verificationStatus: "verified" } }).patch).toEqual({
      verificationStatus: "verified",
    });
  });

  it.each(["dataSource", "statusSource"])("refuses %s, so the panel never changes a source", (field) => {
    expect(errorsOf(updateRoomActionSchema.safeParse({ code: "B-01", patch: { roomType: "Besar", [field]: "manager" } }))).toEqual([
      { field: `patch.${field}`, message: UNKNOWN_FIELD_MESSAGE },
    ]);
    expect(errorsOf(roomManagerUpdateSchema.safeParse({ [field]: "manager" }))).toContainEqual({
      field,
      message: UNKNOWN_FIELD_MESSAGE,
    });
  });

  it.each(["status", "isActive", "photos", "code", "createdAt"])("refuses %s in the change", (field) => {
    expect(errorsOf(updateRoomActionSchema.safeParse({ code: "B-01", patch: { roomType: "Besar", [field]: "x" } }))).toContainEqual({
      field: `patch.${field}`,
      message: UNKNOWN_FIELD_MESSAGE,
    });
  });

  it("refuses an empty change and a missing code", () => {
    expect(errorsOf(updateRoomActionSchema.safeParse({ code: "B-01", patch: {} }))).toEqual([
      { field: "patch", message: NO_CHANGE_MESSAGE },
    ]);
    expect(errorsOf(updateRoomActionSchema.safeParse({ patch: { roomType: "Besar" } })).map(({ field }) => field)).toEqual(["code"]);
  });
});

describe("setRoomStatusActionSchema and roomCodeActionSchema", () => {
  it("accepts the three statuses only", () => {
    for (const status of ["available", "occupied", "unconfirmed"]) {
      expect(setRoomStatusActionSchema.safeParse({ code: "B-01", status }).success).toBe(true);
    }
    expect(errorsOf(setRoomStatusActionSchema.safeParse({ code: "B-01", status: "tersedia" })).map(({ field }) => field)).toEqual([
      "status",
    ]);
  });

  it("does not take a source with the status", () => {
    expect(errorsOf(setRoomStatusActionSchema.safeParse({ code: "B-01", status: "available", statusSource: "manager" }))).toContainEqual({
      field: "statusSource",
      message: UNKNOWN_FIELD_MESSAGE,
    });
  });

  it("takes only a code for deactivating and reactivating", () => {
    expect(roomCodeActionSchema.parse({ code: "B-01" })).toEqual({ code: "B-01" });
    expect(errorsOf(roomCodeActionSchema.safeParse({ code: "B-01", isActive: true }))).toContainEqual({
      field: "isActive",
      message: UNKNOWN_FIELD_MESSAGE,
    });
    expect(errorsOf(roomCodeActionSchema.safeParse({})).map(({ field }) => field)).toEqual(["code"]);
  });
});
