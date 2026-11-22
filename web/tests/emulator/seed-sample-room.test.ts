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
import { clearEmulatorBeforeEach, repoRoot, TEST_ENV } from "./helpers";

// Task 21: the sample room script against the emulators (6.20, 7.5, 18.4,
// 22.9). The script runs as its own process through tsx with the
// react-server condition, as `npm run seed-sample-room` runs it. The photo is
// made here with sharp and carries made-up EXIF and GPS data.

clearEmulatorBeforeEach();

const webDir = path.join(repoRoot, "web");
const tsxCli = path.join(webDir, "node_modules", "tsx", "dist", "cli.mjs");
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
  unsetEnv: string[] = [],
): Promise<Run> {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...env };
  for (const name of unsetEnv) delete childEnv[name];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [tsxCli, "--conditions=react-server", script, ...args], {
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

describe("the sample room file", () => {
  it("is the file the script reads", () => {
    const source = readFileSync(script, "utf8");
    expect(source).toContain('"data", "simulated", "sample-room.json"');
  });
});
