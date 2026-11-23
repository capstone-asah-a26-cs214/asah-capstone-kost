import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE_NAME } from "@/lib/server/auth";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { roomNotFoundMessage } from "@/lib/server/rooms";
import { TestCookieStore } from "../helpers/cookie-store";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach } from "./helpers";

// room-management task 7: the room actions with a valid admin session,
// against the Firestore and Authentication emulators (R2.12, R3.7, R4.4,
// R4.8, R6.2, R6.3, R6.8, R9.2 to R9.4; K1). Every action revalidates the
// pages of the room it changed and none redirects. Without a session they
// are refused by the guard tests of project-foundation (9.10, 9.12), which
// find them without being changed. Rooms and prices are made up.

const state = vi.hoisted(() => ({ cookies: undefined as unknown, revalidated: [] as string[] }));

vi.mock("next/headers", () => ({ cookies: async () => state.cookies }));

// revalidatePath needs a Next.js request; the call itself is what R9.3 asks.
vi.mock("@/lib/server/revalidate", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/revalidate")>();
  return {
    ...actual,
    revalidateAfterRoomChange: (_input: unknown, data: { code: string }) => {
      state.revalidated.push(data.code);
    },
  };
});

const actions = await import("@/app/pengelola/(panel)/actions");

clearEmulatorBeforeEach();

beforeEach(async () => {
  state.revalidated = [];
  const account = await createTestAccount({ admin: true });
  state.cookies = new TestCookieStore({ [SESSION_COOKIE_NAME]: await sessionCookieFor(account) });
});

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);
const stored = async (code: string) => (await roomDoc(code).get()).data();

const newRoom = (code: string) => ({
  code,
  requestId: randomUUID(),
  roomType: "Standar",
  monthlyPrice: 725_000,
  facilities: ["bed", "desk"],
  otherFacilities: ["Rak buku"],
  houseLocation: "front",
  hasAc: true,
  statusSource: "manager",
  dataSource: "manager",
});

// A simulated room as a team script writes it.
async function simulatedRoom(code: string): Promise<void> {
  const now = Timestamp.now();
  await roomDoc(code).set({
    name: null,
    roomType: "Standar",
    monthlyPrice: 725_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    status: "unconfirmed",
    statusSource: "simulated",
    statusUpdatedAt: now,
    dataSource: "simulated",
    verificationStatus: "verified",
    isActive: true,
    photos: [],
    createRequestId: randomUUID(),
    createdAt: now,
    updatedAt: now,
  });
}

// Calls an action and fails the test if it redirects or throws.
async function call(action: (input: unknown) => Promise<unknown>, input: unknown): Promise<unknown> {
  try {
    return await action(input);
  } catch (error) {
    const digest = (error as { digest?: unknown }).digest;
    throw new Error(`The action threw${typeof digest === "string" ? ` (${digest})` : ""}.`);
  }
}

describe("createRoomAction (R2, K1)", () => {
  it("adds a draft room with both sources manager, and revalidates its pages", async () => {
    expect(await call(actions.createRoomAction, newRoom("b-01"))).toEqual({ ok: true, data: { code: "B-01" } });
    expect(await stored("B-01")).toMatchObject({
      dataSource: "manager",
      statusSource: "manager",
      verificationStatus: "draft",
      facilities: ["bed", "desk"],
      otherFacilities: ["Rak buku"],
    });
    expect(state.revalidated).toEqual(["B-01"]);
  });

  it.each(["interview", "simulated"])("refuses a %s source without writing or revalidating", async (source) => {
    const result = await call(actions.createRoomAction, { ...newRoom("B-02"), dataSource: source });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect(await stored("B-02")).toBeUndefined();
    expect(state.revalidated).toEqual([]);
  });

  it("answers a used code with DUPLICATE_ROOM_CODE and keeps the first room", async () => {
    await call(actions.createRoomAction, newRoom("B-03"));
    const first = await stored("B-03");
    state.revalidated = [];
    const result = await call(actions.createRoomAction, { ...newRoom("B-03"), roomType: "Besar" });
    expect(result).toMatchObject({ ok: false, error: { code: "DUPLICATE_ROOM_CODE" } });
    expect(await stored("B-03")).toEqual(first);
    expect(state.revalidated).toEqual([]);
  });
});

