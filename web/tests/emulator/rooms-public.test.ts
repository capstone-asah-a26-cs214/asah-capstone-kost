import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { createRoom, getPublicRoom, listPublicRooms, updateRoom } from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 13: requirements 7.1 to 7.6 and 7.12 against the Firestore emulator.
// 7.8 is in rooms-unreachable.test.ts. Prices are made up for the tests and
// are not Kost Umik Susi rates.
//
// Rooms are created and verified through the repository. Fields the
// repository cannot set yet (isActive, photos, a field added later) are
// written straight to the emulator with the Admin SDK.

clearEmulatorBeforeEach();

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

// The allow-list of design.md, "Bentuk publik kamar".
const PUBLIC_FIELDS = [
  "code",
  "facilities",
  "hasAc",
  "houseLocation",
  "isDataSimulated",
  "isStatusSimulated",
  "monthlyPrice",
  "name",
  "photos",
  // public-catalog R2.12 (owner's decision, 4 December 2026).
  "roomLengthM",
  "roomType",
  "roomWidthM",
  "status",
  "statusUpdatedAt",
].sort();

type Options = {
  verified?: boolean;
  dataSource?: string;
  statusSource?: string;
  monthlyPrice?: number | null;
};

async function addRoom(code: string, options: Options = {}): Promise<void> {
  const { verified = true, dataSource = "manager", statusSource = "manager" } = options;
  await createRoom({
    code,
    requestId: randomUUID(),
    name: null,
    roomType: "Standar",
    monthlyPrice: options.monthlyPrice === undefined ? 700_000 : options.monthlyPrice,
    facilities: ["bed", "wardrobe"],
    otherFacilities: ["Rak buku"],
    houseLocation: "front",
    hasAc: true,
    statusSource,
    dataSource,
  });
  if (verified) await updateRoom(code, { verificationStatus: "verified" });
}

describe("which rooms are public (7.1, 7.3)", () => {
  it("lists only active, verified rooms", async () => {
    await addRoom("A-01");
    await addRoom("A-02", { verified: false });
    await addRoom("A-03");
    await roomDoc("A-03").update({ isActive: false });
    await addRoom("A-04", { verified: false, monthlyPrice: null });

    const rooms = await listPublicRooms();
    expect(rooms.map((room) => room.code)).toEqual(["A-01"]);
  });

  it("gives the same null for an unknown code, a draft, and an inactive room", async () => {
    await addRoom("A-02", { verified: false });
    await addRoom("A-03");
    await roomDoc("A-03").update({ isActive: false });

    const answers = await Promise.all([
      getPublicRoom("Z-99"),
      getPublicRoom("A-02"),
      getPublicRoom("A-03"),
      getPublicRoom("bukan kode"),
      getPublicRoom(undefined),
    ]);
    expect(answers).toEqual([null, null, null, null, null]);
  });

  it("returns a public room by its tidied code", async () => {
    await addRoom("A-01");
    await expect(getPublicRoom(" a-01 ")).resolves.toMatchObject({ code: "A-01" });
  });

  it("orders the list by code", async () => {
    for (const code of ["C-02", "A-10", "B-01", "A-09"]) await addRoom(code);
    const rooms = await listPublicRooms();
    expect(rooms.map((room) => room.code)).toEqual(["A-09", "A-10", "B-01", "C-02"]);
  });
});

describe("public shape from the allow-list (7.2, 7.12)", () => {
  it("has exactly the allowed fields, also when the document holds more", async () => {
    await addRoom("A-01");
    await roomDoc("A-01").update({
      // A field added to the document later must stay out (7.2).
      secretNote: "catatan pengelola",
      photos: [
        {
          id: "p1",
          altText: "Kamar dari pintu",
          width: 1280,
          height: 960,
          createdAt: Timestamp.now(),
          storagePath: "rooms/A-01/p1",
        },
      ],
    });
    const stored = (await roomDoc("A-01").get()).data()!;
    expect(stored.createRequestId).toEqual(expect.any(String));

    const room = (await getPublicRoom("A-01"))!;
    const [listed] = await listPublicRooms();
    expect(listed).toEqual(room);

    expect(Object.keys(room).sort()).toEqual(PUBLIC_FIELDS);
    for (const hidden of [
      "createRequestId",
      "dataSource",
      "statusSource",
      "verificationStatus",
      "isActive",
      "createdAt",
      "updatedAt",
      "secretNote",
    ]) {
      expect(room).not.toHaveProperty(hidden);
    }
    expect(room.photos).toEqual([{ id: "p1", altText: "Kamar dari pintu", width: 1280, height: 960 }]);
    expect(JSON.stringify(room)).not.toContain(stored.createRequestId);
  });

  it("copies the room facts and gives statusUpdatedAt as an ISO 8601 UTC string", async () => {
    await addRoom("A-01");
    const stored = (await roomDoc("A-01").get()).data()!;
    const room = (await getPublicRoom("A-01"))!;
    expect(room).toEqual({
      code: "A-01",
      name: null,
      roomType: "Standar",
      monthlyPrice: 700_000,
      // Labels of the keys, then the other facilities (room-management R11.4).
      facilities: ["Kasur", "Lemari", "Rak buku"],
      houseLocation: "front",
      hasAc: true,
      status: "unconfirmed",
      statusUpdatedAt: (stored.statusUpdatedAt as Timestamp).toDate().toISOString(),
      // A document without the size fields reads them as null (R2.13).
      roomLengthM: null,
      roomWidthM: null,
      photos: [],
      isDataSimulated: false,
      isStatusSimulated: false,
    });
    expect(room.statusUpdatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});

describe("status and simulation markers (7.4, 7.5)", () => {
  it("keeps an unconfirmed room unconfirmed", async () => {
    await addRoom("A-01");
    const [room] = await listPublicRooms();
    expect(room.status).toBe("unconfirmed");
    expect(room.status).not.toBe("available");
  });

  it("marks simulated data and simulated status separately", async () => {
    await addRoom("S-01", { dataSource: "simulated", statusSource: "manager" });
    await addRoom("S-02", { dataSource: "manager", statusSource: "simulated" });
    await addRoom("S-03", { dataSource: "simulated", statusSource: "simulated" });
    await addRoom("S-04", { dataSource: "interview", statusSource: "interview" });

    const markers = (await listPublicRooms()).map(({ code, isDataSimulated, isStatusSimulated }) => ({
      code,
      isDataSimulated,
      isStatusSimulated,
    }));
    expect(markers).toEqual([
      { code: "S-01", isDataSimulated: true, isStatusSimulated: false },
      { code: "S-02", isDataSimulated: false, isStatusSimulated: true },
      { code: "S-03", isDataSimulated: true, isStatusSimulated: true },
      { code: "S-04", isDataSimulated: false, isStatusSimulated: false },
    ]);
  });
});

describe("no public rooms (7.6)", () => {
  it("returns an empty list for an empty collection", async () => {
    await expect(listPublicRooms()).resolves.toEqual([]);
  });

  it("returns an empty list when every room is a draft or inactive", async () => {
    await addRoom("A-01", { verified: false });
    await addRoom("A-02");
    await roomDoc("A-02").update({ isActive: false });
    await expect(listPublicRooms()).resolves.toEqual([]);
  });
});
