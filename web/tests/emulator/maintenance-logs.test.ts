import { describe, expect, it } from "vitest";
import {
  MAINTENANCE_DONE_BEFORE_REPORTED_MESSAGE,
  MAINTENANCE_NOT_FOUND_MESSAGE,
  MAINTENANCE_UNKNOWN_ROOM_MESSAGE,
} from "@/lib/schemas/maintenance-log";
import { AppError } from "@/lib/server/errors";
import { getDb } from "@/lib/server/firebase";
import {
  createMaintenanceLog,
  listMaintenanceLogs,
  listMaintenanceLogsForMonth,
  listOpenMaintenanceLogs,
  MAINTENANCE_LOGS_COLLECTION,
  updateMaintenanceStatus,
} from "@/lib/server/maintenance-logs";
import { ROOMS_COLLECTION } from "@/lib/server/rooms";
import { clearEmulatorBeforeEach } from "./helpers";

// Spec maintenance-log against the Firestore emulator: creating notes (R1,
// R2.3), status changes in a transaction (R3), and the readers of the page,
// the dashboard card, and the monthly summary (R4.1, R6.1, R7.1). All notes
// here are fake.

clearEmulatorBeforeEach();

async function seedRoom(code: string): Promise<void> {
  await getDb().collection(ROOMS_COLLECTION).doc(code).set({ roomType: "Standar", isActive: false });
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("expected a rejection");
}

describe("createMaintenanceLog (R1, R2.3)", () => {
  it("stores only the allowed fields with status reported", async () => {
    await seedRoom("A-01");
    const { id } = await createMaintenanceLog({
      location: " a-01 ",
      category: "electricity",
      note: " Lampu mati. ",
      reportedDay: "2026-11-02",
    });
    const snapshot = await getDb().collection(MAINTENANCE_LOGS_COLLECTION).doc(id).get();
    const data = snapshot.data() ?? {};
    expect(Object.keys(data).sort()).toEqual([
      "category",
      "createdAt",
      "doneDay",
      "location",
      "note",
      "reportedDay",
      "status",
      "updatedAt",
    ]);
    expect(data).toMatchObject({
      location: "A-01",
      category: "electricity",
      note: "Lampu mati.",
      status: "reported",
      reportedDay: "2026-11-02",
      doneDay: null,
    });
  });

  it("accepts the shared area and an inactive room, and refuses a room that is not stored", async () => {
    await seedRoom("B-02");
    await createMaintenanceLog({ location: "shared", category: "water", note: "Pompa air lemah.", reportedDay: "2026-11-03" });
    await createMaintenanceLog({ location: "B-02", category: "furniture", note: "Lemari goyang.", reportedDay: "2026-11-03" });
    const error = await rejection(
      createMaintenanceLog({ location: "Z-99", category: "water", note: "Kran bocor.", reportedDay: "2026-11-03" }),
    );
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(error.details).toEqual([{ field: "location", message: MAINTENANCE_UNKNOWN_ROOM_MESSAGE }]);
    expect(await listMaintenanceLogs()).toHaveLength(2);
  });

  it("refuses a note with a phone number before writing", async () => {
    const error = await rejection(
      createMaintenanceLog({ location: "shared", category: "other", note: "Telp 081234567890", reportedDay: "2026-11-03" }),
    );
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(await listMaintenanceLogs()).toEqual([]);
  });
});

describe("updateMaintenanceStatus (R3)", () => {
  it("marks done with a date, refuses a date before the report, and clears it when reopened", async () => {
    const { id } = await createMaintenanceLog({
      location: "shared",
      category: "internet",
      note: "Wi-Fi putus.",
      reportedDay: "2026-11-10",
    });
    const early = await rejection(updateMaintenanceStatus({ id, status: "done", doneDay: "2026-11-09" }));
    expect(early.details).toEqual([{ field: "doneDay", message: MAINTENANCE_DONE_BEFORE_REPORTED_MESSAGE }]);

    await updateMaintenanceStatus({ id, status: "done", doneDay: "2026-11-12" });
    let [record] = await listMaintenanceLogs();
    expect(record).toMatchObject({ status: "done", doneDay: "2026-11-12", note: "Wi-Fi putus.", reportedDay: "2026-11-10" });

    await updateMaintenanceStatus({ id, status: "in_progress", doneDay: "2026-11-12" });
    [record] = await listMaintenanceLogs();
    expect(record).toMatchObject({ status: "in_progress", doneDay: null });
  });

  it("refuses a missing note", async () => {
    const error = await rejection(updateMaintenanceStatus({ id: "tidak-ada", status: "reported" }));
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe(MAINTENANCE_NOT_FOUND_MESSAGE);
  });
});

describe("readers (R4.1, R6.1, R7.1)", () => {
  it("lists newest first, the open notes, and the notes of a month once each", async () => {
    const a = await createMaintenanceLog({ location: "shared", category: "water", note: "A", reportedDay: "2026-10-30" });
    const b = await createMaintenanceLog({ location: "shared", category: "water", note: "B", reportedDay: "2026-11-05" });
    const c = await createMaintenanceLog({ location: "shared", category: "other", note: "C", reportedDay: "2026-11-20" });
    await updateMaintenanceStatus({ id: a.id, status: "done", doneDay: "2026-11-02" });
    await updateMaintenanceStatus({ id: b.id, status: "done", doneDay: "2026-11-06" });
    await updateMaintenanceStatus({ id: c.id, status: "in_progress" });
    // A damaged document is skipped.
    await getDb().collection(MAINTENANCE_LOGS_COLLECTION).add({ location: "shared", status: "reported" });

    expect((await listMaintenanceLogs()).map((log) => log.note)).toEqual(["C", "B", "A"]);
    expect((await listOpenMaintenanceLogs()).map((log) => log.note)).toEqual(["C"]);
    const november = await listMaintenanceLogsForMonth("2026-11-01", "2026-11-30");
    expect(november.map((log) => log.note).sort()).toEqual(["A", "B", "C"]);
    expect((await listMaintenanceLogsForMonth("2026-10-01", "2026-10-31")).map((log) => log.note)).toEqual(["A"]);
  });
});
