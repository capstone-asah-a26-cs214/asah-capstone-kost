import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { scanFileName, scanText, type Finding } from "../tests/helpers/secret-scan";
import { accountWithSession } from "./auth-helpers";
import { AUTH_DOWN_SERVER, E2E_PROJECT_ID, SECRETS_AUTH_DOWN_SERVER, SECRETS_SERVER, SERVER_ENV } from "./env";
import { clearFirestore, seedRoom } from "./helpers";
import { rawRequest, STANDALONE_DIR, startStandalone, type StandaloneProcess } from "./standalone-process";

// Task 57 (requirements 2.8, 2.11): the build output and the pages of
// kost-web hold no key, token, or credential, the two Firebase values reach
// /pengelola/masuk only (since admin-auth task 5), and the error paths write
// no cookie, token, email, or message of a user to the log.
//
// The build is scanned where `npm run test:e2e` leaves it: .next/standalone
// (the server, with the node_modules it traced), .next/static, and public,
// which is what web/Dockerfile copies into the image. The image itself is
// built by Cloud Build in spec 12.
//
// The server is started by the test (e2e/standalone-process.ts), so its
// stdout and stderr can be read. FIREBASE_WEB_API_KEY and
// FIREBASE_AUTH_DOMAIN get made-up values unique to this run. Every other
// marker is unique to this run too. A failure names a file or a marker,
// never a value. Made-up room: E2E-RAHASIA, public; E2E-RAHASIA-D, a draft.

const tag = randomUUID().replace(/-/g, "").slice(0, 12);
const FIREBASE_VALUES = {
  apiKey: `demo-penanda-kunci-${tag}`,
  authDomain: `demo-penanda-${tag}.firebaseapp.com`,
};
const PUBLIC = "E2E-RAHASIA";
const DRAFT = "E2E-RAHASIA-D";

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    // The two links Next.js puts in .next/standalone/.next/node_modules
    // point into .next/standalone/node_modules, which is walked anyway.
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const webDir = path.resolve(STANDALONE_DIR, "..", "..");
const BUILD_DIRS = [STANDALONE_DIR, path.join(webDir, ".next", "static"), path.join(webDir, "public")];

let server: StandaloneProcess | null = null;
let authDown: StandaloneProcess | null = null;

test.afterAll(async () => {
  await server?.stop().catch(() => undefined);
  await authDown?.stop().catch(() => undefined);
});

test.describe.configure({ mode: "serial" });

test("the build output holds no key, token, or credential (2.8, 2.9)", () => {
  const files = BUILD_DIRS.filter((dir) => existsSync(dir)).flatMap((dir) => walk(dir));
  const names = files.map((file) => path.relative(webDir, file).split(path.sep).join("/"));
  expect(names.length).toBeGreaterThan(1000);
  expect(names).toEqual(expect.arrayContaining([".next/standalone/server.js"]));
  expect(names.some((name) => name.startsWith(".next/static/"))).toBe(true);

  const findings: Finding[] = [];
  const defaults: string[] = [];
  files.forEach((file, index) => {
    const text = readFileSync(file, "latin1");
    findings.push(...scanText(names[index], text), ...scanFileName(names[index]));
    // The values the other e2e servers run with are read at request time,
    // never built in.
    if (text.includes(SERVER_ENV.FIREBASE_AUTH_DOMAIN) || text.includes(SERVER_ENV.FIREBASE_WEB_API_KEY)) defaults.push(names[index]);
  });
  console.info(`build files scanned: ${files.length}`);
  expect(findings).toEqual([]);
  expect(defaults).toEqual([]);
});

