import { readdirSync } from "node:fs";
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getAdminApp, getAdminAuth, getDb, serverTimestamp, Timestamp } from "@/lib/server/firebase";
import {
  clearAuth,
  clearFirestore,
  EMULATOR_PROJECT_ID,
  parseHost,
  readRepoFile,
  clearEmulatorBeforeEach,
} from "./helpers";

// Requirements 1.6 and 5.4: lib/server/firebase.ts reaches Firestore and
// Authentication through the Admin SDK, which the deny-all rules do not stop.
// 21.4 (no Google credentials) is checked here; the admin account part of 21.4
// belongs to task 24.

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: EMULATOR_PROJECT_ID,
    firestore: {
      rules: readRepoFile("firestore.rules"),
      ...parseHost(process.env.FIRESTORE_EMULATOR_HOST!),
    },
  });
});

afterAll(async () => {
  await testEnv?.cleanup();
});

clearEmulatorBeforeEach();

describe("Admin SDK setup", () => {
  it("uses the project from GOOGLE_CLOUD_PROJECT, which is the demo project", () => {
    expect(getAdminApp().options.projectId).toBe(EMULATOR_PROJECT_ID);
  });

  it("initialises the app once and reuses it", () => {
    expect(getAdminApp()).toBe(getAdminApp());
    expect(getDb()).toBe(getDb());
  });

  it("runs without Google credentials (21.4)", () => {
    expect(process.env.GOOGLE_APPLICATION_CREDENTIALS).toBeUndefined();
    expect(readdirSync(process.env.CLOUDSDK_CONFIG!)).toEqual([]);
    expect(process.env.METADATA_SERVER_DETECTION).toBe("none");
    expect(getAdminApp().options.credential).toBeDefined();
  });
});

describe("Firestore through the Admin SDK (5.4)", () => {
  it("writes and reads a document that the rules deny to clients", async () => {
    const ref = getDb().doc("rooms/ADMIN-01");
    await ref.set({ roomType: "Uji", updatedAt: serverTimestamp() });

    const snapshot = await ref.get();
    expect(snapshot.get("roomType")).toBe("Uji");
    expect(snapshot.get("updatedAt")).toBeInstanceOf(Timestamp);

    await assertFails(testEnv.unauthenticatedContext().firestore().doc("rooms/ADMIN-01").get());
    await assertFails(
      testEnv.authenticatedContext("user-admin", { admin: true }).firestore().doc("rooms/ADMIN-01").get(),
    );
  });

  it("updates and deletes through the Admin SDK", async () => {
    const ref = getDb().doc("rooms/ADMIN-02");
    await ref.set({ roomType: "Uji" });
    await ref.update({ roomType: "Uji 2" });
    expect((await ref.get()).get("roomType")).toBe("Uji 2");
    await ref.delete();
    expect((await ref.get()).exists).toBe(false);
  });
});

describe("Authentication through the Admin SDK (5.4)", () => {
  it("creates an account, sets a claim, and reads it back", async () => {
    const auth = getAdminAuth();
    const user = await auth.createUser({ email: "pengelola-uji@example.test" });
    await auth.setCustomUserClaims(user.uid, { admin: true });

    const read = await auth.getUser(user.uid);
    expect(read.email).toBe("pengelola-uji@example.test");
    expect(read.customClaims).toEqual({ admin: true });
  });
});

describe("clearing emulator data between tests", () => {
  it("clearFirestore removes documents, including subcollections", async () => {
    await getDb().doc("rooms/CLEAR-01").set({ a: 1 });
    await getDb().doc("rooms/CLEAR-01/notes/x").set({ a: 1 });
    await clearFirestore();
    expect((await getDb().collection("rooms").get()).size).toBe(0);
    expect((await getDb().doc("rooms/CLEAR-01/notes/x").get()).exists).toBe(false);
  });

  it("clearAuth removes accounts", async () => {
    await getAdminAuth().createUser({ email: "hapus-uji@example.test" });
    await clearAuth();
    expect((await getAdminAuth().listUsers()).users).toEqual([]);
  });

  it("leaves a room and an account behind for the next test", async () => {
    await getDb().doc("rooms/LEFT-01").set({ a: 1 });
    await getAdminAuth().createUser({ email: "tertinggal@example.test" });
    expect((await getDb().collection("rooms").get()).size).toBe(1);
  });

  it("starts each test empty", async () => {
    // The previous test left data behind; clearEmulatorBeforeEach ran before this one.
    expect((await getDb().collection("rooms").get()).size).toBe(0);
    expect((await getAdminAuth().listUsers()).users).toEqual([]);
  });
});
