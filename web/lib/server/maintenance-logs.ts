import "server-only";

import { toFieldErrors } from "@/lib/schemas/errors";
import {
  createMaintenanceLogSchema,
  isMaintenanceCategory,
  isMaintenanceStatus,
  MAINTENANCE_DONE_BEFORE_REPORTED_MESSAGE,
  MAINTENANCE_INVALID_MESSAGE,
  MAINTENANCE_LIST_LIMIT,
  MAINTENANCE_NOT_FOUND_MESSAGE,
  MAINTENANCE_UNKNOWN_ROOM_MESSAGE,
  OPEN_MAINTENANCE_STATUSES,
  SHARED_LOCATION,
  updateMaintenanceStatusSchema,
  type MaintenanceLog,
} from "@/lib/schemas/maintenance-log";
import { isCalendarDate } from "@/lib/schemas/kost-profile";
import { AppError } from "./errors";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreRead, firestoreWrite } from "./firestore-call";
import { getAdminRoom } from "./rooms";

// Repository of the room maintenance notes (spec maintenance-log, keputusan
// pemilik repo 8 Desember 2026). Collection maintenanceLogs: location,
// category, note, status, reportedDay, doneDay, createdAt, updatedAt — no
// tenant name, contact, or cost. Security rules deny all client access. No
// composite index: single-field orders, ranges, and an "in" filter only.
// Documents are never deleted. The note text is never logged (R8.2).

export const MAINTENANCE_LOGS_COLLECTION = "maintenanceLogs";

function logsCollection() {
  return getDb().collection(MAINTENANCE_LOGS_COLLECTION);
}

function toIso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

// A document of an unknown shape is skipped, never a failed page.
function toMaintenanceLog(id: string, data: Record<string, unknown> | undefined): MaintenanceLog | null {
  if (!data) return null;
  const { location, category, note, status, reportedDay, doneDay } = data;
  if (typeof location !== "string" || location === "") return null;
  if (!isMaintenanceCategory(category) || !isMaintenanceStatus(status)) return null;
  if (typeof note !== "string" || typeof reportedDay !== "string" || !isCalendarDate(reportedDay)) return null;
  return {
    id,
    location,
    category,
    note,
    status,
    reportedDay,
    doneDay: status === "done" && typeof doneDay === "string" && isCalendarDate(doneDay) ? doneDay : null,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

function newestFirst(a: MaintenanceLog, b: MaintenanceLog): number {
  if (a.reportedDay !== b.reportedDay) return a.reportedDay < b.reportedDay ? 1 : -1;
  const createdA = a.createdAt ?? "";
  const createdB = b.createdAt ?? "";
  if (createdA !== createdB) return createdA < createdB ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function toLogs(docs: readonly { id: string; data: () => Record<string, unknown> }[]): MaintenanceLog[] {
  const logs: MaintenanceLog[] = [];
  for (const doc of docs) {
    const log = toMaintenanceLog(doc.id, doc.data());
    if (log) logs.push(log);
  }
  return logs;
}

// R4.1: the newest records, at most 500, newest report first.
export async function listMaintenanceLogs(limit: number = MAINTENANCE_LIST_LIMIT): Promise<MaintenanceLog[]> {
  const snapshot = await firestoreRead(() => logsCollection().orderBy("reportedDay", "desc").limit(limit).get());
  return toLogs(snapshot.docs).sort(newestFirst);
}

// R6.1: every record not yet done, for the dashboard card.
export async function listOpenMaintenanceLogs(): Promise<MaintenanceLog[]> {
  const snapshot = await firestoreRead(() =>
    logsCollection().where("status", "in", [...OPEN_MAINTENANCE_STATUSES]).get(),
  );
  return toLogs(snapshot.docs).sort(newestFirst);
}

// R7.1: records reported or done between start and end (WIB dates), from two
// single-field range queries joined by ID.
export async function listMaintenanceLogsForMonth(start: string, end: string): Promise<MaintenanceLog[]> {
  const [reported, done] = await Promise.all([
    firestoreRead(() => logsCollection().where("reportedDay", ">=", start).where("reportedDay", "<=", end).get()),
    firestoreRead(() => logsCollection().where("doneDay", ">=", start).where("doneDay", "<=", end).get()),
  ]);
  const byId = new Map<string, MaintenanceLog>();
  for (const log of [...toLogs(reported.docs), ...toLogs(done.docs)]) byId.set(log.id, log);
  return [...byId.values()].sort(newestFirst);
}

function invalid(field: string, message: string): AppError {
  return new AppError("VALIDATION_ERROR", MAINTENANCE_INVALID_MESSAGE, [{ field, message }]);
}

// R1.1-R1.2, R2.3: a new record, status "reported". A room code must name a
// stored room (active or not). The room is read through the room repository
// before the write: the repository can never delete a room (6.15), so a room
// found here still exists when the note is written.
export async function createMaintenanceLog(input: unknown): Promise<{ id: string }> {
  const parsed = createMaintenanceLogSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", MAINTENANCE_INVALID_MESSAGE, toFieldErrors(parsed.error));
  }
  const { location, category, note, reportedDay } = parsed.data;
  if (location !== SHARED_LOCATION && (await getAdminRoom(location)) === null) {
    throw invalid("location", MAINTENANCE_UNKNOWN_ROOM_MESSAGE);
  }
  const ref = logsCollection().doc();
  const now = serverTimestamp();
  await firestoreWrite(() =>
    ref.create({
      location,
      category,
      note,
      status: "reported",
      reportedDay,
      doneDay: null,
      createdAt: now,
      updatedAt: now,
    }),
  );
  return { id: ref.id };
}

// R3: changes the status in one transaction; "done" needs a done date not
// before the report date; any other status clears it.
export async function updateMaintenanceStatus(input: unknown): Promise<{ id: string }> {
  const parsed = updateMaintenanceStatusSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", MAINTENANCE_INVALID_MESSAGE, toFieldErrors(parsed.error));
  }
  const { id, status, doneDay } = parsed.data;
  const ref = logsCollection().doc(id);
  await firestoreWrite(() =>
    getDb().runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      const current = snapshot.exists ? toMaintenanceLog(snapshot.id, snapshot.data()) : null;
      if (!current) throw new AppError("NOT_FOUND", MAINTENANCE_NOT_FOUND_MESSAGE);
      if (status === "done" && doneDay !== null && doneDay < current.reportedDay) {
        throw invalid("doneDay", MAINTENANCE_DONE_BEFORE_REPORTED_MESSAGE);
      }
      transaction.update(ref, {
        status,
        doneDay: status === "done" ? doneDay : null,
        updatedAt: serverTimestamp(),
      });
    }),
  );
  return { id };
}
