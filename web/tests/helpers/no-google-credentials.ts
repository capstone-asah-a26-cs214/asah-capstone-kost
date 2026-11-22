import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Keeps a test process away from every Google credential on this machine
// (21.4, design T65). Application Default Credentials in google-auth-library
// 11.3.4 (build/src/auth/googleauth.js) look at GOOGLE_APPLICATION_CREDENTIALS
// first, then at application_default_credentials.json in the gcloud config
// folder, which CLOUDSDK_CONFIG moves, and last at the GCE metadata server. So:
//
//   1. GOOGLE_APPLICATION_CREDENTIALS is removed;
//   2. CLOUDSDK_CONFIG points at an empty folder, so a gcloud login of the
//      person running the tests is not found;
//   3. METADATA_SERVER_DETECTION=none tells gcp-metadata not to look for the
//      metadata server.
//
// The ID token of lib/server/ml-client.ts does not go through gcp-metadata:
// tests point it at a stand-in with KOST_TEST_METADATA_URL, which step 3
// does not touch.

export const KEY_FILE_VARIABLE = "GOOGLE_APPLICATION_CREDENTIALS";

type Env = Record<string, string | undefined>;

export function isolateFromGoogleCredentials(env: Env = process.env, configDir?: string): void {
  delete env[KEY_FILE_VARIABLE];
  env.CLOUDSDK_CONFIG = configDir ?? mkdtempSync(path.join(tmpdir(), "kost-web-no-gcloud-"));
  env.METADATA_SERVER_DETECTION = "none";
}

// The folder the end-to-end servers get as CLOUDSDK_CONFIG. It is fixed, so
// playwright.config.ts and the tests that read e2e/env.ts in another process
// agree on it. Created empty when missing; a test fails when anything is in it.
export function e2eGcloudConfigDir(): string {
  const dir = path.join(tmpdir(), "kost-web-e2e-no-gcloud");
  mkdirSync(dir, { recursive: true });
  return dir;
}
