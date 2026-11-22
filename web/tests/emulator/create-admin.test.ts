import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getAdminAuth } from "@/lib/server/firebase";
import { KEY_FILE_REFUSAL } from "@/scripts/key-file-guard";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID, TEST_ENV } from "./helpers";
import {
  countNotices,
  emptyEnvFile,
  ENV_FILE_NOTICE,
  envFileWith,
  missingEnvFile,
  npmScript,
  SCRIPT_VARIABLES,
  scriptArgs,
  webDir,
} from "./script-command";

// Task 33: the create-admin script against the Authentication emulator
// (10.1 to 10.7, 10.10). The script runs as its own process with the
// arguments of `npm run create-admin`, and gets its answers on stdin. Every
// email is made up, on a reserved test domain. The env file is an empty one
// unless a test gives another ([turunan] T67).

clearEmulatorBeforeEach();

type Run = { code: number | null; stdout: string; stderr: string; output: string };

function runScript(
  answers: string[] | null,
  options: { args?: string[]; env?: Record<string, string>; unsetEnv?: readonly string[]; envFile?: string } = {},
): Promise<Run> {
  const env: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...options.env };
  for (const name of options.unsetEnv ?? []) delete env[name];
  const args = [...scriptArgs("create-admin", options.envFile ?? emptyEnvFile()), ...(options.args ?? [])];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: webDir,
      env,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr, output: stdout + stderr }));
    if (answers !== null) child.stdin.write(answers.map((answer) => `${answer}\n`).join(""));
    child.stdin.end();
  });
}

const newEmail = () => `pengelola-${randomUUID()}@example.test`;

type OobCode = { email: string; requestType: string; oobCode: string; oobLink: string };

async function oobCodesFor(email: string): Promise<OobCode[]> {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const response = await fetch(`http://${host}/emulator/v1/projects/${EMULATOR_PROJECT_ID}/oobCodes`);
  expect(response.ok).toBe(true);
  const body = (await response.json()) as { oobCodes?: OobCode[] };
  return (body.oobCodes ?? []).filter((code) => code.email === email);
}

async function allUsers() {
  return (await getAdminAuth().listUsers(1000)).users;
}

