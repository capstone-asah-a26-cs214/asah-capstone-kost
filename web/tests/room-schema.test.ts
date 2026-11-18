import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { INPUT_FIELD, toFieldErrors, UNKNOWN_FIELD_MESSAGE } from "@/lib/schemas/errors";
import {
  checkVerifiedPrice,
  requestIdSchema,
  roomCodeSchema,
  roomCreateSchema,
  roomStateSchema,
  roomUpdateSchema,
  VERIFIED_WITHOUT_PRICE_MESSAGE,
} from "@/lib/schemas/room";
import { webRoot } from "./helpers/repo-files";

// Task 10: requirements 6.2, 6.3, 6.7 to 6.12, and 6.20. The prices here are
// made up for the tests and are not Kost Umik Susi rates.

const REQUEST_ID = "3f1c2a9e-8b7d-4c6e-9a5f-0d2b4e6f8a1c";

const validRoom = {
  code: "B-01",
  requestId: REQUEST_ID,
  name: "Kamar pojok",
  roomType: "Standar",
  monthlyPrice: 750_000,
  facilities: ["Kasur", "Lemari"],
  houseLocation: "back",
  hasAc: false,
  statusSource: "manager",
  dataSource: "manager",
};

function omit(field: keyof typeof validRoom) {
  const copy: Record<string, unknown> = { ...validRoom };
  delete copy[field];
  return copy;
}

function errorsOf(result: { success: boolean; error?: unknown }) {
  expect(result.success).toBe(false);
  return toFieldErrors(result.error as Parameters<typeof toFieldErrors>[0]);
}

function fieldsOf(result: { success: boolean; error?: unknown }) {
  return errorsOf(result).map(({ field }) => field);
}

function messageFor(result: { success: boolean; error?: unknown }, field: string) {
  return errorsOf(result).find((entry) => entry.field === field)?.message;
}

describe("room code (6.2, 6.3)", () => {
  it.each([
    [" b-01 ", "B-01"],
    ["a12", "A12"],
    ["\tkamar-depan-3\n", "KAMAR-DEPAN-3"],
    ["7", "7"],
  ])("tidies %j into %j", (input, expected) => {
    expect(roomCodeSchema.parse(input)).toBe(expected);
  });

  it("accepts 1 and 20 characters and rejects 21", () => {
    expect(roomCodeSchema.safeParse("A").success).toBe(true);
    expect(roomCodeSchema.safeParse("A".repeat(20)).success).toBe(true);
    expect(roomCodeSchema.safeParse("A".repeat(21)).success).toBe(false);
  });

  it("counts length after trimming", () => {
    expect(roomCodeSchema.safeParse(`  ${"a".repeat(20)}  `).success).toBe(true);
  });

  it.each([
    "",
    "   ",
    "B 01",
    "B_01",
    "B/01",
    "rooms/B-01",
    "B.01",
    "KAMAR#1",
    "É-01",
    "B-01 X",
  ])("rejects %j with a message on the code field", (input) => {
    const result = roomCreateSchema.safeParse({ ...validRoom, code: input });
    expect(fieldsOf(result)).toEqual(["code"]);
    expect(messageFor(result, "code")).toMatch(/Kode kamar/);
  });

  it("says the code is required when it is missing", () => {
    const withoutCode = omit("code");
    const result = roomCreateSchema.safeParse(withoutCode);
    expect(messageFor(result, "code")).toBe("Kode kamar wajib diisi.");
  });

  it("explains the allowed characters", () => {
    expect(messageFor(roomCreateSchema.safeParse({ ...validRoom, code: "B 01" }), "code")).toBe(
      "Kode kamar hanya boleh berisi huruf A-Z, angka, dan tanda hubung (-), tanpa spasi.",
    );
  });
});

