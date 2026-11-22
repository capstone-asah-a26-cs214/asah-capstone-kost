import "server-only";
import { getConfig } from "@/lib/server/config";

// What the sign-in page gives the browser so it can talk to Firebase
// Authentication (spec admin-auth R1.3, design "Konfigurasi klien" and A1).
// Read from the environment on every request and never built into the
// bundle (project-foundation 2.6, 2.7). Only /pengelola/masuk passes
// it to the browser, as props of the sign-in form.
//
// authEmulatorUrl is set only while FIREBASE_AUTH_EMULATOR_HOST is, which
// is locally and in tests: the browser of an end-to-end test must reach the
// emulator. On Cloud Run that variable makes getConfig() refuse to start
// (project-foundation 3.7), so the address never reaches a real page.

export type SignInClientConfig = {
  apiKey: string;
  authDomain: string;
  authEmulatorUrl: string | null;
};

type Env = Record<string, string | undefined>;

export function getSignInClientConfig(env: Env = process.env): SignInClientConfig {
  const config = getConfig(env);
  const emulatorHost = env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
  return {
    apiKey: config.firebaseWebApiKey,
    authDomain: config.firebaseAuthDomain,
    authEmulatorUrl: emulatorHost ? `http://${emulatorHost}` : null,
  };
}
