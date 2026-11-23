import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import {
  firestoreRead,
  FIRESTORE_READ_TIMEOUT_MS,
  FIRESTORE_WRITE_TIMEOUT_MS,
} from "@/lib/server/firestore-call";
import {
  addRoomPhoto,
  createRoom,
  deactivateRoom,
  getPublicRoom,
  getRoomSummary,
  getAdminRoom,
  listAdminRooms,
  listPublicRooms,
  reactivateRoom,
  removeRoomPhoto,
  reorderRoomPhotos,
  setRoomPhotoAltText,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";
import { timeCall } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID } from "./helpers";

// Requirements 6.18 and 6.21: when Firestore cannot be reached, the repository
// fails with SERVICE_UNAVAILABLE within its deadline and never reports success.
// Without the deadlines the client retries a commit for up to 10 minutes
// (test note 11-m2). Each timed call runs with the short test deadlines
// (21.9, T32): 200 ms to read and 300 ms to write.
//
// The repository gets its Firestore from lib/server/firebase.ts. Here that
// module returns a Firestore that points at a closed port. The Firestore
// client always prefers FIRESTORE_EMULATOR_HOST over settings({ host }), so
// the variable is changed only while that instance is created.

const unreachable = vi.hoisted(() => ({ db: undefined as Firestore | undefined }));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getDb: () => unreachable.db! };
});

const { getDb: getReachableDb } =
  await vi.importActual<typeof import("@/lib/server/firebase")>("@/lib/server/firebase");

let app: App;
let closedPort: number;

// A port that was free a moment ago and has nothing listening on it now.
function findClosedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

beforeAll(async () => {
  closedPort = await findClosedPort();
  app = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "unreachable-firestore");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${closedPort}`;
  try {
    unreachable.db = getFirestore(app);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  if (app) await deleteApp(app);
});

clearEmulatorBeforeEach();

const room = {
  code: "U-01",
  requestId: "6b0f7c1e-2d4a-4e8b-9c3f-5a7d9e1b3c5f",
  roomType: "Standar",
  monthlyPrice: 750_000,
  facilities: [],
  otherFacilities: [],
  houseLocation: "front",
  hasAc: true,
  statusSource: "manager",
  dataSource: "manager",
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  const error = await promise.then(
    () => {
      throw new Error("Expected the call to fail.");
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

// The rejection of a timed call, which must be an AppError.
function rejectionOf(result: PromiseSettledResult<unknown>): AppError {
  expect(result.status).toBe("rejected");
  const error = (result as PromiseRejectedResult).reason;
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe("control: the replaced Firestore really cannot be reached", () => {
  it("times out a plain read at the read deadline, while the emulator still answers", async () => {
    const { result, ms } = await timeCall(() =>
      withShortDeadlines(() => firestoreRead(() => unreachable.db!.doc("rooms/U-01").get())),
    );
    console.info(`firestoreRead against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({ code: "SERVICE_UNAVAILABLE" });
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
    await expect(getReachableDb().doc("rooms/U-01").get()).resolves.toMatchObject({ exists: false });
  });
});

describe("createRoom when Firestore cannot be reached (6.18)", () => {
  it("fails with SERVICE_UNAVAILABLE at the write deadline and writes nothing", async () => {
    const { result, ms } = await timeCall(() => withShortDeadlines(() => createRoom(room)));
    const error = rejectionOf(result);
    console.info(`createRoom against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);

    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
    expect(error.details).toBeUndefined();
    expect((await getReachableDb().doc("rooms/U-01").get()).exists).toBe(false);
  });

  it("still reports invalid input as VALIDATION_ERROR, before reaching Firestore", async () => {
    const error = await rejection(createRoom({ ...room, monthlyPrice: -1 }));
    expect(error.code).toBe("VALIDATION_ERROR");
  });
});

describe("updateRoom when Firestore cannot be reached (6.21)", () => {
  it("fails with SERVICE_UNAVAILABLE at the write deadline", async () => {
    const { result, ms } = await timeCall(() =>
      withShortDeadlines(() => updateRoom("U-01", { roomType: "Besar" })),
    );
    const error = rejectionOf(result);
    console.info(`updateRoom against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);

    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
    expect((await getReachableDb().doc("rooms/U-01").get()).exists).toBe(false);
  });
});

describe("addRoomPhoto when Firestore cannot be reached (6.21)", () => {
  it("fails with SERVICE_UNAVAILABLE at the write deadline", async () => {
    const { result, ms } = await timeCall(() =>
      withShortDeadlines(() =>
        addRoomPhoto("U-01", { id: randomUUID(), altText: null, width: 1280, height: 960 }),
      ),
    );
    const error = rejectionOf(result);
    console.info(`addRoomPhoto against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
  });
});

describe("status change and deactivation when Firestore cannot be reached (6.18, 6.21)", () => {
  it.each([
    ["setRoomStatus", () => setRoomStatus("U-01", "available")],
    ["deactivateRoom", () => deactivateRoom("U-01")],
    // room-management task 5.
    ["reactivateRoom", () => reactivateRoom("U-01")],
    // room-management tasks 6 and 8: the photo operations the actions call.
    ["removeRoomPhoto", async () => void (await removeRoomPhoto("U-01", "foto-1"))],
    ["reorderRoomPhotos", () => reorderRoomPhotos("U-01", ["foto-1"])],
    ["setRoomPhotoAltText", () => setRoomPhotoAltText("U-01", "foto-1", "Teks")],
  ])("fails %s with SERVICE_UNAVAILABLE at the write deadline", async (name, call) => {
    const { result, ms } = await timeCall(() => withShortDeadlines(call));
    const error = rejectionOf(result);
    console.info(`${name} against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expectShortDeadline(ms, FIRESTORE_WRITE_TIMEOUT_MS);
    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
  });
});

describe("manager reads when Firestore cannot be reached (7.8, 6.21)", () => {
  it.each([
    ["listAdminRooms", (): Promise<unknown> => listAdminRooms()],
    ["getAdminRoom", (): Promise<unknown> => getAdminRoom("U-01")],
    ["getRoomSummary", (): Promise<unknown> => getRoomSummary()],
  ])("fails %s with SERVICE_UNAVAILABLE at the read deadline, not with an empty result", async (name, call) => {
    const { result, ms } = await timeCall(() => withShortDeadlines(call));
    const error = rejectionOf(result);
    console.info(`${name} against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
    expect(error.code).toBe("SERVICE_UNAVAILABLE");
    expect(error.message).toBe(FIRESTORE_UNAVAILABLE_MESSAGE);
  });
});

describe("public reads when Firestore cannot be reached (7.8, 6.21)", () => {
  it("fails getPublicRoom with SERVICE_UNAVAILABLE at the read deadline", async () => {
    const { result, ms } = await timeCall(() => withShortDeadlines(() => getPublicRoom("U-01")));
    console.info(`getPublicRoom against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: FIRESTORE_UNAVAILABLE_MESSAGE,
    });
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
  });

  it("fails listPublicRooms with SERVICE_UNAVAILABLE instead of an empty list", async () => {
    const { result, ms } = await timeCall(() => withShortDeadlines(() => listPublicRooms()));
    console.info(`listPublicRooms against a closed port failed after ${(ms / 1000).toFixed(3)} s`);
    expect(result.status).toBe("rejected");
    expect((result as PromiseRejectedResult).reason).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      message: FIRESTORE_UNAVAILABLE_MESSAGE,
    });
    expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
  });
});