describe("required fields (6.8)", () => {
  const required = ["roomType", "houseLocation", "hasAc", "statusSource", "dataSource"] as const;

  it.each(required)("rejects a room without %s, naming only that field", (field) => {
    const input: Record<string, unknown> = { ...validRoom };
    delete input[field];
    const result = roomCreateSchema.safeParse(input);
    expect(fieldsOf(result)).toEqual([field]);
    expect(messageFor(result, field)!.length).toBeGreaterThan(10);
  });

  it("gives one entry per missing field, each with its own message", () => {
    const result = roomCreateSchema.safeParse({ code: "B-01", requestId: REQUEST_ID, facilities: [] });
    const errors = errorsOf(result);
    expect(errors.map(({ field }) => field).sort()).toEqual([...required].sort());
    expect(new Set(errors.map(({ message }) => message)).size).toBe(required.length);
  });

  it.each(["", "   ", "\n"])("rejects a roomType of only %j", (roomType) => {
    const result = roomCreateSchema.safeParse({ ...validRoom, roomType });
    expect(fieldsOf(result)).toEqual(["roomType"]);
    expect(messageFor(result, "roomType")).toBe("Tipe kamar wajib diisi.");
  });

  it("requires the facilities list, which may be empty", () => {
    const withoutFacilities = omit("facilities");
    expect(fieldsOf(roomCreateSchema.safeParse(withoutFacilities))).toEqual(["facilities"]);
    expect(roomCreateSchema.safeParse({ ...validRoom, facilities: [] }).success).toBe(true);
  });

  it("trims facilities and rejects empty ones", () => {
    expect(
      roomCreateSchema.parse({ ...validRoom, facilities: [" Kasur ", "Meja"] }).facilities,
    ).toEqual(["Kasur", "Meja"]);
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, facilities: ["Kasur", " "] }))).toEqual(
      ["facilities.1"],
    );
  });

  it("rejects a non-object input as a whole", () => {
    expect(fieldsOf(roomCreateSchema.safeParse("B-01"))).toEqual([INPUT_FIELD]);
    expect(fieldsOf(roomCreateSchema.safeParse(null))).toEqual([INPUT_FIELD]);
  });
});

describe("choice values (6.9)", () => {
  it.each([
    ["houseLocation", "middle"],
    ["houseLocation", "Front"],
    ["statusSource", "owner"],
    ["dataSource", "scraped"],
    ["statusSource", ""],
  ])("rejects %s = %j", (field, value) => {
    const result = roomCreateSchema.safeParse({ ...validRoom, [field]: value });
    expect(fieldsOf(result)).toEqual([field]);
  });

  it("rejects hasAc that is not a boolean", () => {
    for (const hasAc of ["true", 1, null]) {
      expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, hasAc }))).toEqual(["hasAc"]);
    }
  });

  it.each([
    ["verificationStatus", "approved"],
    ["verificationStatus", "Verified"],
  ])("rejects %s = %j in a change", (field, value) => {
    expect(fieldsOf(roomUpdateSchema.safeParse({ [field]: value }))).toEqual([field]);
  });

  it("accepts every listed value", () => {
    for (const houseLocation of ["front", "back"]) {
      for (const source of ["manager", "interview", "simulated"]) {
        const result = roomCreateSchema.safeParse({
          ...validRoom,
          houseLocation,
          statusSource: source,
          dataSource: source,
        });
        expect(result.success).toBe(true);
      }
    }
    for (const verificationStatus of ["draft", "verified"]) {
      expect(roomUpdateSchema.safeParse({ verificationStatus }).success).toBe(true);
    }
  });
});

describe("monthly price (6.7)", () => {
  it.each([-1, -750_000, 750_000.5, 0.1, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    "rejects %s with a message on the price field",
    (monthlyPrice) => {
      const result = roomCreateSchema.safeParse({ ...validRoom, monthlyPrice });
      expect(fieldsOf(result)).toEqual(["monthlyPrice"]);
    },
  );

  it.each(["750000", "Rp750.000", true, []])("rejects the non-number %j", (monthlyPrice) => {
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, monthlyPrice }))).toEqual([
      "monthlyPrice",
    ]);
  });

  it("says what is wrong", () => {
    expect(messageFor(roomCreateSchema.safeParse({ ...validRoom, monthlyPrice: -5 }), "monthlyPrice")).toBe(
      "Harga per bulan tidak boleh negatif.",
    );
    expect(
      messageFor(roomCreateSchema.safeParse({ ...validRoom, monthlyPrice: 10.5 }), "monthlyPrice"),
    ).toBe("Harga per bulan harus bilangan bulat rupiah, tanpa koma atau sen.");
  });

  it("accepts 0 and whole rupiah", () => {
    expect(roomCreateSchema.parse({ ...validRoom, monthlyPrice: 0 }).monthlyPrice).toBe(0);
    expect(roomCreateSchema.parse({ ...validRoom, monthlyPrice: 1_250_000 }).monthlyPrice).toBe(
      1_250_000,
    );
  });
});

