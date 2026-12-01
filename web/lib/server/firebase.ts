import "server-only";

import { applicationDefault, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  FieldValue,
  getFirestore,
  Timestamp,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { getConfig } from "./config";

// The only module of the application that imports the Admin SDK (1.6). Other
// server modules get Firestore, Authentication, and the Firestore value
// helpers from here.
//
// Credentials come from Application Default Credentials: the service account
// of the Cloud Run service, or nothing at all against the emulators. There is
// no key file. When the emulator variables are set, the Admin SDK sends its
// requests to the emulators instead of Google.

export function getAdminApp(): App {
  const existing = getApps().find((app) => app.name === "[DEFAULT]");
  if (existing) return existing;
  return initializeApp({
    credential: applicationDefault(),
    projectId: getConfig().googleCloudProject,
  });
}

export function getDb(): Firestore {
  return getFirestore(getAdminApp());
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

// Cloud Storage. Only lib/server/storage.ts uses it, which keeps that module
// the only one that touches the photo bucket (1.6). With
// FIREBASE_STORAGE_EMULATOR_HOST set, requests go to the Storage emulator.
export function getAdminStorage(): Storage {
  return getStorage(getAdminApp());
}

// Time fields are always filled by the server (5.7).
export function serverTimestamp(): FieldValue {
  return FieldValue.serverTimestamp();
}

// An increment applied by Firestore itself, so writes that arrive together
// are all counted (15.8).
export function increment(by: number): FieldValue {
  return FieldValue.increment(by);
}

export { Timestamp };
export type { FieldValue, Firestore, Transaction };
export type { DecodedIdToken } from "firebase-admin/auth";
