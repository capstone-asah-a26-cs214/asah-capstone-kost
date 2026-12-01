import "server-only";

import { getDb, Timestamp, type FieldValue, type Transaction } from "./firebase";
import { firestoreRead } from "./firestore-call";

// Transactional room status history for business-indicators (R1.1, R1.2; BI1).
// Every status, verification, active/inactive, or creation write in rooms.ts
// calls writeRoomStatusEvent() inside the same Firestore transaction, storing
// only room state metadata — never UID, email, or tenant personal data.

export const ROOM_STATUS_EVENTS_COLLECTION = "roomStatusEvents";

export const ROOM_STATUS_EVENT_KINDS = ["created", "status", "verified", "active"] as const;
export type RoomStatusEventKind = (typeof ROOM_STATUS_EVENT_KINDS)[number];

export type RoomStatusEventWrite = {
  roomCode: string;
  kind: RoomStatusEventKind;
  from: string | null;
  to: string;
  at: FieldValue;
  isSimulated: boolean;
};

export type RoomStatusEvent = {
  id: string;
  roomCode: string;
  kind: RoomStatusEventKind;
  from: string | null;
  to: string;
  at: string | null;
  isSimulated: boolean;
};

// Appends one event document inside the caller's Firestore transaction (R1.1).
// Uses an auto-generated document ID and an allow-list of 6 fields so no
// personal data or caller extras can ever enter the collection.
export function writeRoomStatusEvent(transaction: Transaction, event: RoomStatusEventWrite): void {
  const ref = getDb().collection(ROOM_STATUS_EVENTS_COLLECTION).doc();
  transaction.create(ref, {
    roomCode: event.roomCode,
    kind: event.kind,
    from: event.from,
    to: event.to,
    at: event.at,
    isSimulated: event.isSimulated === true,
  });
}

function toIsoString(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function isEventKind(value: unknown): value is RoomStatusEventKind {
  return typeof value === "string" && (ROOM_STATUS_EVENT_KINDS as readonly string[]).includes(value);
}

function compareEvents(a: RoomStatusEvent, b: RoomStatusEvent): number {
  const timeA = a.at ?? "";
  const timeB = b.at ?? "";
  if (timeA !== timeB) return timeA < timeB ? -1 : 1;
  if (a.roomCode !== b.roomCode) return a.roomCode < b.roomCode ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

// Reads the whole collection once without composite indexes and sorts in memory
// (design business-indicators; small UMKM dataset). Firestore out of reach
// fails with SERVICE_UNAVAILABLE.
export async function listRoomStatusEvents(): Promise<RoomStatusEvent[]> {
  const collection = getDb().collection(ROOM_STATUS_EVENTS_COLLECTION);
  const snapshot = await firestoreRead(() => collection.get());
  const events: RoomStatusEvent[] = [];
  for (const doc of snapshot.docs) {
    const data = doc.data();
    if (typeof data.roomCode !== "string" || !isEventKind(data.kind) || typeof data.to !== "string") {
      continue;
    }
    events.push({
      id: doc.id,
      roomCode: data.roomCode,
      kind: data.kind,
      from: typeof data.from === "string" ? data.from : null,
      to: data.to,
      at: toIsoString(data.at),
      isSimulated: data.isSimulated === true,
    });
  }
  return events.sort(compareEvents);
}
