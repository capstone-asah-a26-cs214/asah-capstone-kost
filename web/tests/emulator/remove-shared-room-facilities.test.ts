import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { clearEmulatorBeforeEach, TEST_ENV } from "./helpers";
import { emptyEnvFile, scriptArgs, webDir } from "./script-command";

// `npm run remove-shared-room-facilities` against the Firestore emulator, as
// its own process with the arguments of the npm script (owner decision,
// 4 December 2026; chatbot-conversation design 12.7). Rooms and prices are
// made up; the markers below must never be printed.

clearEmulatorBeforeEach();

const MARKERS = { roomType: "TipeRahasia91ab", name: "NamaRahasia44cd", price: 712_345 };

const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

type Run = { code: number | null; stdout: string; stderr: string; output: string };

function runScript(args: string[], env: Record<string, string> = {}): Promise<Run> {
  const childEnv: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...env };
  const fullArgs = [...scriptArgs("remove-shared-room-facilities", emptyEnvFile()), ...args];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, fullArgs, { cwd: webDir, env: childEnv });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr, output: stdout + stderr }));
    child.stdin.end();
  });
}

async function room(code: string, otherFacilities: unknown, status = "occupied"): Promise<void> {
  const now = Timestamp.fromDate(new Date("2026-12-01T03:00:00Z"));
  await roomDoc(code).set({
    name: MARKERS.name,
    roomType: MARKERS.roomType,
    monthlyPrice: MARKERS.price,
    facilities: ["bed", "private_bathroom"],
    otherFacilities,
    houseLocation: "back",
    hasAc: false,
    status,
    statusSource: "manager",
    statusUpdatedAt: now,
    dataSource: "manager",
    verificationStatus: "verified",
    isActive: true,
    photos: [],
    createRequestId: randomUUID(),
    createdAt: now,
    updatedAt: now,
  });
}

async function fill(): Promise<void> {
  await room("A-1", ["Parkir", "Rak buku"]);
  await room("A-2", ["Parki", "parkir ", "Parkir motor"], "available");
  await room("A-3", ["Parkiran", "Rak sepatu"]);
  await room("A-4", ["Parkir", 7]);
}

async function snapshot(): Promise<Record<string, Record<string, unknown>>> {
  const docs = (await getDb().collection("rooms").get()).docs;
  return Object.fromEntries(docs.map((doc) => [doc.id, doc.data()]));
}

function withoutOther(data: Record<string, unknown>): Record<string, unknown> {
  const rest = { ...data };
  delete rest.otherFacilities;
  return rest;
}

function expectNoRoomData(run: Run): void {
  expect(run.output).not.toContain(MARKERS.roomType);
  expect(run.output).not.toContain(MARKERS.name);
  expect(run.output).not.toContain(String(MARKERS.price));
  expect(run.output).not.toContain("Rak buku");
}

describe("remove-shared-room-facilities against the Firestore emulator", () => {
  it("dry-run prints the code and entries per room and writes nothing", { timeout: 60_000 }, async () => {
    await fill();
    const before = await snapshot();
    const run = await runScript(["--dry-run"]);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain(`Target: emulator Firestore ${process.env.FIRESTORE_EMULATOR_HOST}`);
    expect(run.stdout).toContain('A-1: hapus "Parkir".');
    expect(run.stdout).toContain('A-2: hapus "Parki", "parkir ".');
    expect(run.stdout).not.toContain("A-3:");
    expect(run.stdout).toContain("A-4: dilewati, fasilitas lainnya bukan daftar teks.");
    expect(run.stdout).toContain("Dry-run: 2 kamar akan diubah, 1 tanpa entri itu, 1 konflik. Tidak ada yang ditulis.");
    expectNoRoomData(run);
    expect(await snapshot()).toEqual(before);
  });

  it("write removes only those entries and changes no other field; a second run changes nothing", { timeout: 90_000 }, async () => {
    await fill();
    const before = await snapshot();
    const run = await runScript(["--write"]);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Selesai. Diubah: 2. Tanpa entri itu: 1. Konflik: 1. Gagal: 0.");
    expectNoRoomData(run);

    const after = await snapshot();
    expect(after["A-1"].otherFacilities).toEqual(["Rak buku"]);
    expect(after["A-2"].otherFacilities).toEqual(["Parkir motor"]);
    expect(after["A-3"]).toEqual(before["A-3"]);
    expect(after["A-4"]).toEqual(before["A-4"]);
    for (const code of ["A-1", "A-2"]) {
      // updatedAt, status, price, and every other field stay exactly as they were.
      expect(withoutOther(after[code])).toEqual(withoutOther(before[code]));
    }

    const again = await runScript(["--write"]);
    expect(again.code).toBe(0);
    expect(again.stdout).toContain("Tidak ada kamar yang perlu diubah. Kamar dibaca: 4. Konflik: 1.");
    expect(await snapshot()).toEqual(after);
  });

  it.each([[[]], [["--dry-run", "--write"]], [["--yes"]]])("refuses arguments %j and writes nothing", async (args) => {
    await fill();
    const before = await snapshot();
    const run = await runScript(args);
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Pakai tepat satu dari --dry-run atau --write. Tidak ada yang diubah.");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses a project that does not start with demo- while the emulator is set", async () => {
    const run = await runScript(["--dry-run"], { GOOGLE_CLOUD_PROJECT: "proyek-uji" });
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("GOOGLE_CLOUD_PROJECT tidak berawalan demo-");
    expect(run.output).not.toContain("proyek-uji");
  });
});
