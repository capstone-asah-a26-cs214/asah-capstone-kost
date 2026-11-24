import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/whatsapp-clicks/route";
import { dayWindow, wibDate } from "@/lib/server/day";
import { AppError } from "@/lib/server/errors";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { FIRESTORE_READ_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { createRoom, deactivateRoom, updateRoom } from "@/lib/server/rooms";
import {
  getMostAskedRooms,
  MOST_ASKED_COUNT_LABEL,
  MOST_ASKED_EMPTY_MESSAGE,
  MOST_ASKED_LIMIT,
  MOST_ASKED_SOURCE_LABEL,
  WHATSAPP_CLICK_DAYS_COLLECTION,
  type MostAskedRooms,
} from "@/lib/server/whatsapp-clicks";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach, clearFirestore, EMULATOR_PROJECT_ID } from "./helpers";
import { findClosedPort } from "./unreachable-auth";

// Task 43: getMostAskedRooms (requirement 16) against the Firestore emulator.
// Day documents are written straight into the emulator; every room is made
// up. `now` is passed in, so the window is fixed for each test.

const fakes = vi.hoisted(() => ({ db: null as Firestore | null }));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getDb: () => fakes.db ?? actual.getDb() };
});

let unreachableApp: App;
let unreachableDb: Firestore;

