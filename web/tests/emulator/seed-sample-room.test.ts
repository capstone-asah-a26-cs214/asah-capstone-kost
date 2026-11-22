import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { getAdminStorage, getDb } from "@/lib/server/firebase";
import { PHOTO_FILES } from "@/lib/server/photo-files";
import { getPublicRoom } from "@/lib/server/rooms";
import { KEY_FILE_REFUSAL } from "@/scripts/key-file-guard";
import { clearEmulatorBeforeEach, TEST_ENV } from "./helpers";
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

// Task 21: the sample room script against the emulators (6.20, 7.5, 18.4,
// 22.9). The script runs as its own process with the arguments of
// `npm run seed-sample-room`. The photo is made here with sharp and carries
// made-up EXIF and GPS data. The env file is an empty one unless a test
// gives another ([turunan] T67).

clearEmulatorBeforeEach();

const script = path.join(webDir, "scripts", "seed-sample-room.ts");
const CODE = "CONTOH-01";
const workDir = mkdtempSync(path.join(tmpdir(), "kost-web-seed-"));

async function photoWithLocation(): Promise<string> {
  const data = await sharp({
    create: { width: 2000, height: 1500, channels: 3, background: "#7a8f3c" },
  })
    .withExif({
      IFD0: { Make: "UjiKamera", Model: "Model Uji" },
      IFD3: {
        GPSLatitudeRef: "S",
        GPSLatitude: "7/1 20/1 0/1",
        GPSLongitudeRef: "E",
        GPSLongitude: "112/1 47/1 0/1",
      },
    })
    .jpeg()
    .toBuffer();
  expect((await sharp(data).metadata()).exif).toBeDefined();
  const file = path.join(workDir, "foto-uji.jpg");
  writeFileSync(file, data);
  return file;
}

type Run = { code: number | null; stdout: string; stderr: string };

function runScript(
  args: string[],
  answer: string | null,
  env: Record<string, string> = {},
  unsetEnv: readonly string[] = [],
  envFile: string = emptyEnvFile(),
): Promise<Run> {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...env };
  for (const name of unsetEnv) delete childEnv[name];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...scriptArgs("seed-sample-room", envFile), ...args], {
      cwd: webDir,
      env: childEnv,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr }));
    if (answer !== null) child.stdin.write(`${answer}\n`);
    child.stdin.end();
  });
}

const bucket = () => getAdminStorage().bucket(TEST_ENV.STORAGE_BUCKET);

async function storedObjects(): Promise<string[]> {
  const [files] = await bucket().getFiles({ prefix: `rooms/${CODE}/` });
  return files.map((file) => file.name).sort();
}

async function clearObjects(): Promise<void> {
  await bucket().deleteFiles({ prefix: `rooms/${CODE}/` });
}

describe("seed-sample-room against the emulators", () => {
  it("writes the simulated room with one photo without EXIF after 'ya'", { timeout: 90_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const run = await runScript(["--photo", photo], "ya");
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("DATA SIMULASI");
    expect(run.stdout).toContain("Menulis ke emulator");
    expect(run.stdout).toContain(`/kamar/${CODE}`);

    const stored = (await getDb().doc(`rooms/${CODE}`).get()).data()!;
    expect(stored).toMatchObject({
      monthlyPrice: 750000,
      dataSource: "simulated",
      statusSource: "simulated",
      verificationStatus: "verified",
      isActive: true,
    });
    expect(stored.photos).toHaveLength(1);
    const [entry] = stored.photos as Array<{ id: string; width: number; height: number; altText: string }>;
    expect(entry).toMatchObject({ width: 1280, height: 960 });
    expect(entry.altText).toContain("simulasi");

    const objects = await storedObjects();
    expect(objects).toEqual(
      Object.keys(PHOTO_FILES).map((file) => `rooms/${CODE}/${entry.id}/${file}`).sort(),
    );
    for (const name of objects) {
      const [data] = await bucket().file(name).download();
      const metadata = await sharp(data).metadata();
      expect(metadata.exif, name).toBeUndefined();
      expect(data.includes(Buffer.from("UjiKamera")), name).toBe(false);
    }

    const room = await getPublicRoom(CODE);
    expect(room).toMatchObject({ code: CODE, isDataSimulated: true, isStatusSimulated: true });
  });

  it("writes nothing when the answer is not 'ya'", { timeout: 60_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    for (const answer of ["tidak", "", null]) {
      const run = await runScript(["--photo", photo], answer);
      expect(run.code, String(answer)).toBe(1);
      expect(run.stderr).toContain("Dibatalkan. Tidak ada yang ditulis.");
    }
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
    expect(await storedObjects()).toEqual([]);
  });

  it("stops without a photo path", { timeout: 60_000 }, async () => {
    const run = await runScript([], "ya");
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Path foto belum diberikan.");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
  });

  it("rejects a file that is not a photo before asking", { timeout: 60_000 }, async () => {
    const file = path.join(workDir, "bukan-foto.jpg");
    writeFileSync(file, "ini bukan foto");
    const run = await runScript(["--photo", file], "ya");
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Format foto harus JPEG, PNG, atau WebP.");
    expect(run.stdout).not.toContain("Ketik");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
  });

  it("refuses emulator variables with a project that is not demo-", { timeout: 60_000 }, async () => {
    const photo = await photoWithLocation();
    const run = await runScript(["--photo", photo], "ya", { GOOGLE_CLOUD_PROJECT: "kost-sungguhan" });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("tidak berawalan demo-");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
  });

  it("refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, without printing its value (10.12)", { timeout: 60_000 }, async () => {
    // Without the Firestore and Storage emulator variables the script would
    // write to a real project. Nothing here can reach Google: no credentials
    // can be found, and the answer is "tidak", so even a script without the
    // refusal would write nothing.
    await clearObjects();
    const photo = await photoWithLocation();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-buatan-tidak-ada-7f3e.json");
    const run = await runScript(
      ["--photo", photo],
      "tidak",
      { GOOGLE_APPLICATION_CREDENTIALS: keyFile, CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
      ["FIRESTORE_EMULATOR_HOST", "FIREBASE_STORAGE_EMULATOR_HOST"],
    );
    expect(run.code).toBe(1);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.stdout + run.stderr).not.toContain(keyFile);
    expect(run.stdout + run.stderr).not.toContain("kunci-buatan");
    expect(run.stdout).not.toContain("Ketik");
    expect(run.stderr).not.toContain("Dibatalkan");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
    expect(await storedObjects()).toEqual([]);
  });

  it("still writes to the emulators while GOOGLE_APPLICATION_CREDENTIALS is set (10.12)", { timeout: 90_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const run = await runScript(["--photo", photo], "ya", {
      GOOGLE_APPLICATION_CREDENTIALS: path.join(empty, "kunci-buatan-tidak-ada-7f3e.json"),
    });
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Menulis ke emulator");
    expect((await getDb().doc(`rooms/${CODE}`).get()).data()).toMatchObject({ verificationStatus: "verified" });
  });

  it("does not overwrite the room on a second run", { timeout: 120_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    expect((await runScript(["--photo", photo], "ya")).code).toBe(0);
    const before = (await getDb().doc(`rooms/${CODE}`).get()).data();
    const objectsBefore = await storedObjects();

    const second = await runScript(["--photo", photo], "ya");
    expect(second.code).toBe(1);
    expect(second.stderr).toContain(`Kamar ${CODE} sudah ada.`);
    expect((await getDb().doc(`rooms/${CODE}`).get()).data()).toEqual(before);
    expect(await storedObjects()).toEqual(objectsBefore);
  });
});