// 10.4: nothing secret or personal in what the script prints.
function expectNothingSecret(run: Run, email: string, codes: OobCode[] = [], uid?: string): void {
  expect(run.output).not.toContain(email);
  if (uid) expect(run.output).not.toContain(uid);
  expect(run.output).not.toMatch(/oobCode|https?:\/\//i);
  for (const code of codes) {
    expect(run.output).not.toContain(code.oobCode);
    expect(run.output).not.toContain(code.oobLink);
  }
}

describe("create-admin against the Authentication emulator", () => {
  it("creates an account without a password, sets the admin claim, and has the set-password email sent (10.1)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"]);
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(`Menulis ke emulator Authentication ${process.env.FIREBASE_AUTH_EMULATOR_HOST}, proyek ${EMULATOR_PROJECT_ID}.`);
    expect(run.stdout).toContain("Akun baru dibuat tanpa kata sandi.");
    expect(run.stdout).toContain("Email atur kata sandi dikirim ke alamat itu.");

    const user = await getAdminAuth().getUserByEmail(email);
    expect(user.customClaims).toEqual({ admin: true });
    expect(user.providerData.some((provider) => provider.providerId === "password")).toBe(false);

    const codes = await oobCodesFor(email);
    expectNothingSecret(run, email, codes, user.uid);
    expect(codes.map((code) => code.requestType)).toEqual(["PASSWORD_RESET"]);
  });

  it("lower-cases and trims the typed email", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([`  ${email.toUpperCase()}  `, "ya"]);
    expect(run.code).toBe(0);
    expect((await getAdminAuth().getUserByEmail(email)).customClaims).toEqual({ admin: true });
  });

  it("gives an existing account with a password the claim, keeps its other claims, and sends no email (10.2)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const existing = await getAdminAuth().createUser({ email, password: randomUUID() });
    await getAdminAuth().setCustomUserClaims(existing.uid, { peran: "uji" });
    const before = (await allUsers()).length;

    const run = await runScript([email, "ya"]);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Akun sudah ada; tidak dibuat akun kedua.");
    expect(run.stdout).toContain("email atur kata sandi tidak dikirim");
    expect((await allUsers()).length).toBe(before);
    expect((await getAdminAuth().getUser(existing.uid)).customClaims).toEqual({ peran: "uji", admin: true });
    expect(await oobCodesFor(email)).toEqual([]);
    expectNothingSecret(run, email, [], existing.uid);
  });

  it("sends the email again to an existing account that has no password yet (10.10)", { timeout: 90_000 }, async () => {
    const email = newEmail();
    expect((await runScript([email, "ya"])).code).toBe(0);
    const second = await runScript([email, "ya"]);
    expect(second.code).toBe(0);
    expect(second.stdout).toContain("Akun sudah ada; tidak dibuat akun kedua.");
    expect((await allUsers()).filter((user) => user.email === email)).toHaveLength(1);
    const codes = await oobCodesFor(email);
    expect(codes).toHaveLength(2);
    expectNothingSecret(second, email, codes);
  });

  it("changes nothing when the answer is not 'ya' (10.6)", { timeout: 90_000 }, async () => {
    const email = newEmail();
    for (const answers of [[email, "tidak"], [email, ""], [email]]) {
      const run = await runScript(answers);
      expect(run.code, JSON.stringify(answers)).toBe(1);
      expect(run.stderr).toContain("Dibatalkan. Tidak ada yang diubah.");
      expectNothingSecret(run, email);
    }
    expect(await allUsers()).toEqual([]);
    expect(await oobCodesFor(email)).toEqual([]);
  });

  it("stops before asking for confirmation when the email is not valid, without repeating it (10.6)", { timeout: 60_000 }, async () => {
    for (const typed of ["bukan-email", "", "dua@@example.test"]) {
      const run = await runScript([typed, "ya"]);
      expect(run.code, typed).toBe(1);
      expect(run.stderr).toContain("Email tidak berformat sah. Tidak ada yang diubah.");
      expect(run.stdout).not.toContain("Ketik");
      if (typed) expect(run.output).not.toContain(typed);
    }
    expect(await allUsers()).toEqual([]);
  });

  it("refuses any command-line argument without printing it (10.3)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    for (const args of [["--password", "rahasia-uji-123"], [email], ["--email", email]]) {
      const run = await runScript([email, "ya"], { args });
      expect(run.code, args.join(" ")).toBe(1);
      expect(run.stderr).toContain("Skrip ini tidak menerima argumen.");
      expect(run.output).not.toContain("rahasia-uji-123");
      expect(run.output).not.toContain(email);
    }
    expect(await allUsers()).toEqual([]);
  });

  it("refuses the emulator with a project that is not demo- (10.7)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], { env: { GOOGLE_CLOUD_PROJECT: "kost-sungguhan" } });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("tidak berawalan demo-");
    expect(await allUsers()).toEqual([]);
  });

  it("stops with a message when Authentication cannot be reached after 'ya' (10.10)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], { env: { FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:1" } });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Firebase Authentication gagal saat mencari akun. Sudah selesai: belum ada.");
    expectNothingSecret(run, email);
    expect(await allUsers()).toEqual([]);
  });

  it("names a real project as the target and stops at a refused confirmation (10.5)", { timeout: 60_000 }, async () => {
    // Nothing here can reach Google: there is no Authentication emulator,
    // and no usable credentials either, should the script call anyway. The
    // key file variable is left out, since the script refuses it (10.12).
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const email = newEmail();
    const run = await runScript([email, "tidak"], {
      unsetEnv: ["FIREBASE_AUTH_EMULATOR_HOST", "GOOGLE_APPLICATION_CREDENTIALS"],
      env: { CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`Menulis ke proyek Firebase sungguhan: ${EMULATOR_PROJECT_ID}.`);
    expect(run.stderr).toContain("Dibatalkan. Tidak ada yang diubah.");
    expectNothingSecret(run, email);
  });

  it("refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, without printing its value (10.12)", { timeout: 60_000 }, async () => {
    // As above, nothing here can reach Google. The answer is "tidak", so even
    // a script without the refusal would change nothing.
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-buatan-tidak-ada-7f3e.json");
    const email = newEmail();
    const run = await runScript([email, "tidak"], {
      unsetEnv: ["FIREBASE_AUTH_EMULATOR_HOST"],
      env: {
        GOOGLE_APPLICATION_CREDENTIALS: keyFile,
        CLOUDSDK_CONFIG: empty,
        APPDATA: empty,
        METADATA_SERVER_DETECTION: "none",
      },
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`Menulis ke proyek Firebase sungguhan: ${EMULATOR_PROJECT_ID}.`);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.output).not.toContain(keyFile);
    expect(run.output).not.toContain("kunci-buatan");
    expect(run.stdout).not.toContain("Email pengelola");
    expect(run.stderr).not.toContain("Dibatalkan");
    expectNothingSecret(run, email);
    expect(await allUsers()).toEqual([]);
  });

  it("still writes to the emulator while GOOGLE_APPLICATION_CREDENTIALS is set (10.12)", { timeout: 60_000 }, async () => {
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const email = newEmail();
    const run = await runScript([email, "ya"], {
      env: { GOOGLE_APPLICATION_CREDENTIALS: path.join(empty, "kunci-buatan-tidak-ada-7f3e.json") },
    });
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Menulis ke emulator Authentication");
    expect((await getAdminAuth().getUserByEmail(email)).customClaims).toEqual({ admin: true });
  });
});

