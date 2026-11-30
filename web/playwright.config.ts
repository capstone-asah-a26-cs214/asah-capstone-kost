import { defineConfig } from "@playwright/test";
import {
  AUTH_DOWN_SERVER,
  BARE_SITE_SERVER,
  E2E_PROJECT_ID,
  MAPS_EMBED_SERVER,
  SERVER_ENV,
  SERVERS,
  serverUrl,
} from "./e2e/env";
import { isolateFromGoogleCredentials } from "./tests/helpers/no-google-credentials";

// No Google credential of this machine is visible to the Playwright process,
// its workers, or the servers it starts (21.4, task 61). The servers also get
// the same values through SERVER_ENV, which e2e/no-google-credentials.spec.ts
// checks.
isolateFromGoogleCredentials(process.env, SERVER_ENV.CLOUDSDK_CONFIG);

// End-to-end tests on a 360 px phone screen against the standalone build,
// run with the Firebase emulators (21.5). Run them with `npm run test:e2e`,
// which builds, copies the static files next to the standalone server, and
// starts the emulators with a "demo-" project.

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_STORAGE_EMULATOR_HOST) {
  throw new Error(
    "The Firebase emulators are not running. Use `npm run test:e2e`, which starts them.",
  );
}
if (process.env.K_SERVICE) {
  throw new Error("K_SERVICE is set; end-to-end tests never run on Cloud Run.");
}

type ServerRun = { port: number; publicBaseUrl: string; extraEnv: Record<string, string> };

// One build, started twice with a different PUBLIC_BASE_URL (2.7), a third
// time with Firebase Authentication unreachable (8.9, task 32), and a fourth
// time without a WhatsApp number and map coordinates, where an empty value
// counts as not set (public-catalog tasks 7 and 8).
const SERVER_RUNS: ServerRun[] = [
  ...SERVERS.map(({ port, publicBaseUrl }) => ({ port, publicBaseUrl, extraEnv: {} })),
  {
    port: AUTH_DOWN_SERVER.port,
    publicBaseUrl: AUTH_DOWN_SERVER.publicBaseUrl,
    extraEnv: { FIREBASE_AUTH_EMULATOR_HOST: AUTH_DOWN_SERVER.authEmulatorHost },
  },
  {
    port: BARE_SITE_SERVER.port,
    publicBaseUrl: BARE_SITE_SERVER.publicBaseUrl,
    extraEnv: {
      WHATSAPP_NUMBER: "",
      KOST_MAP_LAT: "",
      KOST_MAP_LNG: "",
      KOST_MAPS_URL: "",
      KOST_MAPS_EMBED_URL: "",
    },
  },
  {
    port: MAPS_EMBED_SERVER.port,
    publicBaseUrl: MAPS_EMBED_SERVER.publicBaseUrl,
    extraEnv: {
      KOST_MAPS_URL: MAPS_EMBED_SERVER.mapsUrl,
      KOST_MAPS_EMBED_URL: MAPS_EMBED_SERVER.mapsEmbedUrl,
    },
  },
];

export default defineConfig({
  testDir: "e2e",
  // All tests share one set of emulators and clear their data.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: true,
  reporter: [["list"]],
  timeout: 60_000,
  use: {
    baseURL: serverUrl(SERVERS[0].port),
    browserName: "chromium",
    viewport: { width: 360, height: 780 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "id-ID",
    screenshot: "only-on-failure",
  },
  webServer: SERVER_RUNS.map(({ port, publicBaseUrl, extraEnv }) => ({
    command: "node .next/standalone/server.js",
    url: `${serverUrl(port)}/health`,
    reuseExistingServer: false,
    timeout: 60_000,
    stdout: "ignore" as const,
    stderr: "pipe" as const,
    env: {
      ...SERVER_ENV,
      GOOGLE_CLOUD_PROJECT: E2E_PROJECT_ID,
      PORT: String(port),
      PUBLIC_BASE_URL: publicBaseUrl,
      ...extraEnv,
    },
  })),
});
