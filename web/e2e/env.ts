import { e2eGcloudConfigDir } from "../tests/helpers/no-google-credentials";

// Values shared by playwright.config.ts and the end-to-end tests. None of
// them is a real project, key, bucket, address, or domain.

// Must match the --project flag of `npm run test:e2e`. The "demo-" prefix
// makes the emulators refuse to reach real Google services.
export const E2E_PROJECT_ID = "demo-kost-umik-susi";
export const E2E_BUCKET = `${E2E_PROJECT_ID}-photos`;

// One build, started twice with a different PUBLIC_BASE_URL (2.7).
export const SERVERS = [
  { port: 3100, publicBaseUrl: "https://kost-satu.example.test" },
  { port: 3101, publicBaseUrl: "https://kost-dua.example.test" },
] as const;

// The same build once more, with Firebase Authentication pointed at a closed
// port, for the panel page whose session cannot be checked (8.9, task 32).
// Firestore and Storage still use the emulators.
export const AUTH_DOWN_SERVER = {
  port: 3102,
  publicBaseUrl: "https://kost-tiga.example.test",
  // Nothing listens on port 1 of this laptop, so every call is refused.
  authEmulatorHost: "127.0.0.1:1",
} as const;

// The same build once more, started, stopped, and started again by
// e2e/standalone-restart.spec.ts itself rather than by Playwright (task 56).
export const RESTART_SERVER = {
  port: 3103,
  publicBaseUrl: "https://kost-empat.example.test",
} as const;

// The same build once more, started and stopped by
// e2e/standalone-prefetch.spec.ts itself (catalog-reach R10.5, R10.6).
export const PREFETCH_SERVER = {
  port: 3112,
  publicBaseUrl: "https://kost-duabelas.example.test",
} as const;

// Two more runs of the same build for e2e/secrets-and-logs.spec.ts (task
// 57), started by the test so it can read their output: one with the
// emulators, one with Firebase Authentication unreachable.
export const SECRETS_SERVER = { port: 3104, publicBaseUrl: "https://kost-lima.example.test" } as const;
export const SECRETS_AUTH_DOWN_SERVER = { port: 3105, publicBaseUrl: "https://kost-enam.example.test" } as const;

// The same build once more for e2e/sign-in.spec.ts (admin-auth task 5),
// started by the test so it can read the server's output and prove that no
// email or password reaches the log.
export const SIGN_IN_LOG_SERVER = { port: 3106, publicBaseUrl: "https://kost-tujuh.example.test" } as const;

// The same build once more with Firestore pointed at a closed port, for the
// failure views of the room panel (room-management R1.6, R2.9). Started by
// e2e/rooms-panel.spec.ts itself. Authentication and Storage still use the
// emulators, so the session stays valid.
export const FIRESTORE_DOWN_SERVER = {
  port: 3107,
  publicBaseUrl: "https://kost-delapan.example.test",
  // Nothing listens on port 1 of this machine.
  firestoreEmulatorHost: "127.0.0.1:1",
} as const;

// The same build once more without a WhatsApp number and without map
// coordinates (public-catalog R3.6, R3.9, R5.5; tasks 7 and 8).
export const BARE_SITE_SERVER = { port: 3108, publicBaseUrl: "https://kost-sembilan.example.test" } as const;

// The same build once more with official Google Maps link and embed URL
// configured (public-catalog task 14; R5.2, R5.3, R5.8, R6.4). Labelled
// made-up test values in the sea off West Africa, never the real kost.
export const MAPS_EMBED_SERVER = {
  port: 3109,
  publicBaseUrl: "https://kost-sepuluh.example.test",
  mapsUrl: "https://maps.app.goo.gl/ujiContohPetaKost",
  mapsEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0!2d0.75!3d-0.25!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sid!2sid!4v0",
} as const;

// Labelled test values of the public pages (public-catalog R5.6): a number
// of zeros, and a point in the sea off West Africa, far from any kost.
export const E2E_SITE = {
  whatsappNumber: "620000000000",
  mapLat: -0.25,
  mapLng: 0.75,
} as const;

export const serverUrl = (port: number) => `http://127.0.0.1:${port}`;

// A stand-in kost-ml that e2e/ml-down.spec.ts starts and shuts down (task
// 49). Every server points ML_BASE_URL at it; with nothing listening, the
// chat route gives its fallback and the warm-up its 204, as with kost-ml
// down. http, so no ID token is ever asked for.
export const ML_STANDIN_PORT = 3190;

// Configuration for lib/server/config.ts, apart from PORT and
// PUBLIC_BASE_URL, which differ per server.
export const SERVER_ENV = {
  GOOGLE_CLOUD_PROJECT: E2E_PROJECT_ID,
  FIREBASE_WEB_API_KEY: "demo-api-key",
  FIREBASE_AUTH_DOMAIN: `${E2E_PROJECT_ID}.firebaseapp.com`,
  STORAGE_BUCKET: E2E_BUCKET,
  KOST_ADDRESS: "Alamat uji e2e",
  WHATSAPP_NUMBER: E2E_SITE.whatsappNumber,
  KOST_MAP_LAT: String(E2E_SITE.mapLat),
  KOST_MAP_LNG: String(E2E_SITE.mapLng),
  ML_BASE_URL: `http://127.0.0.1:${ML_STANDIN_PORT}`,
  HOSTNAME: "127.0.0.1",
  // No Google credentials are looked up on this laptop (21.4, task 61): no
  // key file (an empty value counts as not set and overrides an inherited
  // one), an empty gcloud config folder, and no metadata server.
  GOOGLE_APPLICATION_CREDENTIALS: "",
  CLOUDSDK_CONFIG: e2eGcloudConfigDir(),
  METADATA_SERVER_DETECTION: "none",
} as const;

export const USER_AGENTS = {
  // The link preview crawler of WhatsApp, which is in the default
  // htmlLimitedBots list of Next.js 16.4.6.
  whatsapp: "WhatsApp/2.23.20.0 A",
} as const;