// [turunan] T67: the script reads web/.env.local when it exists, and a
// variable already set in the terminal wins over the file.
describe("create-admin with web/.env.local", () => {
  const emulatorHosts = () => ({
    FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST!,
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST!,
    FIREBASE_STORAGE_EMULATOR_HOST: process.env.FIREBASE_STORAGE_EMULATOR_HOST!,
  });

  it("takes every value from the file when the terminal has none", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], {
      unsetEnv: SCRIPT_VARIABLES,
      envFile: envFileWith({ ...TEST_ENV, ...emulatorHosts() }),
    });
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(`Menulis ke emulator Authentication ${process.env.FIREBASE_AUTH_EMULATOR_HOST}, proyek ${EMULATOR_PROJECT_ID}.`);
    expect((await getAdminAuth().getUserByEmail(email)).customClaims).toEqual({ admin: true });
  });

  it("uses the terminal value over the file", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], {
      envFile: envFileWith({ ...TEST_ENV, ...emulatorHosts(), GOOGLE_CLOUD_PROJECT: "kost-dari-berkas" }),
    });
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(`proyek ${EMULATOR_PROJECT_ID}.`);
    expect(run.output).not.toContain("kost-dari-berkas");
    expect((await getAdminAuth().getUserByEmail(email)).customClaims).toEqual({ admin: true });
  });

  it("still refuses the emulator when the terminal names a project that is not demo- (10.7)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], {
      env: { GOOGLE_CLOUD_PROJECT: "kost-sungguhan" },
      envFile: envFileWith({ ...TEST_ENV, ...emulatorHosts() }),
    });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("tidak berawalan demo-");
    expect(await allUsers()).toEqual([]);
  });

  it("refuses a real project when GOOGLE_APPLICATION_CREDENTIALS comes from the file, without printing its value (10.12)", { timeout: 60_000 }, async () => {
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-dari-berkas-tidak-ada-9c1d.json");
    const email = newEmail();
    const run = await runScript([email, "tidak"], {
      unsetEnv: SCRIPT_VARIABLES,
      env: { CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
      envFile: envFileWith({ ...TEST_ENV, GOOGLE_APPLICATION_CREDENTIALS: keyFile }),
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`Menulis ke proyek Firebase sungguhan: ${EMULATOR_PROJECT_ID}.`);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.output).not.toContain(keyFile);
    expect(run.output).not.toContain("kunci-dari-berkas");
    expect(run.stdout).not.toContain("Email pengelola");
    expect(await allUsers()).toEqual([]);
  });

  it("changes nothing from the file when the answer is not 'ya' (10.6)", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "tidak"], {
      unsetEnv: SCRIPT_VARIABLES,
      envFile: envFileWith({ ...TEST_ENV, ...emulatorHosts() }),
    });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Dibatalkan. Tidak ada yang diubah.");
    expect(await allUsers()).toEqual([]);
  });

  it("runs without the file, with Node's notice printed at most once and no value in it", { timeout: 60_000 }, async () => {
    const email = newEmail();
    const run = await runScript([email, "ya"], { envFile: missingEnvFile() });
    expect(run.code).toBe(0);
    expect(countNotices(run.stderr)).toBeLessThanOrEqual(1);
    const values = [...Object.values(TEST_ENV), ...Object.values(emulatorHosts()), email];
    const noticeLines = run.stderr.split(/\r?\n/).filter((line) => line.includes(ENV_FILE_NOTICE));
    for (const line of noticeLines) {
      for (const value of values) expect(line).not.toContain(value);
    }
    expect(run.stderr.split(/\r?\n/).filter((line) => line.trim() && !line.includes(ENV_FILE_NOTICE))).toEqual([]);
  });
});

describe("the create-admin command", () => {
  it("is the npm script, run through tsx with the react-server condition", () => {
    expect(npmScript("create-admin")).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/create-admin.ts",
    );
  });
});