beforeAll(async () => {
  const port = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "most-asked-unreachable-firestore");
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

// 10.00 WIB on 21 November 2026: the window is 23 October to 21 November.
const NOW = new Date("2026-11-21T03:00:00Z");
const PERIOD = { start: "2026-10-23", end: "2026-11-21", days: 30 };

type RoomState = "public" | "draft" | "inactive";

async function makeRoom(
  code: string,
  state: RoomState = "public",
  fields: {
    dataSource?: "manager" | "simulated";
    statusSource?: "manager" | "simulated";
    name?: string;
    roomType?: string;
  } = {},
): Promise<void> {
  await createRoom({
    code,
    requestId: randomUUID(),
    name: fields.name,
    roomType: fields.roomType ?? "Standar",
    monthlyPrice: 700_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: false,
    statusSource: fields.statusSource ?? "manager",
    dataSource: fields.dataSource ?? "manager",
  });
  if (state !== "draft") await updateRoom(code, { verificationStatus: "verified" });
  if (state === "inactive") await deactivateRoom(code);
}

async function setDay(day: string, counts: Record<string, unknown>): Promise<void> {
  await getDb()
    .collection(WHATSAPP_CLICK_DAYS_COLLECTION)
    .doc(day)
    .set({ counts, updatedAt: Timestamp.fromMillis(Date.parse(`${day}T05:00:00Z`)) });
}

function ranked(result: MostAskedRooms) {
  return result.rooms.map(({ rank, code, whatsappClicks }) => ({ rank, code, whatsappClicks }));
}

describe("order and ties (16.1, 16.3, 16.4, 16.13)", () => {
  it("sums each room over the window and orders by the larger count", async () => {
    for (const code of ["M-01", "M-02", "M-03"]) await makeRoom(code);
    await setDay("2026-11-21", { "M-01": 1, "M-02": 4 });
    await setDay("2026-11-01", { "M-01": 2, "M-03": 1 });
    await setDay("2026-10-23", { "M-03": 1 });
    const result = await getMostAskedRooms(NOW);
    expect(result.state).toBe("ranked");
    expect(ranked(result)).toEqual([
      { rank: 1, code: "M-02", whatsappClicks: 4 },
      { rank: 2, code: "M-01", whatsappClicks: 3 },
      { rank: 3, code: "M-03", whatsappClicks: 2 },
    ]);
    expect(result.period).toEqual(PERIOD);
  });

  it("gives tied rooms the same rank, ordered by code, inside the three", async () => {
    for (const code of ["M-12", "M-10", "M-11"]) await makeRoom(code);
    await setDay("2026-11-20", { "M-12": 5, "M-10": 5, "M-11": 3 });
    expect(ranked(await getMostAskedRooms(NOW))).toEqual([
      { rank: 1, code: "M-10", whatsappClicks: 5 },
      { rank: 1, code: "M-12", whatsappClicks: 5 },
      { rank: 3, code: "M-11", whatsappClicks: 3 },
    ]);
  });

  it("cuts a tie at the edge of the three by code, keeping the larger count first", async () => {
    for (const code of ["M-20", "M-21", "M-22", "M-23", "M-24"]) await makeRoom(code);
    await setDay("2026-11-19", { "M-24": 4, "M-23": 4, "M-21": 4, "M-22": 5, "M-20": 1 });
    expect(MOST_ASKED_LIMIT).toBe(3);
    expect(ranked(await getMostAskedRooms(NOW))).toEqual([
      { rank: 1, code: "M-22", whatsappClicks: 5 },
      { rank: 2, code: "M-21", whatsappClicks: 4 },
      { rank: 2, code: "M-23", whatsappClicks: 4 },
    ]);
  });

  it("keeps three rooms when more than three share the top count", async () => {
    for (const code of ["M-34", "M-31", "M-33", "M-32"]) await makeRoom(code);
    await setDay("2026-11-18", { "M-34": 2, "M-31": 2, "M-33": 2, "M-32": 2 });
    expect(ranked(await getMostAskedRooms(NOW))).toEqual([
      { rank: 1, code: "M-31", whatsappClicks: 2 },
      { rank: 1, code: "M-32", whatsappClicks: 2 },
      { rank: 1, code: "M-33", whatsappClicks: 2 },
    ]);
  });

  it("returns the room's name and type with the count", async () => {
    await makeRoom("M-40", "public", { name: "Kamar Contoh", roomType: "Besar" });
    await setDay("2026-11-21", { "M-40": 1 });
    expect((await getMostAskedRooms(NOW)).rooms).toEqual([
      { rank: 1, code: "M-40", name: "Kamar Contoh", roomType: "Besar", whatsappClicks: 1, isSimulated: false },
    ]);
  });
});

describe("which rooms may appear (16.2, 16.3, 16.9)", () => {
  it("leaves out rooms that are now a draft or inactive, and codes nobody knows", async () => {
    await makeRoom("M-50");
    await makeRoom("M-51", "draft");
    await makeRoom("M-52", "inactive");
    await setDay("2026-11-21", { "M-50": 1, "M-51": 9, "M-52": 8, "M-99": 7 });
    expect(ranked(await getMostAskedRooms(NOW))).toEqual([{ rank: 1, code: "M-50", whatsappClicks: 1 }]);
  });

  it("drops a room as soon as it stops being public, though its clicks stay in the day documents", async () => {
    await makeRoom("M-53");
    await setDay("2026-11-21", { "M-53": 2 });
    expect(ranked(await getMostAskedRooms(NOW))).toHaveLength(1);
    await updateRoom("M-53", { verificationStatus: "draft" });
    expect((await getMostAskedRooms(NOW)).rooms).toEqual([]);
    const day = await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).doc("2026-11-21").get();
    expect(day.data()?.counts).toEqual({ "M-53": 2 });
  });

  it("never lists a room with zero clicks, and ignores counts that are not positive whole numbers", async () => {
    for (const code of ["M-60", "M-61", "M-62", "M-63", "M-64", "M-65"]) await makeRoom(code);
    await setDay("2026-11-21", { "M-60": 0, "M-61": -3, "M-62": 1.5, "M-63": "7", "M-64": null, "M-65": 1 });
    expect(ranked(await getMostAskedRooms(NOW))).toEqual([{ rank: 1, code: "M-65", whatsappClicks: 1 }]);
  });

  it("orders simulated rooms by their clicks like any other, and ignores the room status", async () => {
    await makeRoom("M-70", "public", { dataSource: "simulated" });
    await makeRoom("M-71");
    await makeRoom("M-72");
    await getDb().collection("rooms").doc("M-71").update({ status: "available" });
    await setDay("2026-11-21", { "M-70": 3, "M-71": 1, "M-72": 2 });
    expect(ranked(await getMostAskedRooms(NOW)).map((room) => room.code)).toEqual(["M-70", "M-72", "M-71"]);
  });
});

