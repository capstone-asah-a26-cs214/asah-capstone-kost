import { randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { E2E_PROJECT_ID, SERVER_ENV } from "./env";

// Manager accounts in the Authentication emulator for the panel page tests.
// Every account gets a made-up email on a reserved test domain and a
// password made up while the test runs; none is a real account.

function app(): App {
  return getApps()[0] ?? initializeApp({ projectId: E2E_PROJECT_ID });
}

export type E2EAccount = { uid: string; email: string; sessionCookie: string };

async function signIn(email: string, password: string): Promise<string> {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) throw new Error("FIREBASE_AUTH_EMULATOR_HOST is not set.");
  const response = await fetch(
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${SERVER_ENV.FIREBASE_WEB_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    },
  );
  if (!response.ok) throw new Error(`Emulator sign-in failed with HTTP ${response.status}.`);
  const body = (await response.json()) as { idToken?: string };
  if (!body.idToken) throw new Error("Emulator sign-in returned no ID token.");
  return body.idToken;
}

// An account, with or without the admin claim, and a session cookie for it
// made straight with the Admin SDK.
export async function accountWithSession(options: { admin: boolean }): Promise<E2EAccount> {
  const auth = getAuth(app());
  const email = `pengelola-${randomUUID()}@example.test`;
  const password = randomUUID();
  const user = await auth.createUser({ email, password });
  if (options.admin) await auth.setCustomUserClaims(user.uid, { admin: true });
  const sessionCookie = await auth.createSessionCookie(await signIn(email, password), {
    expiresIn: 60 * 60 * 1000,
  });
  return { uid: user.uid, email, sessionCookie };
}

// Puts a __session cookie into the browser, as the token exchange would.
// Cookies do not depend on the port, so it is sent to every e2e server.
export async function setSessionCookie(context: BrowserContext, value: string): Promise<void> {
  await context.addCookies([
    { name: "__session", value, domain: "127.0.0.1", path: "/", httpOnly: true, secure: true, sameSite: "Lax" },
  ]);
}
