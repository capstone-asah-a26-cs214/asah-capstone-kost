import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestContext,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EMULATOR_PROJECT_ID, parseHost, readRepoFile } from "./helpers";

// Requirements 5.1, 5.2, 5.3: every client SDK request is denied, whether the
// client is signed out, signed in, or signed in with the admin claim. The
// rules are read from the repo files, so this tests what gets deployed.

const COLLECTIONS = [
  "rooms",
  "roomStatusEvents",
  "whatsappClickDays",
  "visitDays",
  "chatQuotaDays",
  "chatVisitorQuotas",
  "chatEvents",
  "siteSettings",
  // owner-insights R4.10: masked chatbot answers, deny-all like the rest.
  "chatAnswers",
  // maintenance-log R5.3: manager-only maintenance notes, deny-all too.
  "maintenanceLogs",
  "someOtherCollection",
];
const SUBCOLLECTION_DOC = "rooms/SEED-01/notes/seed";

// The photo bucket is a plain Cloud Storage bucket, so a second bucket name is
// tested next to the emulator's default bucket.
const BUCKETS = [`gs://${EMULATOR_PROJECT_ID}`, `gs://${EMULATOR_PROJECT_ID}-photos`];
const SEEDED_OBJECT = "rooms/SEED-01/seedphoto/thumb.webp";
const NEW_OBJECT = "rooms/SEED-01/newphoto/thumb.webp";

let testEnv: RulesTestEnvironment;

const contexts: Array<[string, () => RulesTestContext]> = [
  ["a signed-out client", () => testEnv.unauthenticatedContext()],
  ["a signed-in client without claims", () => testEnv.authenticatedContext("user-plain")],
  [
    "a signed-in client with the admin claim",
    () => testEnv.authenticatedContext("user-admin", { admin: true }),
  ],
];

// testEnv.clearStorage() only deletes top-level objects in the default bucket,
// so nested objects and the second bucket are cleared here.
async function clearBuckets(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (admin) => {
    for (const bucket of BUCKETS) {
      const pending = [admin.storage(bucket).ref()];
      while (pending.length > 0) {
        const { items, prefixes } = await pending.pop()!.listAll();
        await Promise.all(items.map((item) => item.delete()));
        pending.push(...prefixes);
      }
    }
  });
}

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: EMULATOR_PROJECT_ID,
    firestore: {
      rules: readRepoFile("firestore.rules"),
      ...parseHost(process.env.FIRESTORE_EMULATOR_HOST!),
    },
    storage: {
      rules: readRepoFile("storage.rules"),
      ...parseHost(process.env.FIREBASE_STORAGE_EMULATOR_HOST!),
    },
  });
  await testEnv.clearFirestore();
  await clearBuckets();

  await testEnv.withSecurityRulesDisabled(async (admin) => {
    const db = admin.firestore();
    for (const collection of COLLECTIONS) {
      await db.doc(`${collection}/seed`).set({ seeded: true });
    }
    await db.doc(SUBCOLLECTION_DOC).set({ seeded: true });
    for (const bucket of BUCKETS) {
      await admin.storage(bucket).ref(SEEDED_OBJECT).putString("seed");
    }
  });
});

afterAll(async () => {
  if (!testEnv) return;
  await testEnv.clearFirestore();
  await clearBuckets();
  await testEnv.cleanup();
});

describe("control: the emulators serve requests that bypass the rules", () => {
  it("reads the seeded document and object with rules disabled", async () => {
    await testEnv.withSecurityRulesDisabled(async (admin) => {
      const snapshot = await assertSucceeds(admin.firestore().doc("rooms/seed").get());
      expect(snapshot.data()).toEqual({ seeded: true });
      for (const bucket of BUCKETS) {
        const url = await assertSucceeds(admin.storage(bucket).ref(SEEDED_OBJECT).getDownloadURL());
        expect(url).toContain("thumb.webp");
      }
    });
  });
});

describe.each(contexts)("firestore.rules deny %s (5.1, 5.2)", (_label, makeContext) => {
  const paths = [...COLLECTIONS.map((collection) => `${collection}/seed`), SUBCOLLECTION_DOC];

  it.each(paths)("reading %s", async (docPath) => {
    await assertFails(makeContext().firestore().doc(docPath).get());
  });

  it.each(COLLECTIONS)("listing %s", async (collection) => {
    await assertFails(makeContext().firestore().collection(collection).get());
  });

  it("listing a subcollection and a collection group", async () => {
    const db = makeContext().firestore();
    await assertFails(db.collection("rooms/SEED-01/notes").get());
    await assertFails(db.collectionGroup("notes").get());
  });

  it.each(paths)("creating a new document next to %s", async (docPath) => {
    await assertFails(makeContext().firestore().doc(`${docPath}-new`).set({ written: true }));
  });

  it.each(paths)("overwriting, updating, and deleting %s", async (docPath) => {
    const ref = makeContext().firestore().doc(docPath);
    await assertFails(ref.set({ written: true }));
    await assertFails(ref.update({ seeded: false }));
    await assertFails(ref.delete());
  });
});

describe.each(contexts)("storage.rules deny %s (5.3)", (_label, makeContext) => {
  it.each(BUCKETS)("reading an existing object in %s", async (bucket) => {
    const ref = makeContext().storage(bucket).ref(SEEDED_OBJECT);
    await assertFails(ref.getDownloadURL());
    await assertFails(ref.getMetadata());
  });

  it.each(BUCKETS)("listing %s", async (bucket) => {
    const storage = makeContext().storage(bucket);
    await assertFails(storage.ref("rooms").listAll());
    await assertFails(storage.ref().listAll());
  });

  it.each(BUCKETS)("uploading a new object to %s", async (bucket) => {
    // The compat UploadTask is thenable but not a Promise; .then() makes it one.
    await assertFails(makeContext().storage(bucket).ref(NEW_OBJECT).putString("x").then());
  });

  it.each(BUCKETS)("overwriting, changing, and deleting an object in %s", async (bucket) => {
    const ref = makeContext().storage(bucket).ref(SEEDED_OBJECT);
    await assertFails(ref.putString("x").then());
    await assertFails(ref.updateMetadata({ contentType: "image/webp" }));
    await assertFails(ref.delete());
  });
});

describe("the seeded data is unchanged after every denied write", () => {
  it("keeps documents and objects as they were", async () => {
    await testEnv.withSecurityRulesDisabled(async (admin) => {
      const db = admin.firestore();
      for (const collection of COLLECTIONS) {
        expect((await db.doc(`${collection}/seed`).get()).data()).toEqual({ seeded: true });
        expect((await db.doc(`${collection}/seed-new`).get()).exists).toBe(false);
      }
      expect((await db.doc(SUBCOLLECTION_DOC).get()).data()).toEqual({ seeded: true });
      for (const bucket of BUCKETS) {
        const storage = admin.storage(bucket);
        const metadata = await storage.ref(SEEDED_OBJECT).getMetadata();
        expect(metadata.size).toBe(4);
        await expect(storage.ref(NEW_OBJECT).getMetadata()).rejects.toMatchObject({
          code: "storage/object-not-found",
        });
      }
    });
  });
});