// popular-rooms task 2 (R5.5, R5.6, P1, CP5): the result marks simulated
// rooms for their label, and the mark never moves a room.
describe("the simulation mark of a room (popular-rooms P1)", () => {
  it("is true for a room with simulated data or a simulated status, and false otherwise", async () => {
    await makeRoom("M-80");
    await makeRoom("M-81", "public", { dataSource: "simulated" });
    await makeRoom("M-82", "public", { statusSource: "simulated" });
    await setDay("2026-11-21", { "M-80": 3, "M-81": 2, "M-82": 1 });
    const marks = (await getMostAskedRooms(NOW)).rooms.map(({ code, isSimulated }) => ({ code, isSimulated }));
    expect(marks).toEqual([
      { code: "M-80", isSimulated: false },
      { code: "M-81", isSimulated: true },
      { code: "M-82", isSimulated: true },
    ]);
  });

  it("CP5: gives the same order and ranks for the same clicks, whichever rooms are simulated", async () => {
    const counts = { "M-90": 4, "M-91": 4, "M-92": 2, "M-93": 1 };
    const codes = Object.keys(counts);
    // Every way to mark the four rooms as simulated or not: 16 runs.
    const outcomes = new Set<string>();
    for (let mask = 0; mask < 1 << codes.length; mask += 1) {
      await clearFirestore();
      for (const [index, code] of codes.entries()) {
        await makeRoom(code, "public", { dataSource: mask & (1 << index) ? "simulated" : "manager" });
      }
      await setDay("2026-11-21", counts);
      const result = await getMostAskedRooms(NOW);
      expect(result.rooms.map((room) => room.isSimulated)).toEqual(
        result.rooms.map((room) => Boolean(mask & (1 << codes.indexOf(room.code)))),
      );
      outcomes.add(JSON.stringify(ranked(result)));
    }
    expect([...outcomes]).toEqual([
      JSON.stringify([
        { rank: 1, code: "M-90", whatsappClicks: 4 },
        { rank: 1, code: "M-91", whatsappClicks: 4 },
        { rank: 3, code: "M-92", whatsappClicks: 2 },
      ]),
    ]);
  });
});

describe("the empty state (16.6)", () => {
  it("is a clear empty result with the same period and labels when there are no clicks", async () => {
    await makeRoom("M-80");
    const empty = await getMostAskedRooms(NOW);
    expect(empty).toEqual({
      state: "empty",
      rooms: [],
      period: PERIOD,
      sourceLabel: MOST_ASKED_SOURCE_LABEL,
      countLabel: MOST_ASKED_COUNT_LABEL,
      emptyMessage: MOST_ASKED_EMPTY_MESSAGE,
    });

    await setDay("2026-11-21", { "M-80": 1 });
    const filled = await getMostAskedRooms(NOW);
    expect(filled.state).toBe("ranked");
    expect(filled.period).toEqual(empty.period);
    expect(filled.sourceLabel).toBe(empty.sourceLabel);
    expect(filled.emptyMessage).toBe(empty.emptyMessage);
  });

  it("is empty too when the only clicks belong to rooms that are not public, or fall outside the window", async () => {
    await makeRoom("M-81", "draft");
    await makeRoom("M-82");
    await setDay("2026-11-21", { "M-81": 5 });
    await setDay("2026-10-22", { "M-82": 5 });
    const result = await getMostAskedRooms(NOW);
    expect(result.state).toBe("empty");
    expect(result.rooms).toEqual([]);
    expect(result.period).toEqual(PERIOD);
  });
});

