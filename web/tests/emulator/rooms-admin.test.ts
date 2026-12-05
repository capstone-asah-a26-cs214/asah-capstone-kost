import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ROOM_STATUSES, VERIFICATION_STATUSES } from "@/lib/schemas/room";
import { getDb } from "@/lib/server/firebase";
import {
  createRoom,
  deactivateRoom,
  getRoomSummary,
  listAdminRooms,
  listPublicRooms,
  setRoomStatus,
  summarizeCatalogRooms,
  updateRoom,
} from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Task 35: requirements 7.7 and 7.10, with T36 and T37, against the Firestore
// emulator. Rooms are written through the repository, so the collection
// holds what the application would write. Prices are made up for the tests
// and are not Kost Umik Susi rates. 7.8 for both functions is in
// rooms-unreachable.test.ts.

clearEmulatorBeforeEach();

async function addRoom(
  code: string,
  state: { status: string; verificationStatus: string; isActive: boolean; simulated?: boolean },
): Promise<void> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 650_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: state.simulated ? "simulated" : "manager",
    dataSource: state.simulated ? "simulated" : "manager",
  });
  if (state.verificationStatus === "verified") await updateRoom(code, { verificationStatus: "verified" });
  if (state.status !== "unconfirmed") await setRoomStatus(code, state.status);
  if (!state.isActive) await deactivateRoom(code);
}

// Every combination of status, verification, and activity (12), the active
// verified ones twice, and one simulated room: 16 rooms.
async function fillCollection(): Promise<void> {
  let n = 0;
  for (const status of ROOM_STATUSES) {
    for (const verificationStatus of VERIFICATION_STATUSES) {
      for (const isActive of [true, false]) {
        const copies = isActive && verificationStatus === "verified" ? 2 : 1;
        for (let copy = 0; copy < copies; copy += 1) {
          n += 1;
          await addRoom(`K-${String(n).padStart(2, "0")}`, { status, verificationStatus, isActive });
        }
      }
    }
  }
  await addRoom("SIM-01", { status: "available", verificationStatus: "verified", isActive: true, simulated: true });
}

const ADMIN_FIELDS = [
  // catalog-reach R2: the stored date, null when absent.
  "availableFrom",
  "code",
  "createdAt",
  "dataSource",
  "facilities",
  "hasAc",
  "houseLocation",
  "isActive",
  "monthlyPrice",
  "name",
  "otherFacilities",
  "photos",
  "roomLengthM",
  "roomType",
  "roomWidthM",
  "status",
  "statusSource",
  "statusUpdatedAt",
  "updatedAt",
  "verificationStatus",
];

describe("listAdminRooms (T36)", () => {
  it("is empty for an empty collection", async () => {
    expect(await listAdminRooms()).toEqual([]);
  });

  it("returns every room, drafts and inactive ones included, ordered by code", async () => {
    await fillCollection();
    const rooms = await listAdminRooms();
    const ids = (await getDb().collection("rooms").get()).docs.map((doc) => doc.id).sort();
    expect(rooms.map((room) => room.code)).toEqual(ids);
    expect(rooms).toHaveLength(16);
    expect(rooms.some((room) => !room.isActive)).toBe(true);
    expect(rooms.some((room) => room.verificationStatus === "draft")).toBe(true);
  });

  it("builds each room from the allow-list, without createRequestId", async () => {
    await addRoom("A-01", { status: "occupied", verificationStatus: "verified", isActive: true });
    const stored = (await getDb().collection("rooms").doc("A-01").get()).data()!;
    expect(stored.createRequestId).toEqual(expect.any(String));

    const [room] = await listAdminRooms();
    expect(Object.keys(room).sort()).toEqual(ADMIN_FIELDS);
    expect(room).toMatchObject({
      code: "A-01",
      status: "occupied",
      verificationStatus: "verified",
      isActive: true,
      dataSource: "manager",
      statusSource: "manager",
      statusUpdatedAt: stored.statusUpdatedAt.toDate().toISOString(),
      createdAt: stored.createdAt.toDate().toISOString(),
      updatedAt: stored.updatedAt.toDate().toISOString(),
    });
    expect(JSON.stringify(room)).not.toContain(stored.createRequestId);
  });

  it("does not pass on a field added to the document later", async () => {
    await addRoom("A-02", { status: "unconfirmed", verificationStatus: "draft", isActive: true });
    await getDb().collection("rooms").doc("A-02").update({ catatanInternal: "jangan tampil" });
    const [room] = await listAdminRooms();
    expect(Object.keys(room).sort()).toEqual(ADMIN_FIELDS);
  });
});

