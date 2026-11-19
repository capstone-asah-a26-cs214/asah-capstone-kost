import { randomUUID } from "node:crypto";
import { getAdminAuth } from "@/lib/server/firebase";
import { EMULATOR_PROJECT_ID, TEST_ENV } from "./helpers";

// Manager accounts for emulator tests (21.4). Every account gets a made-up
// email on a reserved test domain and a password made up while the test
// runs; neither is a real account, and no password is kept in the repo.

export type TestAccount = { uid: string; email: string; password: string };

export async function createTestAccount(options: { admin: boolean }): Promise<TestAccount> {
  const email = `pengelola-${randomUUID()}@example.test`;
  const password = randomUUID();
  const user = await getAdminAuth().createUser({ email, password });
  if (options.admin) await getAdminAuth().setCustomUserClaims(user.uid, { admin: true });
  return { uid: user.uid, email, password };
}

// Signs in through the Authentication emulator's REST endpoint, as the
// browser form will, and returns the ID token. Claims set before the sign-in
// are in the token.
export async function signIn(account: TestAccount): Promise<string> {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) throw new Error("FIREBASE_AUTH_EMULATOR_HOST is not set.");
  const response = await fetch(
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${TEST_ENV.FIREBASE_WEB_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: account.email, password: account.password, returnSecureToken: true }),
    },
  );
  if (!response.ok) throw new Error(`Emulator sign-in failed with HTTP ${response.status}.`);
  const body = (await response.json()) as { idToken?: string };
  if (!body.idToken) throw new Error("Emulator sign-in returned no ID token.");
  return body.idToken;
}

// A session cookie made straight with the Admin SDK, bypassing createSession,
// for cases createSession refuses to produce (an account without the admin
// claim).
export async function sessionCookieFor(account: TestAccount, maxAgeSeconds = 7 * 24 * 60 * 60) {
  return getAdminAuth().createSessionCookie(await signIn(account), { expiresIn: maxAgeSeconds * 1000 });
}

function decodePart(part: string): Record<string, unknown> {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
}

export function tokenPayload(token: string): Record<string, unknown> {
  return decodePart(token.split(".")[1] ?? "");
}

// The emulator issues unsigned tokens. This keeps a token unsigned and
// changes its payload, for example to make it belong to another project. It
// cannot stand for a forged signature (8.14), which only a real project checks.
export function withPayload(token: string, changes: Record<string, unknown>): string {
  const [header = "", payload = ""] = token.split(".");
  const changed = { ...decodePart(payload), ...changes };
  return `${header}.${Buffer.from(JSON.stringify(changed)).toString("base64url")}.`;
}

export const OTHER_PROJECT_ID = `${EMULATOR_PROJECT_ID}-lain`;

export function forOtherProject(token: string): string {
  const issuer = String(tokenPayload(token).iss ?? "").replace(EMULATOR_PROJECT_ID, OTHER_PROJECT_ID);
  return withPayload(token, { aud: OTHER_PROJECT_ID, iss: issuer });
}
