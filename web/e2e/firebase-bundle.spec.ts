import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { accountWithSession, setSessionCookie } from "./auth-helpers";
import { clearFirestore, seedRoom } from "./helpers";
import { STANDALONE_DIR } from "./standalone-process";

// admin-auth task 7 (R1.9, design A10; owner's condition for A4): the
// browser Firebase Authentication SDK is in the build output, and only
// /pengelola/masuk loads it. Public pages and panel pages load none of its
// chunks.
//
// The SDK is found by a string that only @firebase/auth carries: the host of
// its token service. Our own code never writes it (scripts/ does, but
// scripts/ is never bundled for the browser). The test fails when no chunk
// has the marker, so a wrong marker cannot make it pass.

const MARKER = "securetoken.googleapis.com";
const webDir = path.resolve(STANDALONE_DIR, "..", "..");
const STATIC_DIR = path.join(webDir, ".next", "static");
const ROOM = "E2E-SDK-01";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

// URL paths (/_next/static/...) of every built chunk that holds the SDK.
function sdkChunks(): Set<string> {
  const found = new Set<string>();
  for (const file of walk(STATIC_DIR)) {
    if (!file.endsWith(".js")) continue;
    if (!readFileSync(file, "latin1").includes(MARKER)) continue;
    found.add(`/_next/static/${path.relative(STATIC_DIR, file).split(path.sep).join("/")}`);
  }
  return found;
}

// Every script the page loaded, as URL paths without the query.
async function scriptsOf(page: Page, url: string): Promise<string[]> {
  const loaded = new Set<string>();
  const listener = (response: { url: () => string }) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/_next/static/") && pathname.endsWith(".js")) loaded.add(pathname);
  };
  page.on("response", listener);
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  for (const src of await page.locator("script[src]").evaluateAll((tags) => tags.map((tag) => tag.getAttribute("src") ?? ""))) {
    const { pathname } = new URL(src, page.url());
    if (pathname.startsWith("/_next/static/")) loaded.add(pathname);
  }
  page.off("response", listener);
  return [...loaded];
}

test.describe("the browser Firebase SDK in the build output (R1.9, A10)", () => {
  let chunks: Set<string>;

  test.beforeAll(async () => {
    chunks = sdkChunks();
    await clearFirestore();
    await seedRoom(ROOM, { verificationStatus: "verified", status: "available" });
  });

  test("is in the build, in at least one chunk", () => {
    console.info(`chunks with the SDK marker: ${[...chunks].join(", ")}`);
    expect(chunks.size).toBeGreaterThan(0);
  });

  test("is loaded by /pengelola/masuk", async ({ page }) => {
    const loaded = await scriptsOf(page, "/pengelola/masuk");
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((script) => chunks.has(script)).length).toBeGreaterThan(0);
  });

  for (const pathname of ["/", `/kamar/${ROOM}`, "/kamar/TIDAK-ADA-1"]) {
    test(`is not loaded by the public page ${pathname}`, async ({ page }) => {
      const loaded = await scriptsOf(page, pathname);
      expect(loaded.length).toBeGreaterThan(0);
      expect(loaded.filter((script) => chunks.has(script))).toEqual([]);
    });
  }

  test("is not loaded by the panel page with a session", async ({ page, context }) => {
    const account = await accountWithSession({ admin: true });
    await setSessionCookie(context, account.sessionCookie);
    const loaded = await scriptsOf(page, "/pengelola");
    await expect(page).toHaveURL(/\/pengelola$/);
    expect(loaded.length).toBeGreaterThan(0);
    expect(loaded.filter((script) => chunks.has(script))).toEqual([]);
  });

  // The room screens of spec room-management and promotion screens of
  // room-promotion (R4.6): none loads the browser Firebase SDK.
  for (const pathname of [
    "/pengelola/kamar",
    "/pengelola/kamar/baru",
    `/pengelola/kamar/${ROOM}`,
    "/pengelola/indikator",
    "/pengelola/bagikan",
    "/pengelola/poster",
    "/pengelola/poster/label",
  ]) {
    test(`is not loaded by the room panel page ${pathname} with a session`, async ({ page, context }) => {
      const account = await accountWithSession({ admin: true });
      await setSessionCookie(context, account.sessionCookie);
      const loaded = await scriptsOf(page, pathname);
      await expect(page).toHaveURL(new RegExp(`${pathname}$`));
      expect(loaded.length).toBeGreaterThan(0);
      expect(loaded.filter((script) => chunks.has(script))).toEqual([]);
    });
  }
});
