import { randomUUID } from "node:crypto";
import { expect, type BrowserContext, type Page, type Request } from "@playwright/test";
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { E2E_PROJECT_ID } from "./env";

// Accounts and checks for the sign-in tests of spec admin-auth. Every
// account has a made-up email on a reserved test domain and a password made
// up while the test runs; none is written in the repo (R6.4).

function app(): App {
  return getApps()[0] ?? initializeApp({ projectId: E2E_PROJECT_ID });
}

export type PasswordAccount = { uid: string; email: string; password: string };

export async function accountWithPassword(options: { admin: boolean; disabled?: boolean }): Promise<PasswordAccount> {
  const auth = getAuth(app());
  const email = `pengelola-${randomUUID()}@example.test`;
  // Letters, digits, and signs, so the URL-encoded form differs from the raw
  // one and both are searched for.
  const password = `Sandi+${randomUUID()}&/`;
  const user = await auth.createUser({ email, password, disabled: options.disabled === true });
  if (options.admin) await auth.setCustomUserClaims(user.uid, { admin: true });
  return { uid: user.uid, email, password };
}

export function authEmulatorHost(): string {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  if (!host) throw new Error("FIREBASE_AUTH_EMULATOR_HOST is not set.");
  return host;
}

export const SIGN_IN_REQUEST = /accounts:signInWithPassword/;
export const RESET_REQUEST = /accounts:sendOobCode/;

export const isAuthRequest = (request: Request) => request.url().includes(authEmulatorHost());

// Waits until React runs in the page: the form is disabled until then (A2).
export async function waitForForm(page: Page): Promise<void> {
  await expect(page.getByRole("button", { name: "Masuk", exact: true })).toBeEnabled();
}

export async function signInWith(page: Page, email: string, password: string): Promise<void> {
  await waitForForm(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

// Opens the password reset form from the sign-in form (A8).
export async function openReset(page: Page): Promise<void> {
  await waitForForm(page);
  await page.getByRole("button", { name: "Lupa kata sandi" }).click();
  await expect(page.getByRole("button", { name: "Kirim tautan atur ulang" })).toBeEnabled();
}

// The password reset codes the Authentication emulator keeps for an email
// instead of sending a message (R3.6). Read from the emulator's own REST
// endpoint; the "demo-" project never reaches a real service.
export async function passwordResetCodesFor(email: string): Promise<Array<{ oobCode: string }>> {
  const response = await fetch(`http://${authEmulatorHost()}/emulator/v1/projects/${E2E_PROJECT_ID}/oobCodes`);
  if (!response.ok) throw new Error(`The emulator answered HTTP ${response.status} for its codes.`);
  const body = (await response.json()) as { oobCodes?: Array<{ email: string; requestType: string; oobCode: string }> };
  return (body.oobCodes ?? []).filter((code) => code.email === email && code.requestType === "PASSWORD_RESET");
}

export async function sessionCookieOf(context: BrowserContext, origin: string): Promise<string | undefined> {
  return (await context.cookies(origin)).find((cookie) => cookie.name === "__session")?.value;
}

// The texts of every form of storage the page can reach: localStorage,
// sessionStorage, and every IndexedDB database with all its records. The
// databases are only opened when indexedDB.databases() lists them, so the
// check itself creates none.
export type BrowserStorage = {
  localStorageKeys: string[];
  sessionStorageKeys: string[];
  indexedDbNames: string[];
  text: string;
};

export async function browserStorage(page: Page): Promise<BrowserStorage> {
  return page.evaluate(async () => {
    const dump = (storage: Storage) =>
      Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? "").map((key) => `${key}=${storage.getItem(key)}`);
    const local = dump(window.localStorage);
    const session = dump(window.sessionStorage);
    const databases = await indexedDB.databases();
    const records: string[] = [];
    for (const { name } of databases) {
      if (!name) continue;
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const opened = indexedDB.open(name);
        opened.onsuccess = () => resolve(opened.result);
        opened.onerror = () => reject(opened.error);
      });
      for (const store of Array.from(db.objectStoreNames)) {
        const all = await new Promise<unknown[]>((resolve, reject) => {
          const read = db.transaction(store).objectStore(store).getAll();
          read.onsuccess = () => resolve(read.result);
          read.onerror = () => reject(read.error);
        });
        records.push(`${name}/${store}: ${JSON.stringify(all)}`);
      }
      db.close();
    }
    return {
      localStorageKeys: local.map((entry) => entry.split("=")[0]),
      sessionStorageKeys: session.map((entry) => entry.split("=")[0]),
      indexedDbNames: databases.map((database) => database.name ?? ""),
      text: [...local, ...session, ...records].join("\n"),
    };
  });
}

// Every form in which a typed value could show up in a URL or a body.
export function forms(value: string): string[] {
  return [...new Set([value, encodeURIComponent(value), encodeURIComponent(value).replace(/%20/g, "+")])];
}

export function containsAny(text: string, values: string[]): string[] {
  return values.flatMap(forms).filter((form) => text.includes(form));
}
