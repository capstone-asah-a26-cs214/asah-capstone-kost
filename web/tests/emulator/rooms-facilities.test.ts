import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { createRoom, getAdminRoom, getPublicRoom, listAdminRooms, listPublicRooms, updateRoom } from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// room-management task 2: the standard facilities in the repository, and
// documents from before the change (R11.3, R11.4, R11.8, R11.9; K9, K11),
// against the Firestore emulator. Rooms and prices are made up.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

// A public room as the application wrote it before the change: free text
// in `facilities`, no `otherFacilities`. Written directly, since the
// repository no longer writes this shape.
async function oldRoom(code: string, facilities: unknown, hasAc = true): Promise<void> {
  const now = Timestamp.now();
  await roomDoc(code).set({
    name: null,
    roomType: "Standar",
    monthlyPrice: 720_000,
    // undefined leaves the field out of the document.
    ...(facilities === undefined ? {} : { facilities }),
    houseLocation: "front",
    hasAc,
    status: "available",
    statusSource: "manager",
    statusUpdatedAt: now,
    dataSource: "manager",
    verificationStatus: "verified",
    isActive: true,
    photos: [],
    createRequestId: randomUUID(),
    createdAt: now,
    updatedAt: now,
  });
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    return error as AppError;
  }
  throw new Error("Expected the call to fail.");
}

describe("a new document (R11.3)", () => {
  it("stores keys in the order of the list and other facilities as texts, and reads them in both shapes", async () => {
    await createRoom({
      code: "N-01",
      requestId: randomUUID(),
      roomType: "Standar",
      monthlyPrice: 720_000,
      facilities: ["wifi", "bed"],
      otherFacilities: ["Rak buku", " Cermin "],
      houseLocation: "back",
      hasAc: true,
      statusSource: "manager",
      dataSource: "manager",
    });
    await updateRoom("N-01", { verificationStatus: "verified" });

    const stored = (await roomDoc("N-01").get()).data()!;
    expect(stored.facilities).toEqual(["bed", "wifi"]);
    expect(stored.otherFacilities).toEqual(["Rak buku", "Cermin"]);
    expect((await getPublicRoom("N-01"))!.facilities).toEqual(["Kasur", "Wi-Fi", "Rak buku", "Cermin"]);
    expect(await getAdminRoom("N-01")).toMatchObject({ facilities: ["bed", "wifi"], otherFacilities: ["Rak buku", "Cermin"] });
  });

  it("refuses AC as another facility and writes nothing (R11.9)", async () => {
    const error = await rejection(
      createRoom({
        code: "N-02",
        requestId: randomUUID(),
        roomType: "Standar",
        facilities: [],
        otherFacilities: ["AC"],
        houseLocation: "back",
        hasAc: true,
        statusSource: "manager",
        dataSource: "manager",
      }),
    );
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details).toEqual([{ field: "otherFacilities.0", message: "Gunakan pilihan AC, bukan fasilitas lainnya." }]);
    expect((await roomDoc("N-02").get()).exists).toBe(false);
  });
});

describe("a document from before the change (R11.8, K9)", () => {
  it("reads in the public shape as text, without error", async () => {
    await oldRoom("L-01", ["Kasur", "Lemari", "Meja belajar"]);
    expect((await getPublicRoom("L-01"))!.facilities).toEqual(["Kasur", "Lemari", "Meja belajar"]);
    expect((await listPublicRooms()).map((room) => room.facilities)).toEqual([["Kasur", "Lemari", "Meja belajar"]]);
  });

  it("reads in the manager's shape with its texts as other facilities", async () => {
    await oldRoom("L-02", ["Kasur", "Rak sepatu"]);
    expect(await getAdminRoom("L-02")).toMatchObject({ facilities: [], otherFacilities: ["Kasur", "Rak sepatu"] });
    expect((await listAdminRooms())[0]).toMatchObject({ code: "L-02", facilities: [], otherFacilities: ["Kasur", "Rak sepatu"] });
  });

  it("reads a document that mixes keys and texts", async () => {
    await oldRoom("L-03", ["desk", "Rak sepatu", "bed"]);
    expect((await getPublicRoom("L-03"))!.facilities).toEqual(["Kasur", "Meja belajar", "Rak sepatu"]);
    expect(await getAdminRoom("L-03")).toMatchObject({ facilities: ["bed", "desk"], otherFacilities: ["Rak sepatu"] });
  });

  it("reads a document without facilities, or with a broken list, as empty", async () => {
    await oldRoom("L-04", undefined);
    await oldRoom("L-05", "Kasur");
    for (const code of ["L-04", "L-05"]) {
      expect((await getPublicRoom(code))!.facilities, code).toEqual([]);
      expect(await getAdminRoom(code), code).toMatchObject({ facilities: [], otherFacilities: [] });
    }
  });

  // R11.9: the public page and the data for kost-ml take AC only from hasAc.
  it("drops the text AC from both shapes, whatever hasAc says (K11)", async () => {
    await oldRoom("L-06", ["Kasur", "AC", " ac "], true);
    await oldRoom("L-07", ["AC", "Lemari"], false);
    expect((await getPublicRoom("L-06"))!).toMatchObject({ facilities: ["Kasur"], hasAc: true });
    expect((await getPublicRoom("L-07"))!).toMatchObject({ facilities: ["Lemari"], hasAc: false });
    expect(await getAdminRoom("L-06")).toMatchObject({ otherFacilities: ["Kasur"], hasAc: true });
  });

  it("is refused by updateRoom with VALIDATION_ERROR on the facilities, and stays as it was", async () => {
    await oldRoom("L-08", ["Kasur", "Lemari"]);
    const before = (await roomDoc("L-08").get()).data();
    const error = await rejection(updateRoom("L-08", { roomType: "Besar" }));
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details!.map(({ field }) => field).sort()).toEqual(["facilities.0", "facilities.1", "otherFacilities"]);
    expect((await roomDoc("L-08").get()).data()).toEqual(before);
  });

  it("can be moved to the new shape with updateRoom, as the migration script does", async () => {
    await oldRoom("L-09", ["Kasur", "Lemari", "Rak sepatu"]);
    await updateRoom("L-09", { facilities: ["bed", "wardrobe"], otherFacilities: ["Rak sepatu"] });
    const stored = (await roomDoc("L-09").get()).data()!;
    expect(stored.facilities).toEqual(["bed", "wardrobe"]);
    expect(stored.otherFacilities).toEqual(["Rak sepatu"]);
    expect((await getPublicRoom("L-09"))!.facilities).toEqual(["Kasur", "Lemari", "Rak sepatu"]);
    await updateRoom("L-09", { roomType: "Besar" });
    expect((await roomDoc("L-09").get()).data()!.roomType).toBe("Besar");
  });
});
