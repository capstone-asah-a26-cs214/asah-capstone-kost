import { expect, it } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { createMaintenanceLog, updateMaintenanceStatus } from "@/lib/server/maintenance-logs";
import { readPromotionPriority } from "@/lib/server/promotion-priority";
import { listPublicRooms, setRoomStatus } from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

clearEmulatorBeforeEach();

it("recomputes priority from real readers on report closure and status changes (room-promotion-priority R1–R3)", async () => {
  const code = "PR-01";
  const now = new Date("2026-12-12T17:00:00.000Z");
  const db = getDb();
  const fields = {
    roomType: "Standar", monthlyPrice: 750000, hasAc: false, houseLocation: "front",
    verificationStatus: "verified", isActive: true, status: "available",
    dataSource: "manager", statusSource: "manager", statusUpdatedAt: Timestamp.fromDate(now),
    roomLengthM: 3, roomWidthM: 4, facilities: [], otherFacilities: ["Rak buku"],
    photos: [{ id: "test", altText: null, width: 800, height: 800 }],
  };
  await db.doc(`rooms/${code}`).set(fields);
  await db.doc("rooms/PR-02").set({ ...fields, verificationStatus: "draft" });
  await db.doc("rooms/PR-03").set({ ...fields, isActive: false });
  await db.doc("rooms/PR-04").set({ ...fields, statusSource: "simulated" });
  await db.collection("roomStatusEvents").add({
    roomCode: code, kind: "status", from: "occupied", to: "available", isSimulated: false,
    at: Timestamp.fromDate(new Date("2026-12-10T16:59:59.000Z")),
  });
  const report = { category: "water", note: "Uji internal.", reportedDay: "2026-11-15" };
  const { id } = await createMaintenanceLog({ ...report, location: code });
  await createMaintenanceLog({ ...report, location: "shared" });
  const read = async () => readPromotionPriority(await listPublicRooms(), now);

  const before = await read();
  expect(before?.groups).toEqual({
    inspect: [{ code, openCount: 1, missing: [], vacantDays: null }], complete: [], ready: [],
  });
  expect(JSON.stringify(before)).not.toContain(report.note);
  await updateMaintenanceStatus({ id, status: "done", doneDay: "2026-11-16" });
  expect((await read())?.groups).toEqual({
    inspect: [], complete: [], ready: [{ code, openCount: 0, missing: [], vacantDays: 3 }],
  });
  await setRoomStatus(code, "occupied");
  expect(await read()).toBeNull();
});
