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

export const serverUrl = (port: number) => `http://127.0.0.1:${port}`;

// Configuration for lib/server/config.ts, apart from PORT and
// PUBLIC_BASE_URL, which differ per server.
export const SERVER_ENV = {
  GOOGLE_CLOUD_PROJECT: E2E_PROJECT_ID,
  FIREBASE_WEB_API_KEY: "demo-api-key",
  FIREBASE_AUTH_DOMAIN: `${E2E_PROJECT_ID}.firebaseapp.com`,
  STORAGE_BUCKET: E2E_BUCKET,
  KOST_ADDRESS: "Alamat uji e2e",
  HOSTNAME: "127.0.0.1",
  // No Google credentials are looked up on this laptop.
  METADATA_SERVER_DETECTION: "none",
} as const;

export const USER_AGENTS = {
  // The link preview crawler of WhatsApp, which is in the default
  // htmlLimitedBots list of Next.js 16.4.6.
  whatsapp: "WhatsApp/2.23.20.0 A",
} as const;