// [turunan] T67: the script reads web/.env.local when it exists, and a
// variable already set in the terminal wins over the file.
describe("seed-sample-room with web/.env.local", () => {
  const emulatorHosts = () => ({
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST!,
    FIREBASE_STORAGE_EMULATOR_HOST: process.env.FIREBASE_STORAGE_EMULATOR_HOST!,
  });

  it("takes every value from the file when the terminal has none", { timeout: 90_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const run = await runScript(["--photo", photo], "ya", {}, SCRIPT_VARIABLES, envFileWith({ ...TEST_ENV, ...emulatorHosts() }));
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Menulis ke emulator");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(true);
  });

  it("uses the terminal value over the file, and still refuses a project that is not demo-", { timeout: 60_000 }, async () => {
    const photo = await photoWithLocation();
    const run = await runScript(
      ["--photo", photo],
      "ya",
      { GOOGLE_CLOUD_PROJECT: "kost-sungguhan" },
      [],
      envFileWith({ ...TEST_ENV, ...emulatorHosts() }),
    );
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("GOOGLE_CLOUD_PROJECT (kost-sungguhan) tidak berawalan demo-");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
  });

  it("refuses a real project when GOOGLE_APPLICATION_CREDENTIALS comes from the file, without printing its value (10.12)", { timeout: 60_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-dari-berkas-tidak-ada-9c1d.json");
    const run = await runScript(
      ["--photo", photo],
      "tidak",
      { CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
      SCRIPT_VARIABLES,
      envFileWith({ ...TEST_ENV, GOOGLE_APPLICATION_CREDENTIALS: keyFile }),
    );
    expect(run.code).toBe(1);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.stdout + run.stderr).not.toContain("kunci-dari-berkas");
    expect(run.stdout).not.toContain("Ketik");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
    expect(await storedObjects()).toEqual([]);
  });

  it("writes nothing from the file when the answer is not 'ya'", { timeout: 60_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const run = await runScript(["--photo", photo], "tidak", {}, SCRIPT_VARIABLES, envFileWith({ ...TEST_ENV, ...emulatorHosts() }));
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Dibatalkan. Tidak ada yang ditulis.");
    expect((await getDb().doc(`rooms/${CODE}`).get()).exists).toBe(false);
    expect(await storedObjects()).toEqual([]);
  });

  it("runs without the file, with Node's notice printed at most once and no value in it", { timeout: 90_000 }, async () => {
    await clearObjects();
    const photo = await photoWithLocation();
    const run = await runScript(["--photo", photo], "ya", {}, [], missingEnvFile());
    expect(run.code).toBe(0);
    expect(countNotices(run.stderr)).toBeLessThanOrEqual(1);
    const lines = run.stderr.split(/\r?\n/).filter((line) => line.trim());
    for (const line of lines) {
      expect(line).toContain(ENV_FILE_NOTICE);
      for (const value of [...Object.values(TEST_ENV), ...Object.values(emulatorHosts())]) expect(line).not.toContain(value);
    }
  });
});

describe("the seed-sample-room command", () => {
  it("is the npm script, with web/.env.local and the react-server condition", () => {
    expect(npmScript("seed-sample-room")).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/seed-sample-room.ts",
    );
  });
});

describe("the sample room file", () => {
  it("is the file the script reads", () => {
    const source = readFileSync(script, "utf8");
    expect(source).toContain('"data", "simulated", "sample-room.json"');
  });
});
