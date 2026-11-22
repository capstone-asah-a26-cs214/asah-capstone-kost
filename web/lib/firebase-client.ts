import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  initializeAuth,
  inMemoryPersistence,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
} from "firebase/auth";
import { exchangeIdToken } from "@/app/pengelola/masuk/actions";
import type { SignInClientConfig } from "@/lib/server/sign-in-config";
import { passwordResetResult, signInErrorMessage, SIGN_IN_FAILED_MESSAGE, type FormMessage } from "@/lib/sign-in-messages";

// Firebase Authentication in the browser of the sign-in page (spec
// admin-auth, design "Modul browser" and A5; project-foundation 1.8). Only
// components/sign-in/login-form.tsx imports this module, which a lint rule
// enforces, so the SDK is bundled for /pengelola/masuk only (R1.9).
//
// Nothing runs when the module loads. The app and its Auth instance are made
// on the first call, in the browser, and kept for the page. The sign-in
// state lives in memory only (inMemoryPersistence): nothing is written to
// localStorage, sessionStorage, or IndexedDB (R2.10, project-foundation
// 8.13). The email and password go to Firebase Authentication only; kost-web
// receives the ID token (R2.11). Nothing here writes to the console.

const APP_NAME = "kost-admin-auth";

let auth: Auth | null = null;

function clientAuth(config: SignInClientConfig): Auth {
  if (auth) return auth;
  const app: FirebaseApp =
    getApps().find((existing) => existing.name === APP_NAME) ??
    initializeApp({ apiKey: config.apiKey, authDomain: config.authDomain }, APP_NAME);
  auth = initializeAuth(app, { persistence: inMemoryPersistence });
  if (config.authEmulatorUrl) connectAuthEmulator(auth, config.authEmulatorUrl, { disableWarnings: true });
  return auth;
}

function errorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code.startsWith("auth/") ? code : null;
}

export type SignInOutcome = { ok: true } | ({ ok: false } & FormMessage);

// Signs in with Firebase Authentication, then hands the ID token to the
// server. On success the server sets the session cookie and sends the
// browser to the panel; `ok: true` then only means the page is leaving.
//
// The Firebase sign-in state is dropped as soon as the ID token is read,
// before the exchange, and once more in `finally` for the paths that fail
// earlier (R2.5, R2.9, R2.10). Signing out of the client does not revoke the
// token, so the exchange still works.
export async function signInAndExchange(
  config: SignInClientConfig,
  email: string,
  password: string,
): Promise<SignInOutcome> {
  const instance = clientAuth(config);
  let idToken: string;
  try {
    const credential = await signInWithEmailAndPassword(instance, email, password);
    idToken = await credential.user.getIdToken();
  } catch (error) {
    const code = errorCode(error);
    return { ok: false, ...(code ? signInErrorMessage(code) : { message: SIGN_IN_FAILED_MESSAGE }) };
  } finally {
    await signOut(instance).catch(() => undefined);
  }

  // When the exchange succeeds the action redirects, and Next.js moves the
  // browser to the panel; the call then gives no failure result.
  const result = await exchangeIdToken(idToken);
  if (result && result.ok === false) return { ok: false, message: result.error.message };
  return { ok: true };
}

export type ResetOutcome = { ok: boolean } & FormMessage;

// Asks Firebase Authentication to send the password reset email (R3.1).
// No actionCodeSettings, so the link uses Firebase's own page. An unknown
// address gives the same answer as a registered one (R3.2). Nobody is
// signed in, so there is no sign-in state to drop. No code or link ever
// reaches this page (R3.7).
export async function requestPasswordReset(config: SignInClientConfig, email: string): Promise<ResetOutcome> {
  try {
    await sendPasswordResetEmail(clientAuth(config), email);
    return passwordResetResult(null);
  } catch (error) {
    return passwordResetResult(errorCode(error) ?? "unknown");
  }
}