describe("labels speak of WhatsApp button clicks only (CLAUDE.md section 7, 16.10, 16.11)", () => {
  it("names the source and the count as clicks of the WhatsApp button", () => {
    expect(MOST_ASKED_SOURCE_LABEL).toMatch(/klik tombol WhatsApp/);
    expect(MOST_ASKED_COUNT_LABEL).toMatch(/klik tombol WhatsApp/);
    expect(MOST_ASKED_EMPTY_MESSAGE).toMatch(/klik tombol WhatsApp/);
  });

  it("never calls the count interest, renting, or popularity, in text or in field names", async () => {
    await makeRoom("M-90");
    await setDay("2026-11-21", { "M-90": 2 });
    const forbidden = /minat|peminat|sewa|penyewa|terlaris|laris|diminati|booking|pesan kamar|popular|populer|interest|rent/i;
    for (const result of [await getMostAskedRooms(NOW), await getMostAskedRooms(new Date("2030-01-01T00:00:00Z"))]) {
      expect(JSON.stringify(result)).not.toMatch(forbidden);
    }
  });
});

describe("the window of 30 WIB days (16.7, 16.8)", () => {
  it("counts the 30th day back and not the 31st, and moves at 17.00.00 UTC", async () => {
    await makeRoom("M-A1");
    await setDay("2026-10-23", { "M-A1": 4 });
    await setDay("2026-10-22", { "M-A1": 100 });
    const lastMoment = new Date("2026-11-21T16:59:59.999Z");
    const nextDay = new Date("2026-11-21T17:00:00.000Z");
    expect(ranked(await getMostAskedRooms(lastMoment))).toEqual([{ rank: 1, code: "M-A1", whatsappClicks: 4 }]);
    const moved = await getMostAskedRooms(nextDay);
    expect(moved.period).toEqual({ start: "2026-10-24", end: "2026-11-22", days: 30 });
    expect(moved.state).toBe("empty");
  });

  it("counts a click recorded through the route on the next call", async () => {
    await makeRoom("M-B1");
    const before = await getMostAskedRooms();
    expect(before.state).toBe("empty");
    const response = await POST(
      new Request("https://kost.example.test/api/whatsapp-clicks", {
        method: "POST",
        headers: { host: "kost.example.test", "content-type": "text/plain;charset=UTF-8" },
        body: JSON.stringify({ room_code: "M-B1" }),
      }),
    );
    expect(response.status).toBe(204);
    const after = await getMostAskedRooms();
    expect(ranked(after)).toEqual([{ rank: 1, code: "M-B1", whatsappClicks: 1 }]);
    expect(after.period.end).toBe(wibDate());
  });

  it("gives numbers anyone can recount from the day documents", async () => {
    const codes = ["M-C1", "M-C2", "M-C3", "M-C4"];
    for (const code of codes) await makeRoom(code);
    const window = dayWindow(NOW);
    // A spread of made-up counts over the window and the days around it.
    for (let index = -3; index < 33; index += 1) {
      const day = new Date(Date.parse(`${window.start}T12:00:00Z`) + index * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);
      await setDay(day, { "M-C1": (index * 7) % 5, "M-C2": index % 3, "M-C3": index === 10 ? 40 : 0, "M-C4": 1 });
    }

    const snapshot = await getDb().collection(WHATSAPP_CLICK_DAYS_COLLECTION).get();
    const sums = new Map<string, number>();
    for (const doc of snapshot.docs) {
      if (!window.days.includes(doc.id)) continue;
      for (const [code, value] of Object.entries((doc.data().counts ?? {}) as Record<string, number>)) {
        if (Number.isInteger(value) && value > 0) sums.set(code, (sums.get(code) ?? 0) + value);
      }
    }
    const expected = [...sums.entries()]
      .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
      .slice(0, 3)
      .map(([code, whatsappClicks]) => ({ code, whatsappClicks }));

    const result = await getMostAskedRooms(NOW);
    expect(result.rooms.map(({ code, whatsappClicks }) => ({ code, whatsappClicks }))).toEqual(expected);
  });
});

describe("Firestore out of reach", () => {
  it("fails with SERVICE_UNAVAILABLE at the read deadline instead of looking like no clicks", async () => {
    fakes.db = unreachableDb;
    const { result, ms } = await timeCall(() => withShortDeadlines(() => getMostAskedRooms(NOW)));
    expect(result.status).toBe("rejected");
    const error = (result as PromiseRejectedResult).reason;
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
  });
});
