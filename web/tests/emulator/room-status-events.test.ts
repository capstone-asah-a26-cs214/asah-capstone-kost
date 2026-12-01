import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FIRESTORE_READ_TIMEOUT_MS } from "@/lib/server/firestore-call";
import {
  listRoomStatusEvents,
  ROOM_STATUS_EVENTS_COLLECTION,
} from "@/lib/server/room-status-events";
import {
  createRoom,
  deactivateRoom,
  reactivateRoom,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID } from "./helpers";
import { findClosedPort } from "./unreachable-auth";

// business-indicators Task 1 (R1.1, R1.2; BI1): transactional roomStatusEvents
// recorded alongside every room lifecycle write in rooms.ts, without UID,
// email, or tenant personal data.

const fakes = vi.hoisted(() => ({ db: null as Firestore | null }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getDb: () => fakes.db ?? actual.getDb(),
  };
});

let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "events-unreachable-firestore");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${port}`;
  try {
    unreachableDb = getFirestore(unreachableApp);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  await deleteApp(unreachableApp);
});

clearEmulatorBeforeEach();

beforeEach(() => {
  fakes.db = null;
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 15));

function newRoomInput(overrides: Record<string, unknown> = {}) {
  return {
    code: "EV-01",
    requestId: randomUUID(),
    name: null,
    roomType: "Standar",
    monthlyPrice: 800_000,
    facilities: ["bed"],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: true,
    statusSource: "manager",
    dataSource: "manager",
    ...overrides,
  };
}

async function rawEvents() {
  const snap = await getDb().collection(ROOM_STATUS_EVENTS_COLLECTION).get();
  return snap.docs.map((doc) => ({ id: doc.id, data: doc.data() }));
}

describe("transactional roomStatusEvents writes (R1.1, R1.2; BI1)", () => {
  it("records created, verified, status, active->inactive, and inactive->active in order with exact allowed fields and server timestamps", async () => {
    await createRoom(newRoomInput({ code: "EV-01" }));
    await tick();
    await updateRoom("EV-01", { verificationStatus: "verified" });
    await tick();
    await setRoomStatus("EV-01", "available");
    await tick();
    await setRoomStatus("EV-01", "occupied");
    await tick();
    await deactivateRoom("EV-01");
    await tick();
    await reactivateRoom("EV-01");

    const docs = await rawEvents();
    expect(docs).toHaveLength(6);
    for (const { data } of docs) {
      expect(Object.keys(data).sort()).toEqual(["at", "from", "isSimulated", "kind", "roomCode", "to"]);
      expect(data.at).toBeInstanceOf(Timestamp);
      expect(data).not.toHaveProperty("uid");
      expect(data).not.toHaveProperty("email");
    }

    const events = await listRoomStatusEvents();
    expect(events.map(({ roomCode, kind, from, to, isSimulated }) => ({ roomCode, kind, from, to, isSimulated }))).toEqual([
      { roomCode: "EV-01", kind: "created", from: null, to: "unconfirmed", isSimulated: false },
      { roomCode: "EV-01", kind: "verified", from: "draft", to: "verified", isSimulated: false },
      { roomCode: "EV-01", kind: "status", from: "unconfirmed", to: "available", isSimulated: false },
      { roomCode: "EV-01", kind: "status", from: "available", to: "occupied", isSimulated: false },
      { roomCode: "EV-01", kind: "active", from: "active", to: "inactive", isSimulated: false },
      { roomCode: "EV-01", kind: "active", from: "inactive", to: "active", isSimulated: false },
    ]);
  });

  it("copies isSimulated=true when either dataSource or statusSource is simulated", async () => {
    await createRoom(newRoomInput({ code: "SIM-1", dataSource: "simulated", statusSource: "manager" }));
    await setRoomStatus("SIM-1", "available");
    await createRoom(newRoomInput({ code: "SIM-2", dataSource: "manager", statusSource: "simulated" }));

    const events = await listRoomStatusEvents();
    expect(events.every((event) => event.isSimulated === true)).toBe(true);
    expect(events.map((event) => `${event.roomCode}:${event.kind}`)).toContain("SIM-1:created");
    expect(events.map((event) => `${event.roomCode}:${event.kind}`)).toContain("SIM-1:status");
    expect(events.map((event) => `${event.roomCode}:${event.kind}`)).toContain("SIM-2:created");
  });

  it("writes no extra event on idempotent retries, non-verification updates, or failed writes (R1.2)", async () => {
    const first = newRoomInput({ code: "EV-02" });
    await createRoom(first);
    // Same requestId retry succeeds without duplicate event.
    await createRoom(first);
    // Different requestId fails with DUPLICATE_ROOM_CODE and leaves no extra event.
    await expect(createRoom(newRoomInput({ code: "EV-02" }))).rejects.toMatchObject({
      code: "DUPLICATE_ROOM_CODE",
    });
    // Non-verification update leaves no event.
    await updateRoom("EV-02", { roomType: "Besar" });
    // Same verificationStatus patch leaves no event.
    await updateRoom("EV-02", { verificationStatus: "draft" });
    // Invalid verification without price fails and leaves no event.
    await updateRoom("EV-02", { monthlyPrice: null });
    await expect(updateRoom("EV-02", { verificationStatus: "verified" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    // Reactivating an already active room writes no event.
    await reactivateRoom("EV-02");
    // Deactivating twice writes only one active->inactive event.
    await deactivateRoom("EV-02");
    await deactivateRoom("EV-02");
    // Unknown room fails without writing any event.
    await expect(setRoomStatus("TIDAK-ADA", "available")).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(deactivateRoom("TIDAK-ADA")).rejects.toMatchObject({ code: "NOT_FOUND" });

    const events = await listRoomStatusEvents();
    expect(events.map(({ kind, from, to }) => ({ kind, from, to }))).toEqual([
      { kind: "created", from: null, to: "unconfirmed" },
      { kind: "active", from: "active", to: "inactive" },
    ]);
  });

  it("fails listRoomStatusEvents with SERVICE_UNAVAILABLE at the read deadline when Firestore is unreachable", async () => {
    fakes.db = unreachableDb;
    const { result, ms } = await timeCall(() => withShortDeadlines(() => listRoomStatusEvents()));
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
  });
});
