import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/foto/[...path]/route";
import {
  AppError,
  FIRESTORE_UNAVAILABLE_MESSAGE,
  STORAGE_UNAVAILABLE_MESSAGE,
} from "@/lib/server/errors";
import { FIRESTORE_READ_TIMEOUT_MS } from "@/lib/server/firestore-call";
import { createRoom, updateRoom } from "@/lib/server/rooms";
import { timeResolved } from "../helpers/deadline-timing";
import { expectShortDeadline, withShortDeadlines } from "../helpers/short-deadlines";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID } from "./helpers";

// Task 17, requirement 12.7: Firestore out of reach is 503, Cloud Storage
// failing is 502. The repository gets its Firestore from
// lib/server/firebase.ts; while `unreachable.on` is set, that module returns
// a Firestore that points at a closed port (pattern of
// rooms-unreachable.test.ts). Cloud Storage failing is the storage adapter
// rejecting with UPSTREAM_ERROR; the adapter's own path from an unreachable
// Storage to UPSTREAM_ERROR is tested in storage-unreachable.test.ts.

const unreachable = vi.hoisted(() => ({ on: false, db: undefined as unknown }));
const storageFails = vi.hoisted(() => ({ on: false }));

vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return { ...actual, getDb: () => (unreachable.on ? unreachable.db : actual.getDb()) };
});

vi.mock("@/lib/server/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/storage")>();
  return {
    ...actual,
    openObjectStream: (path: string) =>
      storageFails.on
        ? Promise.reject(new AppError("UPSTREAM_ERROR", STORAGE_UNAVAILABLE_MESSAGE))
        : actual.openObjectStream(path),
  };
});

const { getDb } = await vi.importActual<typeof import("@/lib/server/firebase")>(
  "@/lib/server/firebase",
);

let app: App;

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
  const closedPort = await findClosedPort();
  app = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "photo-route-unreachable");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${closedPort}`;
  try {
    unreachable.db = getFirestore(app) as Firestore;
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  if (app) await deleteApp(app);
});

clearEmulatorBeforeEach();

function get(path: string[]): Promise<Response> {
  return GET(new Request(`http://localhost/foto/${path.join("/")}`), {
    params: Promise.resolve({ path }),
  });
}

async function publicRoomWithPhoto(code: string): Promise<string> {
  await createRoom({
    code,
    requestId: randomUUID(),
    roomType: "Standar",
    monthlyPrice: 700_000,
    facilities: [],
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
  await updateRoom(code, { verificationStatus: "verified" });
  const photoId = randomUUID();
  await getDb()
    .collection("rooms")
    .doc(code)
    .update({ photos: [{ id: photoId, altText: null, width: 10, height: 10 }] });
  return photoId;
}

describe("photo route when a service fails (12.7)", () => {
  it("answers 503 SERVICE_UNAVAILABLE when Firestore cannot be reached", async () => {
    unreachable.on = true;
    try {
      const { value: response, ms } = await timeResolved(() =>
        withShortDeadlines(() => get(["F-01", randomUUID(), "og.jpg"])),
      );
      console.info(`photo route with Firestore out of reach answered after ${(ms / 1000).toFixed(3)} s`);
      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({
        error: { code: "SERVICE_UNAVAILABLE", message: FIRESTORE_UNAVAILABLE_MESSAGE },
      });
      expectShortDeadline(ms, FIRESTORE_READ_TIMEOUT_MS);
    } finally {
      unreachable.on = false;
    }
  });

  it("answers 502 UPSTREAM_ERROR when Cloud Storage fails", async () => {
    const photoId = await publicRoomWithPhoto("F-01");
    storageFails.on = true;
    try {
      const response = await get(["F-01", photoId, "og.jpg"]);
      expect(response.status).toBe(502);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({
        error: { code: "UPSTREAM_ERROR", message: STORAGE_UNAVAILABLE_MESSAGE },
      });
    } finally {
      storageFails.on = false;
    }
  });
});
