import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { createRoom, getPublicRoom } from "@/lib/server/rooms";
import { KEY_FILE_REFUSAL } from "@/scripts/key-file-guard";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID, TEST_ENV } from "./helpers";
import { emptyEnvFile, envFileWith, npmScript, SCRIPT_VARIABLES, scriptArgs, webDir } from "./script-command";

// room-management task 3: `npm run migrate-facilities` against the Firestore
// emulator, as its own process with the arguments of the npm script
// (R11.6; design "Rencana migrasi", K10, K11, K12). The script is never run
// against a real project here (R11.7). Rooms and prices are made up; the
// markers below must never be printed, since the plan shows nothing but
// codes and facilities.

clearEmulatorBeforeEach();

const MARKERS = { roomType: "TipeRahasia7c2e", name: "NamaRahasia5d1a", price: 731_337 };

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

type Run = { code: number | null; stdout: string; stderr: string; output: string };

function runScript(
  answer: string | null,
  options: { args?: string[]; env?: Record<string, string>; unsetEnv?: readonly string[]; envFile?: string } = {},
): Promise<Run> {
  const env: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...options.env };
  for (const name of options.unsetEnv ?? []) delete env[name];
  const args = [...scriptArgs("migrate-facilities", options.envFile ?? emptyEnvFile()), ...(options.args ?? [])];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: webDir, env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr, output: stdout + stderr }));
    if (answer !== null) child.stdin.write(`${answer}\n`);
    child.stdin.end();
  });
}

// A public room in the shape from before the change, written directly.
async function oldRoom(code: string, facilities: unknown, hasAc: boolean): Promise<void> {
  const now = Timestamp.now();
  await roomDoc(code).set({
    name: MARKERS.name,
    roomType: MARKERS.roomType,
    monthlyPrice: MARKERS.price,
    facilities,
    houseLocation: "front",
    hasAc,
    status: "available",
    statusSource: "simulated",
    statusUpdatedAt: now,
    dataSource: "simulated",
    verificationStatus: "verified",
    isActive: true,
    photos: [],
    createRequestId: randomUUID(),
    createdAt: now,
    updatedAt: now,
  });
}

async function newRoom(code: string): Promise<void> {
  await createRoom({
    code,
    requestId: randomUUID(),
    name: MARKERS.name,
    roomType: MARKERS.roomType,
    monthlyPrice: MARKERS.price,
    facilities: ["bed"],
    otherFacilities: ["Rak buku"],
    houseLocation: "back",
    hasAc: false,
    statusSource: "manager",
    dataSource: "manager",
  });
}

// CONTOH-01 as it is in the real project (design "Dampak ke data yang sudah
// ada"), a room with AC written as text and AC, a conflict, and a new room.
async function fill(): Promise<void> {
  await oldRoom("CONTOH-01", ["Kasur", "Lemari", "Meja belajar"], false);
  await oldRoom("M-AC", ["Kasur", "AC", "Rak sepatu"], true);
  await oldRoom("M-KONFLIK", ["AC", "Lemari"], false);
  await newRoom("M-BARU");
}

async function snapshot(): Promise<Record<string, unknown>> {
  const docs = (await getDb().collection("rooms").get()).docs;
  return Object.fromEntries(docs.map((doc) => [doc.id, doc.data()]));
}

function expectNoRoomData(run: Run): void {
  expect(run.output).not.toContain(MARKERS.roomType);
  expect(run.output).not.toContain(MARKERS.name);
  expect(run.output).not.toContain(String(MARKERS.price));
  expect(run.output).not.toMatch(/createRequestId|statusSource|dataSource|monthlyPrice/);
}