describe("price and verification (6.10, 6.11)", () => {
  it("lets a draft have no price", () => {
    expect(checkVerifiedPrice({ verificationStatus: "draft", monthlyPrice: null })).toEqual([]);
    const withoutPrice = omit("monthlyPrice");
    expect(roomStateSchema.safeParse({ ...withoutPrice, monthlyPrice: null, verificationStatus: "draft" }).success).toBe(true);
  });

  it("rejects a verified room without a price, on the price field", () => {
    expect(checkVerifiedPrice({ verificationStatus: "verified", monthlyPrice: null })).toEqual([
      { field: "monthlyPrice", message: VERIFIED_WITHOUT_PRICE_MESSAGE },
    ]);
    const result = roomStateSchema.safeParse({
      ...validRoom,
      monthlyPrice: null,
      verificationStatus: "verified",
    });
    expect(errorsOf(result)).toEqual([{ field: "monthlyPrice", message: VERIFIED_WITHOUT_PRICE_MESSAGE }]);
  });

  it("accepts a verified room with a price, including 0", () => {
    expect(checkVerifiedPrice({ verificationStatus: "verified", monthlyPrice: 0 })).toEqual([]);
    expect(roomStateSchema.safeParse({ ...validRoom, verificationStatus: "verified" }).success).toBe(true);
  });

  it("accepts a new room without a price, stored as null", () => {
    const withoutPrice = omit("monthlyPrice");
    expect(roomCreateSchema.parse(withoutPrice).monthlyPrice).toBeNull();
    expect(roomCreateSchema.parse({ ...validRoom, monthlyPrice: null }).monthlyPrice).toBeNull();
  });
});