describe("getRoomSummary from the same collection as the catalogue (7.7, 7.10, T37)", () => {
  it("is all zero for an empty collection", async () => {
    expect(await getRoomSummary()).toEqual({
      total: 0,
      byStatus: { available: 0, occupied: 0, unconfirmed: 0 },
      drafts: 0,
    });
  });

  it("adds up: per status to the total, and total minus drafts to the catalogue", async () => {
    await fillCollection();
    const summary = await getRoomSummary();
    const publicRooms = await listPublicRooms();
    const adminRooms = await listAdminRooms();

    // 12 combinations, the 3 active verified ones twice, plus SIM-01: active
    // rooms are 6 + 3 + 1 = 10, of which 3 are drafts.
    expect(summary).toEqual({
      total: 10,
      byStatus: { available: 4, occupied: 3, unconfirmed: 3 },
      drafts: 3,
    });
    expect(Object.values(summary.byStatus).reduce((a, b) => a + b, 0)).toBe(summary.total);
    expect(summary.total - summary.drafts).toBe(publicRooms.length);
    expect(summary.total).toBe(adminRooms.filter((room) => room.isActive).length);
  });

  it("drops a room from every count once it is deactivated", async () => {
    await addRoom("D-01", { status: "available", verificationStatus: "verified", isActive: true });
    await addRoom("D-02", { status: "occupied", verificationStatus: "draft", isActive: true });
    expect(await getRoomSummary()).toEqual({
      total: 2,
      byStatus: { available: 1, occupied: 1, unconfirmed: 0 },
      drafts: 1,
    });

    await deactivateRoom("D-01");
    await deactivateRoom("D-02");

    expect(await getRoomSummary()).toEqual({
      total: 0,
      byStatus: { available: 0, occupied: 0, unconfirmed: 0 },
      drafts: 0,
    });
    expect(await listPublicRooms()).toEqual([]);
    expect(await listAdminRooms()).toHaveLength(2);
  });
});

// room-management task 16 (R1.11, K16): the panel's count boxes equal the
// catalogue's rooms per status, from the same collection.
describe("summarizeCatalogRooms against the catalogue (room-management R1.11, K16)", () => {
  function countPerStatus(rooms: Array<{ status: string }>): Record<string, number> {
    const counts: Record<string, number> = { available: 0, occupied: 0, unconfirmed: 0 };
    for (const room of rooms) counts[room.status] += 1;
    return counts;
  }

  it("gives the same numbers per status as listPublicRooms, with the active drafts apart", async () => {
    await fillCollection();
    const counts = summarizeCatalogRooms(await listAdminRooms());
    const publicRooms = await listPublicRooms();

    // Active verified: 2 per status, plus SIM-01 (available). Active drafts:
    // one per status.
    expect(counts).toEqual({ byStatus: { available: 3, occupied: 2, unconfirmed: 2 }, drafts: 3 });
    expect(counts.byStatus).toEqual(countPerStatus(publicRooms));
  });

  it("follows the catalogue when a draft is verified and when a room is deactivated", async () => {
    await addRoom("C-01", { status: "available", verificationStatus: "draft", isActive: true });
    await addRoom("C-02", { status: "occupied", verificationStatus: "verified", isActive: true });
    expect(summarizeCatalogRooms(await listAdminRooms())).toEqual({
      byStatus: { available: 0, occupied: 1, unconfirmed: 0 },
      drafts: 1,
    });

    await updateRoom("C-01", { verificationStatus: "verified" });
    await deactivateRoom("C-02");
    const counts = summarizeCatalogRooms(await listAdminRooms());
    expect(counts).toEqual({ byStatus: { available: 1, occupied: 0, unconfirmed: 0 }, drafts: 0 });
    expect(counts.byStatus).toEqual(countPerStatus(await listPublicRooms()));
  });
});