test("the Firebase values reach only the sign-in page, and no page or asset carries a key (2.8)", async () => {
  test.setTimeout(120_000);
  await clearFirestore();
  await seedRoom(PUBLIC, { verificationStatus: "verified", status: "available" });
  const { sessionCookie } = await accountWithSession({ admin: true });
  server = await startStandalone({
    port: SECRETS_SERVER.port,
    publicBaseUrl: SECRETS_SERVER.publicBaseUrl,
    env: { FIREBASE_WEB_API_KEY: FIREBASE_VALUES.apiKey, FIREBASE_AUTH_DOMAIN: FIREBASE_VALUES.authDomain },
  });
  const port = SECRETS_SERVER.port;
  const withSession = { Cookie: `__session=${sessionCookie}` };
  const pages: Array<[string, Record<string, string>]> = [
    ["/", {}],
    [`/kamar/${PUBLIC}`, {}],
    ["/kamar/TIDAK-ADA-1", {}],
    ["/pengelola", {}],
    ["/pengelola", withSession],
    ["/pengelola/masuk", {}],
    ["/health", {}],
    ["/robots.txt", {}],
    ["/opengraph-image", {}],
  ];
  const assets = new Set<string>();
  const checked: string[] = [];
  const leaks: string[] = [];
  // The sign-in page is the one page that must carry both values, as props
  // of its form (admin-auth R1.3); every other page and every asset must
  // carry neither.
  let signInPage = "";
  const check = (label: string, text: string, firebaseValuesExpected = false) => {
    checked.push(label);
    for (const finding of scanText(label, text)) leaks.push(`${finding.file}: ${finding.kind}`);
    if (firebaseValuesExpected) return;
    if (text.includes(FIREBASE_VALUES.apiKey)) leaks.push(`${label}: FIREBASE_WEB_API_KEY`);
    if (text.includes(FIREBASE_VALUES.authDomain)) leaks.push(`${label}: FIREBASE_AUTH_DOMAIN`);
  };
  for (const [pathname, headers] of pages) {
    const answer = await rawRequest(port, "GET", pathname, headers);
    const text = answer.body.toString("latin1");
    const isSignIn = pathname === "/pengelola/masuk";
    if (isSignIn) signInPage = text;
    check(`${pathname} (${answer.status}${headers.Cookie ? ", with session" : ""})`, text, isSignIn);
    for (const match of text.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(match[1]);
  }
  expect(assets.size).toBeGreaterThan(3);
  for (const asset of assets) {
    const answer = await rawRequest(port, "GET", asset);
    expect(answer.status).toBe(200);
    check(asset, answer.body.toString("latin1"));
  }
  console.info(`pages and assets checked: ${checked.length}`);
  // The room page really was rendered, so its HTML was worth checking.
  expect(checked).toEqual(expect.arrayContaining([`/kamar/${PUBLIC} (200)`, "/pengelola (200, with session)"]));
  expect(leaks).toEqual([]);
  expect(signInPage.includes(FIREBASE_VALUES.apiKey), "sign-in page: FIREBASE_WEB_API_KEY").toBe(true);
  expect(signInPage.includes(FIREBASE_VALUES.authDomain), "sign-in page: FIREBASE_AUTH_DOMAIN").toBe(true);
});

test("error paths write no cookie, token, email, or message to the log (2.11)", async () => {
  test.setTimeout(120_000);
  if (!server) throw new Error("The server of the previous test is not running.");
  await clearFirestore();
  await seedRoom(PUBLIC, { verificationStatus: "verified", status: "available" });
  await seedRoom(DRAFT, { verificationStatus: "draft" });
  const port = server.port;
  const origin = `http://127.0.0.1:${port}`;

  const markers: Record<string, string> = {
    message: `PesanPenanda${tag}`,
    history: `RiwayatPenanda${tag}`,
    visitorCookie: `pengunjung-penanda-${tag}`,
    badSessionCookie: `sesi-penanda-${tag}`,
    bearerToken: `token-penanda-${tag}`,
    clickBody: `klik-penanda-${tag}`,
  };
  // A real account whose session cookie is valid until the account is
  // disabled below; its email and uid must not reach the log either.
  const disabled = await accountWithSession({ admin: true });
  markers.disabledEmail = disabled.email;
  markers.disabledUid = disabled.uid;
  markers.disabledCookie = disabled.sessionCookie;
  // A valid session for the server whose Authentication is unreachable.
  const valid = await accountWithSession({ admin: true });
  markers.validEmail = valid.email;
  markers.validCookie = valid.sessionCookie;
  // chatbot-conversation R14.6: the address is shown on public pages and in a
  // location reply, but never written to the log.
  markers.address = SERVER_ENV.KOST_ADDRESS;

  const json = { "Content-Type": "application/json" };
  const statuses: Record<string, number> = {};
  const call = async (label: string, run: () => Promise<{ status: number }>) => {
    statuses[label] = (await run()).status;
  };

  // kost-ml is down (ML_BASE_URL points at a closed port): the chat route
  // logs the kind of failure and answers with its fallback.
  await call("chat", () =>
    rawRequest(port, "POST", "/api/chat", { ...json, Cookie: `visitor=${markers.visitorCookie}` }, Buffer.from(
      JSON.stringify({ message: markers.message, history: [{ role: "user", content: markers.history }] }),
    )),
  );
  await call("chat too long", () =>
    rawRequest(port, "POST", "/api/chat", json, Buffer.from(JSON.stringify({ message: markers.message.repeat(40) }))),
  );
  await call("warm-up", () => rawRequest(port, "POST", "/api/chat/warmup"));
  await call("click", () =>
    rawRequest(port, "POST", "/api/whatsapp-clicks", { ...json, Origin: origin }, Buffer.from(JSON.stringify({ code: markers.clickBody }))),
  );
  await call("upload, bad session", () =>
    rawRequest(port, "POST", `/api/admin/rooms/${DRAFT}/photos`, {
      Origin: origin,
      Cookie: `__session=${markers.badSessionCookie}`,
      Authorization: `Bearer ${markers.bearerToken}`,
      "Content-Type": "multipart/form-data; boundary=x",
    }, Buffer.from("--x--\r\n")),
  );
  await call("panel, bad session", () => rawRequest(port, "GET", "/pengelola", { Cookie: `__session=${markers.badSessionCookie}` }));
  await call("draft photo, bad session", () =>
    rawRequest(port, "GET", `/foto/${DRAFT}/x/large.webp`, { Cookie: `__session=${markers.badSessionCookie}` }),
  );

  const app = getApps()[0] ?? initializeApp({ projectId: E2E_PROJECT_ID });
  await getAuth(app).updateUser(disabled.uid, { disabled: true });
  await call("panel, disabled account", () => rawRequest(port, "GET", "/pengelola", { Cookie: `__session=${disabled.sessionCookie}` }));
  await call("upload, disabled account", () =>
    rawRequest(port, "POST", `/api/admin/rooms/${DRAFT}/photos`, {
      Origin: origin,
      Cookie: `__session=${disabled.sessionCookie}`,
      "Content-Type": "multipart/form-data; boundary=x",
    }, Buffer.from("--x--\r\n")),
  );

  // Authentication unreachable: the session cannot be checked.
  authDown = await startStandalone({
    port: SECRETS_AUTH_DOWN_SERVER.port,
    publicBaseUrl: SECRETS_AUTH_DOWN_SERVER.publicBaseUrl,
    env: { FIREBASE_AUTH_EMULATOR_HOST: AUTH_DOWN_SERVER.authEmulatorHost },
  });
  const downPort = authDown.port;
  const downOrigin = `http://127.0.0.1:${downPort}`;
  await call("auth down: upload", () =>
    rawRequest(downPort, "POST", `/api/admin/rooms/${DRAFT}/photos`, {
      Origin: downOrigin,
      Cookie: `__session=${valid.sessionCookie}`,
      "Content-Type": "multipart/form-data; boundary=x",
    }, Buffer.from("--x--\r\n")),
  );
  await call("auth down: panel", () => rawRequest(downPort, "GET", "/pengelola", { Cookie: `__session=${valid.sessionCookie}` }));
  await call("auth down: draft photo", () =>
    rawRequest(downPort, "GET", `/foto/${DRAFT}/x/large.webp`, { Cookie: `__session=${valid.sessionCookie}` }),
  );
  await call("auth down: chat", () =>
    rawRequest(downPort, "POST", "/api/chat", json, Buffer.from(JSON.stringify({ message: markers.message }))),
  );
  // Give the servers a moment to flush their output.
  await new Promise((resolve) => setTimeout(resolve, 1_000));
  console.info(`statuses: ${JSON.stringify(statuses)}`);

  // The error paths really ran.
  expect(statuses.chat).toBe(200);
  expect(statuses["chat too long"]).toBe(422);
  expect(statuses["warm-up"]).toBe(200);
  expect(statuses["upload, bad session"]).toBe(401);
  expect(statuses["upload, disabled account"]).toBe(401);
  expect(statuses["auth down: upload"]).toBe(503);

  const logs = { [SECRETS_SERVER.port]: server.output(), [downPort]: authDown.output() };
  // The log is really read: kost-ml's failure is in it, from both servers.
  expect(logs[SECRETS_SERVER.port]).toContain("kost-ml call failed (unreachable).");
  expect(logs[downPort]).toContain("kost-ml call failed (unreachable).");
  const leaks = Object.entries(logs).flatMap(([logPort, text]) =>
    Object.entries(markers)
      .filter(([, value]) => text.includes(value))
      .map(([name]) => `port ${logPort}: ${name}`),
  );
  expect(leaks).toEqual([]);
  const lines = Object.values(logs).join("\n").split(/\r?\n/).filter((line) => line.trim() !== "");
  console.info(`log lines read: ${lines.length}`);
});