describe("no default values (6.12)", () => {
  it.each(["hasAc", "statusSource", "dataSource"])(
    "does not fill %s when it is missing",
    (field) => {
      const input: Record<string, unknown> = { ...validRoom };
      delete input[field];
      expect(roomCreateSchema.safeParse(input).success).toBe(false);
    },
  );

  it("never turns a missing price into a number", () => {
    const withoutPrice = omit("monthlyPrice");
    expect(roomCreateSchema.parse(withoutPrice).monthlyPrice).toBeNull();
  });

  it("leaves fields out of a change when they were not sent", () => {
    expect(roomUpdateSchema.parse({ roomType: " Besar " })).toEqual({ roomType: "Besar" });
    expect(roomUpdateSchema.parse({ verificationStatus: "verified" })).toEqual({
      verificationStatus: "verified",
    });
  });

  it("uses no .default() in the schema source", () => {
    const source = readFileSync(path.join(webRoot, "lib", "schemas", "room.ts"), "utf8");
    expect(source).not.toMatch(/\.(default|prefault|catch)\(/);
  });
});

describe("request ID (6.23)", () => {
  it("keeps a version 4 UUID as it is", () => {
    expect(roomCreateSchema.parse(validRoom).requestId).toBe(REQUEST_ID);
    expect(requestIdSchema.parse(crypto.randomUUID())).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("rejects a room without a request ID, on the requestId field", () => {
    const result = roomCreateSchema.safeParse(omit("requestId"));
    expect(errorsOf(result)).toEqual([
      {
        field: "requestId",
        message: "ID permintaan tidak ada. Muat ulang form tambah kamar, lalu simpan lagi.",
      },
    ]);
  });

  it.each([
    "",
    "abc",
    "3f1c2a9e8b7d4c6e9a5f0d2b4e6f8a1c",
    // Version 1 and version 7 UUIDs are not version 4.
    "3f1c2a9e-8b7d-1c6e-9a5f-0d2b4e6f8a1c",
    "0190a8c4-3b2d-7c6e-9a5f-0d2b4e6f8a1c",
    "00000000-0000-0000-0000-000000000000",
  ])("rejects %j", (requestId) => {
    const result = roomCreateSchema.safeParse({ ...validRoom, requestId });
    expect(fieldsOf(result)).toEqual(["requestId"]);
    expect(messageFor(result, "requestId")).toBe(
      "ID permintaan tidak sah. Muat ulang form tambah kamar, lalu simpan lagi.",
    );
  });

  it.each(["requestId", "createRequestId"])("rejects %s in a change", (field) => {
    const result = roomUpdateSchema.safeParse({ roomType: "Standar", [field]: REQUEST_ID });
    expect(errorsOf(result)).toContainEqual({ field, message: UNKNOWN_FIELD_MESSAGE });
  });

  it("rejects createRequestId sent directly when creating a room", () => {
    const result = roomCreateSchema.safeParse({ ...validRoom, createRequestId: REQUEST_ID });
    expect(errorsOf(result)).toContainEqual({ field: "createRequestId", message: UNKNOWN_FIELD_MESSAGE });
  });
});

describe("unknown and fixed fields", () => {
  it.each(["status", "verificationStatus", "isActive", "photos", "createdAt", "id", "price"])(
    "rejects %s when creating a room",
    (field) => {
      const result = roomCreateSchema.safeParse({ ...validRoom, [field]: "x" });
      expect(errorsOf(result)).toContainEqual({ field, message: UNKNOWN_FIELD_MESSAGE });
    },
  );

  it.each(["code", "status", "isActive", "photos", "statusUpdatedAt", "updatedAt", "createdAt"])(
    "rejects %s in a change",
    (field) => {
      const result = roomUpdateSchema.safeParse({ roomType: "Standar", [field]: "x" });
      expect(errorsOf(result)).toContainEqual({ field, message: UNKNOWN_FIELD_MESSAGE });
    },
  );

  it("rejects a change with no fields", () => {
    expect(errorsOf(roomUpdateSchema.safeParse({}))).toEqual([
      { field: INPUT_FIELD, message: "Belum ada kolom yang diubah. Ubah minimal satu kolom." },
    ]);
  });

  it("keeps an empty name as null", () => {
    expect(roomCreateSchema.parse({ ...validRoom, name: "  " }).name).toBeNull();
    const withoutName = omit("name");
    expect(roomCreateSchema.parse(withoutName).name).toBeNull();
    expect(roomUpdateSchema.parse({ name: "" })).toEqual({ name: null });
  });
});

describe("length limits [turunan] T19", () => {
  it("limits roomType, name, and each facility to 50 characters", () => {
    const long = "x".repeat(51);
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, roomType: long }))).toEqual(["roomType"]);
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, name: long }))).toEqual(["name"]);
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, facilities: [long] }))).toEqual([
      "facilities.0",
    ]);
    expect(roomCreateSchema.safeParse({ ...validRoom, roomType: "x".repeat(50) }).success).toBe(true);
  });

  it("limits facilities to 20 entries", () => {
    const many = (count: number) => Array.from({ length: count }, (_, index) => `Fasilitas ${index}`);
    expect(roomCreateSchema.safeParse({ ...validRoom, facilities: many(20) }).success).toBe(true);
    expect(fieldsOf(roomCreateSchema.safeParse({ ...validRoom, facilities: many(21) }))).toEqual([
      "facilities",
    ]);
  });
});

describe("messages", () => {
  it("gives a non-empty Indonesian message for every field of an empty room", () => {
    const errors = errorsOf(roomCreateSchema.safeParse({}));
    expect(errors.length).toBeGreaterThanOrEqual(7);
    for (const { message } of errors) {
      expect(message).toMatch(/^[A-Z]/);
      expect(message).not.toMatch(/expected|invalid|required/i);
    }
  });
});

describe("the interview example price is not used (6.20)", () => {
  it("does not appear in the schema, its errors module, or this test", () => {
    const files = ["lib/schemas/room.ts", "lib/schemas/errors.ts", "tests/room-schema.test.ts"];
    // Built from parts so this file does not contain the literal itself.
    const amount = ["600", "000"];
    const pattern = new RegExp(`${amount[0]}[._]?${amount[1]}|${amount[0]}\\s*(ribu|rb|k)\\b`, "i");
    for (const file of files) {
      expect(readFileSync(path.join(webRoot, file), "utf8"), file).not.toMatch(pattern);
    }
  });
});