describe("migrate-facilities against the Firestore emulator", () => {
  it("prints the target and the plan of every room, and nothing else of the rooms", { timeout: 60_000 }, async () => {
    await fill();
    const run = await runScript("tidak");
    expect(run.stdout).toContain(`Menulis ke emulator Firestore ${process.env.FIRESTORE_EMULATOR_HOST}, proyek ${EMULATOR_PROJECT_ID}.`);
    expect(run.stdout).toContain('CONTOH-01: fasilitas baku "Kasur", "Lemari", "Meja belajar"; fasilitas lainnya (kosong).');
    expect(run.stdout).toContain('M-AC: fasilitas baku "Kasur"; fasilitas lainnya "Rak sepatu".');
    expect(run.stdout).toContain('M-KONFLIK: dilewati, fasilitas memuat "AC", tetapi kamar tercatat tanpa AC.');
    expect(run.stdout).toContain("M-BARU: sudah berbentuk baru, dilewati.");
    expect(run.stdout).toContain('2 kamar akan diubah. Ketik "ya"');
    expectNoRoomData(run);
  });

  it("writes nothing when the answer is not 'ya'", { timeout: 90_000 }, async () => {
    await fill();
    const before = await snapshot();
    for (const answer of ["tidak", "", null]) {
      const run = await runScript(answer);
      expect(run.code, String(answer)).toBe(1);
      expect(run.stderr).toContain("Dibatalkan. Tidak ada yang ditulis.");
    }
    expect(await snapshot()).toEqual(before);
  });

  it("writes the plan after 'ya', changing only the facilities and updatedAt", { timeout: 60_000 }, async () => {
    await fill();
    const before = await snapshot();
    const run = await runScript("ya");
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Selesai. Diubah: 2. Dilewati: 1. Konflik: 1. Gagal: 0.");
    expectNoRoomData(run);

    const after = await snapshot();
    const changed = (code: string) => after[code] as Record<string, unknown>;
    expect(changed("CONTOH-01")).toMatchObject({ facilities: ["bed", "wardrobe", "desk"], otherFacilities: [] });
    expect(changed("M-AC")).toMatchObject({ facilities: ["bed"], otherFacilities: ["Rak sepatu"], hasAc: true });
    const without = (data: unknown, fields: string[]) =>
      Object.fromEntries(Object.entries(data as Record<string, unknown>).filter(([field]) => !fields.includes(field)));
    for (const code of ["CONTOH-01", "M-AC"]) {
      const facilityFields = ["facilities", "otherFacilities", "updatedAt"];
      expect(without(changed(code), facilityFields), code).toEqual(without(before[code], facilityFields));
      expect(changed(code).updatedAt, code).toBeInstanceOf(Timestamp);
      expect(changed(code).updatedAt, code).not.toEqual((before[code] as Record<string, unknown>).updatedAt);
    }
    // The conflict and the new room are left as they were; hasAc is never
    // changed (K11).
    expect(after["M-KONFLIK"]).toEqual(before["M-KONFLIK"]);
    expect(after["M-BARU"]).toEqual(before["M-BARU"]);
    // The public page shows the same text as before the migration.
    expect((await getPublicRoom("CONTOH-01"))!.facilities).toEqual(["Kasur", "Lemari", "Meja belajar"]);
  });

  it("skips every room when it runs again, without asking (KP7)", { timeout: 90_000 }, async () => {
    await fill();
    expect((await runScript("ya")).code).toBe(0);
    const before = await snapshot();
    const again = await runScript("ya");
    expect(again.code).toBe(0);
    expect(again.stdout).toContain("Tidak ada kamar yang perlu diubah. Dilewati: 3. Konflik: 1.");
    expect(again.stdout).not.toContain("Ketik");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses the emulator with a project that is not demo-, before reading", { timeout: 60_000 }, async () => {
    await fill();
    const run = await runScript("ya", { env: { GOOGLE_CLOUD_PROJECT: "kost-sungguhan" } });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("GOOGLE_CLOUD_PROJECT (kost-sungguhan) tidak berawalan demo-");
    expect(run.stdout).not.toContain("CONTOH-01");
  });

  it("refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, before Firestore is read (10.12)", { timeout: 60_000 }, async () => {
    // Without FIRESTORE_EMULATOR_HOST the script would read a real project.
    // Nothing here can reach Google: no credentials can be found, and the
    // refusal comes before any read.
    await fill();
    const before = await snapshot();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-buatan-tidak-ada-4b8e.json");
    const run = await runScript("ya", {
      unsetEnv: ["FIRESTORE_EMULATOR_HOST", "FIREBASE_STORAGE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"],
      env: { GOOGLE_APPLICATION_CREDENTIALS: keyFile, CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`Menulis ke proyek Google Cloud sungguhan: ${EMULATOR_PROJECT_ID}.`);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.output).not.toContain(keyFile);
    expect(run.output).not.toContain("kunci-buatan");
    expect(run.stdout).not.toContain("CONTOH-01");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses any command-line argument", { timeout: 60_000 }, async () => {
    await fill();
    const before = await snapshot();
    const run = await runScript("ya", { args: ["--project", "kost-sungguhan"] });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Skrip ini tidak menerima argumen.");
    expect(await snapshot()).toEqual(before);
  });

  it("takes its configuration from web/.env.local when the terminal has none ([turunan] T67)", { timeout: 60_000 }, async () => {
    await fill();
    const run = await runScript("ya", {
      unsetEnv: SCRIPT_VARIABLES,
      envFile: envFileWith({ ...TEST_ENV, FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST! }),
    });
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Selesai. Diubah: 2.");
  });

  it("refuses a real project when GOOGLE_APPLICATION_CREDENTIALS comes from the file, without printing its value (10.12, T66)", { timeout: 60_000 }, async () => {
    await fill();
    const before = await snapshot();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-dari-berkas-tidak-ada-2f7a.json");
    const run = await runScript("ya", {
      unsetEnv: SCRIPT_VARIABLES,
      env: { CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
      envFile: envFileWith({ ...TEST_ENV, GOOGLE_APPLICATION_CREDENTIALS: keyFile }),
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain(`Menulis ke proyek Google Cloud sungguhan: ${EMULATOR_PROJECT_ID}.`);
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.stderr).toContain("web/.env.local");
    expect(run.output).not.toContain(keyFile);
    expect(run.output).not.toContain("kunci-dari-berkas");
    expect(run.stdout).not.toContain("CONTOH-01");
    expect(await snapshot()).toEqual(before);
  });
});

describe("the migrate-facilities command", () => {
  it("is the npm script, with web/.env.local and the react-server condition", () => {
    expect(npmScript("migrate-facilities")).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/migrate-facilities.ts",
    );
  });
});
