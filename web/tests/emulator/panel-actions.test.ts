import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UNAUTHENTICATED_MESSAGE } from "@/lib/server/admin-action";
import { SESSION_COOKIE_NAME } from "@/lib/server/auth";
import { getDb } from "@/lib/server/firebase";
import { saveObject } from "@/lib/server/storage";
import { TestCookieStore } from "../helpers/cookie-store";
import { MAY_REDIRECT_FROM_HANDLER, panelExports } from "../helpers/panel-actions";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, emulatorContents } from "./helpers";

// Task 30, requirements 9.10 to 9.12: every export of every actions.ts under
// app/pengelola/(panel)/ is found by reading the files, then called in three
// states: without a cookie, with a cookie that is not valid, and with the
// session of an account without the admin claim. Each call must return
// UNAUTHENTICATED, without a redirect, and leave the Firestore and Storage
// emulators exactly as they were. A new action is tested without changing
// this file. The static half of the guard is tests/panel-actions-guard.test.ts.

const jar = vi.hoisted(() => ({ store: undefined as unknown }));

vi.mock("next/headers", () => ({ cookies: async () => jar.store }));

const exports = await panelExports();

const STATES = [
  ["without a cookie", async () => undefined],
  ["with a cookie that is not valid", async () => "bukan-cookie"],
  ["with the session of an account without the admin claim", async () =>
    sessionCookieFor(await createTestAccount({ admin: false }))],
] as const;

clearEmulatorBeforeEach();

// Something in both emulators, so that any write or delete shows.
beforeEach(async () => {
  await getDb().collection("rooms").doc("PENJAGA-01").set({ code: "PENJAGA-01", note: "data uji penjaga" });
  await saveObject("rooms/PENJAGA-01/penjaga/thumb.webp", Buffer.from("penjaga"), "image/webp");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the guard finds the panel actions (9.12)", () => {
  it("has at least one export to call", () => {
    expect(exports.length).toBeGreaterThan(0);
  });
});

describe.each(STATES)("every panel action %s (9.10)", (_state, makeCookie) => {
  it.each(exports.map((entry) => [`${entry.file} ${entry.name}`, entry] as const))(
    "%s returns UNAUTHENTICATED and changes nothing",
    async (_label, entry) => {
      const cookie = await makeCookie();
      const store = new TestCookieStore(cookie === undefined ? {} : { [SESSION_COOKIE_NAME]: cookie });
      jar.store = store;
      const before = await emulatorContents();
      expect(Object.keys(before.documents)).toContain("rooms/PENJAGA-01");
      expect(before.objects.some((object) => object.startsWith("rooms/PENJAGA-01/"))).toBe(true);

      expect(typeof entry.value).toBe("function");
      let outcome: unknown;
      try {
        outcome = await (entry.value as (input: unknown) => Promise<unknown>)({});
      } catch (error) {
        const digest = (error as { digest?: unknown }).digest;
        throw new Error(`${entry.name} threw instead of refusing${typeof digest === "string" ? ` (${digest})` : ""}.`);
      }

      expect(outcome).toEqual({ ok: false, error: { code: "UNAUTHENTICATED", message: UNAUTHENTICATED_MESSAGE } });
      expect(await emulatorContents()).toEqual(before);
      // A cookie that is known not to be valid is removed (9.4, 9.5, T23).
      expect(store.deleted).toEqual(cookie === undefined ? [] : [SESSION_COOKIE_NAME]);
    },
  );
});

// The fourth state (owner, 20 November 2026): a valid admin session and no
// input. adminAction() does not call revalidate when a handler redirects
// (T28), so a redirect is allowed only from signOut, and only when nothing in
// Firestore or Storage changed. This catches a redirect made through another
// module, which the static scan of tests/panel-actions-guard.test.ts cannot
// follow, for every action whose schema accepts no input; an action whose
// schema refuses undefined stops at validation here.
describe("every panel action with a valid admin session and no input (9.11, 9.18)", () => {
  it.each(exports.map((entry) => [`${entry.file} ${entry.name}`, entry] as const))(
    "%s redirects only if it is signOut and nothing changed",
    async (_label, entry) => {
      const account = await createTestAccount({ admin: true });
      jar.store = new TestCookieStore({ [SESSION_COOKIE_NAME]: await sessionCookieFor(account) });
      const before = await emulatorContents();

      let redirectedTo: string | null = null;
      try {
        await (entry.value as () => Promise<unknown>)();
      } catch (error) {
        const digest = (error as { digest?: unknown }).digest;
        const match = typeof digest === "string" ? /^NEXT_REDIRECT;[a-z]+;([^;]+);/.exec(digest) : null;
        if (!match) throw error;
        redirectedTo = match[1];
      }

      if (redirectedTo !== null) {
        expect(MAY_REDIRECT_FROM_HANDLER, `${entry.name} redirected to ${redirectedTo}`).toContain(
          `${entry.file}#${entry.name}`,
        );
        expect(await emulatorContents()).toEqual(before);
      }
    },
  );
});