describe("updateRoomAction (R3, R5, K1)", () => {
  it("changes the fields sent and revalidates", async () => {
    await call(actions.createRoomAction, newRoom("U-01"));
    state.revalidated = [];
    const result = await call(actions.updateRoomAction, { code: "U-01", patch: { roomType: "Besar", verificationStatus: "verified" } });
    expect(result).toEqual({ ok: true, data: { code: "U-01" } });
    expect(await stored("U-01")).toMatchObject({ roomType: "Besar", verificationStatus: "verified" });
    expect(state.revalidated).toEqual(["U-01"]);
  });

  it("refuses a source in the change, so a simulated room keeps its labels (R3.7, R4.8)", async () => {
    await simulatedRoom("SIM-01");
    const before = await stored("SIM-01");
    for (const field of ["dataSource", "statusSource"]) {
      const result = await call(actions.updateRoomAction, { code: "SIM-01", patch: { [field]: "manager" } });
      expect(result, field).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    }
    expect(await call(actions.updateRoomAction, { code: "SIM-01", patch: { roomType: "Besar" } })).toMatchObject({ ok: true });
    expect(await stored("SIM-01")).toMatchObject({ dataSource: "simulated", statusSource: "simulated" });
    expect((await stored("SIM-01"))!.createdAt).toEqual(before!.createdAt);
  });

  it("passes the repository's answer for an unknown code, without revalidating", async () => {
    const result = await call(actions.updateRoomAction, { code: "TIDAK-ADA", patch: { roomType: "Besar" } });
    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND", message: roomNotFoundMessage("TIDAK-ADA") } });
    expect(state.revalidated).toEqual([]);
  });
});

describe("setRoomStatusAction (R4)", () => {
  it("sets the status with the status source manager, and revalidates", async () => {
    await call(actions.createRoomAction, newRoom("S-01"));
    state.revalidated = [];
    expect(await call(actions.setRoomStatusAction, { code: "S-01", status: "available" })).toEqual({ ok: true, data: { code: "S-01" } });
    expect(await stored("S-01")).toMatchObject({ status: "available", statusSource: "manager" });
    expect(state.revalidated).toEqual(["S-01"]);
  });

  it("keeps both sources of a simulated room (R4.8)", async () => {
    await simulatedRoom("SIM-02");
    expect(await call(actions.setRoomStatusAction, { code: "SIM-02", status: "occupied" })).toMatchObject({ ok: true });
    expect(await stored("SIM-02")).toMatchObject({ status: "occupied", dataSource: "simulated", statusSource: "simulated" });
  });

  it("refuses a status outside the list", async () => {
    await call(actions.createRoomAction, newRoom("S-02"));
    const result = await call(actions.setRoomStatusAction, { code: "S-02", status: "tersedia" });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION_ERROR" } });
    expect((await stored("S-02"))!.status).toBe("unconfirmed");
  });
});

describe("deactivateRoomAction and reactivateRoomAction (R6)", () => {
  it("takes a room out and brings it back as unconfirmed, revalidating each time", async () => {
    await call(actions.createRoomAction, newRoom("A-01"));
    await call(actions.updateRoomAction, { code: "A-01", patch: { verificationStatus: "verified" } });
    await call(actions.setRoomStatusAction, { code: "A-01", status: "available" });
    state.revalidated = [];

    expect(await call(actions.deactivateRoomAction, { code: "A-01" })).toEqual({ ok: true, data: { code: "A-01" } });
    expect(await stored("A-01")).toMatchObject({ isActive: false, status: "available" });
    expect(await call(actions.reactivateRoomAction, { code: "A-01" })).toEqual({ ok: true, data: { code: "A-01" } });
    expect(await stored("A-01")).toMatchObject({ isActive: true, status: "unconfirmed", verificationStatus: "verified" });
    expect(state.revalidated).toEqual(["A-01", "A-01"]);
  });

  it("answers NOT_FOUND for an unknown code without a new document (R6.7)", async () => {
    for (const action of [actions.deactivateRoomAction, actions.reactivateRoomAction]) {
      expect(await call(action, { code: "TIDAK-ADA" })).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    }
    expect((await getDb().collection("rooms").get()).size).toBe(0);
    expect(state.revalidated).toEqual([]);
  });
});
