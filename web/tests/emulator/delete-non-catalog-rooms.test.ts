import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { wibDate } from "@/lib/server/day";
import { getAdminStorage, getDb, Timestamp } from "@/lib/server/firebase";
import { listMaintenanceLogs } from "@/lib/server/maintenance-logs";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { deleteNonCatalogRoom, listAdminRooms, listPublicRooms } from "@/lib/server/rooms";
import { getMostAskedRooms } from "@/lib/server/whatsapp-clicks";
import { KEY_FILE_REFUSAL } from "@/scripts/key-file-guard";
import { clearEmulatorBeforeEach, emulatorContents, TEST_ENV } from "./helpers";
import { emptyEnvFile, scriptArgs, webDir } from "./script-command";

// room-management task 19 (R13.1 to R13.12): `npm run delete-non-catalog-rooms`
// against the Firestore and Storage emulators, as its own process with the
// arguments of the npm script. Twenty made-up public rooms and four targets
// (inactive, draft, test, simulated draft) with photo objects, and history
// that refers to the targets. The markers must never be printed.

clearEmulatorBeforeEach();

const MARKERS = { name: "NamaRahasia5e1f", roomType: "TipeRahasia7c2a", price: 734_567 };
const PUBLIC_CODES = Array.from({ length: 20 }, (_, i) => `NC-P${String(i + 1).padStart(2, "0")}`);
const TARGETS = {
  "NC-X01": { isActive: false, verificationStatus: "verified" },
  "NC-D01": { isActive: true, verificationStatus: "draft" },
  "NC-UJI01": { isActive: true, verificationStatus: "draft", dataSource: "manager" },
  "NC-SIM01": { isActive: false, verificationStatus: "draft", dataSource: "simulated", statusSource: "simulated" },
} as const;
const TARGET_CODES = Object.keys(TARGETS).sort();
const FILES = ["thumb.webp", "large.webp", "og.jpg"];

const bucket = () => getAdminStorage().bucket(TEST_ENV.STORAGE_BUCKET);
const roomDoc = (code: string) => getDb().collection("rooms").doc(code);

type Run = { code: number | null; stdout: string; stderr: string; output: string };

function runScript(args: string[], options: { env?: Record<string, string>; unsetEnv?: readonly string[] } = {}): Promise<Run> {
  const env: NodeJS.ProcessEnv = { ...process.env, ...TEST_ENV, ...options.env };
  for (const name of options.unsetEnv ?? []) delete env[name];
  const fullArgs = [...scriptArgs("delete-non-catalog-rooms", emptyEnvFile()), ...args];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, fullArgs, { cwd: webDir, env });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, stdout, stderr, output: stdout + stderr }));
    child.stdin.end();
  });
}

function newBackupDir(): string {
  return path.join(mkdtempSync(path.join(tmpdir(), "kost-backup-")), "backup");
}

async function room(code: string, overrides: Record<string, unknown> = {}, photoIds: string[] = []): Promise<void> {
  const now = Timestamp.fromDate(new Date("2026-12-01T03:00:00Z"));
  await roomDoc(code).set({
    name: MARKERS.name,
    roomType: MARKERS.roomType,
    monthlyPrice: MARKERS.price,
    facilities: { bed: true },
    otherFacilities: [],
    houseLocation: "back",
    hasAc: false,
    status: "available",
    statusSource: "manager",
    statusUpdatedAt: now,
    dataSource: "manager",
    verificationStatus: "verified",
    isActive: true,
    photos: photoIds.map((id) => ({ id, altText: null, width: 800, height: 600, createdAt: now })),
    createRequestId: randomUUID(),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  for (const id of photoIds) {
    for (const file of FILES) await bucket().file(`rooms/${code}/${id}/${file}`).save(Buffer.from(`${code}-${id}-${file}`));
  }
}

async function fill(publicCount = 20): Promise<void> {
  await bucket().deleteFiles({ prefix: "rooms/NC-" });
  for (const code of PUBLIC_CODES.slice(0, publicCount)) await room(code, {}, code === "NC-P01" ? [randomUUID()] : []);
  for (const [code, overrides] of Object.entries(TARGETS)) {
    await room(code, overrides, code === "NC-SIM01" ? [] : [randomUUID(), randomUUID()]);
  }
  const at = Timestamp.fromDate(new Date("2026-11-20T03:00:00Z"));
  await getDb().collection("roomStatusEvents").add({ roomCode: "NC-X01", kind: "status", from: "available", to: "occupied", at, isSimulated: false });
  await getDb().collection("roomStatusEvents").add({ roomCode: "NC-P02", kind: "status", from: "occupied", to: "available", at, isSimulated: false });
  await getDb().collection("whatsappClickDays").doc(wibDate()).set({ counts: { "NC-D01": 4, "NC-P01": 2 } });
  await getDb().collection("visitDays").doc(wibDate()).set({ sources: {}, pages: {}, rooms: { "NC-UJI01": 3 } });
  await getDb().collection("maintenanceLogs").add({
    location: "NC-X01",
    category: "electricity",
    note: "Catatan uji",
    status: "reported",
    reportedDay: "2026-12-01",
    doneDay: null,
    createdAt: at,
    updatedAt: at,
  });
}

async function objectsUnder(code: string): Promise<string[]> {
  const [files] = await bucket().getFiles({ prefix: `rooms/${code}/` });
  return files.map((file) => `${file.name} ${String(file.metadata.md5Hash)}`).sort();
}

function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"))
    .sort();
}

function expectNoRoomData(run: Run): void {
  expect(run.output).not.toContain(MARKERS.name);
  expect(run.output).not.toContain(MARKERS.roomType);
  expect(run.output).not.toContain(String(MARKERS.price));
  expect(run.output).not.toContain(TEST_ENV.STORAGE_BUCKET);
}

beforeEach(async () => {
  await bucket().deleteFiles({ prefix: "rooms/NC-" });
});

describe("delete-non-catalog-rooms against the emulators", () => {
  it("dry-run reports every target, writes a full backup that matches the bucket, and changes nothing (R13.6, R13.7)", { timeout: 120_000 }, async () => {
    await fill();
    const before = await emulatorContents();
    const dir = newBackupDir();
    const run = await runScript(["--dry-run", "--backup-dir", dir]);
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("Kamar dibaca: 24. Kamar publik: 20. Sasaran: 4.");
    expect(run.stdout).toContain(
      "sasaran NC-X01: aktif=tidak verifikasi=verified sumber_data=manager status=available foto=2 (objek 6) updatedAt=2026-12-01T03:00:00.000Z roomStatusEvents=1 klik_wa=0 kunjungan=0 perawatan=1",
    );
    expect(run.stdout).toContain("sasaran NC-D01: aktif=ya verifikasi=draft");
    expect(run.stdout).toMatch(/sasaran NC-D01: .* klik_wa=4 /);
    expect(run.stdout).toMatch(/sasaran NC-UJI01: .* kunjungan=3 /);
    expect(run.stdout).toContain("sasaran NC-SIM01: aktif=tidak verifikasi=draft sumber_data=simulated");
    expect(run.stdout).not.toContain("sasaran NC-P");
    expect(run.stdout).toContain("BACKUP_OK sasaran=4 objek=18");
    expectNoRoomData(run);
    expect(await emulatorContents()).toEqual(before);

    // The backup: one JSON per target with the raw document, a copy of every
    // object with the same bytes, and the manifest.
    const files = filesIn(dir);
    expect(files.filter((file) => file.startsWith("rooms/"))).toEqual(TARGET_CODES.map((code) => `rooms/${code}.json`));
    expect(files.filter((file) => file.startsWith("photos/"))).toHaveLength(18);
    const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8"));
    expect(manifest.targets.map((target: { code: string }) => target.code)).toEqual(TARGET_CODES);
    const saved = JSON.parse(readFileSync(path.join(dir, "rooms/NC-X01.json"), "utf8"));
    expect(saved.code).toBe("NC-X01");
    expect(saved.data.isActive).toBe(false);
    expect(saved.data.monthlyPrice).toBe(MARKERS.price);
    expect(saved.data.updatedAt).toEqual({ __timestamp: "2026-12-01T03:00:00.000Z" });
    const [first] = (await bucket().getFiles({ prefix: "rooms/NC-X01/" }))[0];
    const [content] = await first.download();
    expect(readFileSync(path.join(dir, "photos", "NC-X01", ...first.name.slice("rooms/NC-X01/".length).split("/")))).toEqual(content);

    // A second dry-run into the same folder never replaces the backup.
    const again = await runScript(["--dry-run", "--backup-dir", dir]);
    expect(again.code).toBe(1);
    expect(again.stderr).toContain("Folder cadangan sudah berisi manifest.json.");
    expect(filesIn(dir)).toEqual(files);
  });

  it("write deletes the targets and their photos only; public rooms, their photos, and history stay; the app still reads (R13.9, R13.10, R13.12)", { timeout: 180_000 }, async () => {
    await fill();
    const before = await emulatorContents();
    const dir = newBackupDir();
    expect((await runScript(["--dry-run", "--backup-dir", dir])).code).toBe(0);

    const run = await runScript(["--write", "--backup-dir", dir]);
    expect(run.stderr).toBe("");
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("NC-X01: dokumen dihapus, objek foto dihapus 6.");
    expect(run.stdout).toContain("NC-SIM01: dokumen dihapus, objek foto dihapus 0.");
    expect(run.stdout).toContain("Selesai. Dihapus: 4. Sudah tidak ada: 0. Ditolak (publik): 0. Objek foto dihapus: 18. Kamar tersisa: 20.");
    expectNoRoomData(run);

    const after = await emulatorContents();
    const roomPaths = Object.keys(after.documents).filter((name) => name.startsWith("rooms/")).sort();
    expect(roomPaths).toEqual(PUBLIC_CODES.map((code) => `rooms/${code}`));
    for (const code of PUBLIC_CODES) expect(after.documents[`rooms/${code}`]).toEqual(before.documents[`rooms/${code}`]);
    for (const code of TARGET_CODES) expect(await objectsUnder(code)).toEqual([]);
    expect(after.objects).toEqual(before.objects.filter((line) => line.startsWith("rooms/NC-P01/")));
    // History is untouched.
    const history = (docs: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(docs).filter(([name]) => !name.startsWith("rooms/")));
    expect(history(after.documents)).toEqual(history(before.documents));

    // The app keeps working with history that names deleted rooms.
    expect((await listPublicRooms()).map((room) => room.code)).toEqual(PUBLIC_CODES);
    const mostAsked = await getMostAskedRooms();
    expect(mostAsked.rooms.map((room) => room.code)).toEqual(["NC-P01"]);
    expect((await listRoomStatusEvents()).map((event) => event.roomCode).sort()).toEqual(["NC-P02", "NC-X01"]);
    expect((await listMaintenanceLogs()).map((log) => log.location)).toEqual(["NC-X01"]);
    const summary = summarizeDashboard(await listAdminRooms(), new Date());
    expect(summary.total).toBe(20);
    expect(summary.hiddenRooms).toEqual([]);

    // A second write and a new dry-run find nothing and do not fail (R13.11).
    const second = await runScript(["--write", "--backup-dir", dir]);
    expect(second.code).toBe(0);
    expect(second.stdout).toContain("Sasaran: 0.");
    expect(second.stdout).toContain("Selesai. Dihapus: 0. Sudah tidak ada: 0. Ditolak (publik): 0. Objek foto dihapus: 0. Kamar tersisa: 20.");
    const check = await runScript(["--dry-run", "--backup-dir", newBackupDir()]);
    expect(check.code).toBe(0);
    expect(check.stdout).toContain("Kamar dibaca: 20. Kamar publik: 20. Sasaran: 0.");
    expect(check.stdout).toContain("BACKUP_OK sasaran=0 objek=0");
    expect(await emulatorContents()).toEqual(after);
  });

  it("deletes the objects a failed run left behind for a code of the backup (R13.11)", { timeout: 180_000 }, async () => {
    await fill();
    const dir = newBackupDir();
    expect((await runScript(["--dry-run", "--backup-dir", dir])).code).toBe(0);
    // As if an earlier write stopped after the document of NC-X01 was deleted.
    expect(await deleteNonCatalogRoom("NC-X01")).toBe("deleted");
    expect(await objectsUnder("NC-X01")).toHaveLength(6);
    const run = await runScript(["--write", "--backup-dir", dir]);
    expect(run.code).toBe(0);
    expect(run.stdout).toContain("NC-X01: sisa objek foto dihapus 6.");
    expect(run.stdout).toContain("Selesai. Dihapus: 3.");
    expect(await objectsUnder("NC-X01")).toEqual([]);
  });

  it("refuses when the catalogue does not hold exactly 20 rooms, and changes nothing (R13.4)", { timeout: 120_000 }, async () => {
    await fill(19);
    const before = await emulatorContents();
    const dir = newBackupDir();
    const run = await runScript(["--dry-run", "--backup-dir", dir]);
    expect(run.code).toBe(1);
    expect(run.stderr).toContain("Ditolak: kamar publik 19, bukan tepat 20. Tidak ada yang dihapus.");
    expect(existsSync(dir)).toBe(false);

    await room("NC-P20");
    await room("NC-P21");
    const more = await runScript(["--write", "--backup-dir", dir]);
    expect(more.code).toBe(1);
    expect(more.stderr).toContain("Ditolak: kamar publik 21, bukan tepat 20.");
    const after = await emulatorContents();
    expect(Object.keys(after.documents).filter((name) => name.startsWith("rooms/NC-X"))).toEqual(
      Object.keys(before.documents).filter((name) => name.startsWith("rooms/NC-X")),
    );
    expect(after.objects).toEqual(before.objects);
  });

  it("refuses to write without a backup, or with one that no longer matches the bucket (R13.8)", { timeout: 180_000 }, async () => {
    await fill();
    const before = await emulatorContents();
    const none = await runScript(["--write", "--backup-dir", newBackupDir()]);
    expect(none.code).toBe(1);
    expect(none.stderr).toContain("Ditolak, cadangan tidak cocok: manifest.json tidak ada atau tidak terbaca.");
    expect(await emulatorContents()).toEqual(before);

    const dir = newBackupDir();
    expect((await runScript(["--dry-run", "--backup-dir", dir])).code).toBe(0);
    // A photo added after the backup, and a copy changed in the folder.
    await bucket().file(`rooms/NC-D01/${randomUUID()}/thumb.webp`).save(Buffer.from("baru"));
    const changed = await runScript(["--write", "--backup-dir", dir]);
    expect(changed.code).toBe(1);
    expect(changed.stderr).toContain("NC-D01: objek di Storage (7) tidak sama dengan cadangan (6).");
    const copy = filesIn(dir).find((file) => file.startsWith("photos/NC-X01/"))!;
    writeFileSync(path.join(dir, ...copy.split("/")), "rusak");
    const broken = await runScript(["--write", "--backup-dir", dir]);
    expect(broken.code).toBe(1);
    expect(broken.stderr).toContain("NC-X01: salinan");
    rmSync(path.join(dir, "rooms", "NC-UJI01.json"));
    const noJson = await runScript(["--write", "--backup-dir", dir]);
    expect(noJson.stderr).toContain("NC-UJI01: JSON dokumen tidak ada atau tidak cocok.");
    expect(Object.keys((await emulatorContents()).documents).filter((name) => name.startsWith("rooms/"))).toHaveLength(24);
  });

  it("deleteNonCatalogRoom refuses a public room and answers missing for a room that is gone (R13.5, R13.11)", async () => {
    await room("NC-P01");
    await room("NC-D01", TARGETS["NC-D01"]);
    expect(await deleteNonCatalogRoom("NC-P01")).toBe("refused-public");
    expect((await roomDoc("NC-P01").get()).exists).toBe(true);
    expect(await deleteNonCatalogRoom("NC-D01")).toBe("deleted");
    expect(await deleteNonCatalogRoom("NC-D01")).toBe("missing");
    expect(await deleteNonCatalogRoom("TIDAK-ADA")).toBe("missing");
    await expect(deleteNonCatalogRoom("a/b")).rejects.toThrow();
  });

  it.each([[[]], [["--dry-run"]], [["--write", "--backup-dir"]], [["--dry-run", "--write", "x"]], [["--yes", "--backup-dir", "x"]]])(
    "refuses arguments %j before reading anything",
    async (args) => {
      const run = await runScript(args);
      expect(run.code).toBe(1);
      expect(run.stderr).toContain("Pakai tepat: --dry-run --backup-dir <folder> atau --write --backup-dir <folder>.");
      expect(run.stdout).toBe("");
    },
  );

  it("refuses a project without demo- and one emulator without the other", { timeout: 60_000 }, async () => {
    const project = await runScript(["--dry-run", "--backup-dir", newBackupDir()], { env: { GOOGLE_CLOUD_PROJECT: "proyek-uji" } });
    expect(project.code).toBe(1);
    expect(project.stderr).toContain("GOOGLE_CLOUD_PROJECT tidak berawalan demo-");
    expect(project.output).not.toContain("proyek-uji");
    const half = await runScript(["--dry-run", "--backup-dir", newBackupDir()], { unsetEnv: ["FIREBASE_STORAGE_EMULATOR_HOST"] });
    expect(half.code).toBe(1);
    expect(half.stderr).toContain("FIRESTORE_EMULATOR_HOST dan FIREBASE_STORAGE_EMULATOR_HOST harus terpasang bersama.");
  });

  it("refuses a real project while GOOGLE_APPLICATION_CREDENTIALS is set, before reading (project-foundation 10.12)", { timeout: 60_000 }, async () => {
    await fill();
    const before = await emulatorContents();
    const empty = mkdtempSync(path.join(tmpdir(), "kost-web-no-credentials-"));
    const keyFile = path.join(empty, "kunci-buatan-tidak-ada-9d3c.json");
    const run = await runScript(["--dry-run", "--backup-dir", newBackupDir()], {
      unsetEnv: ["FIRESTORE_EMULATOR_HOST", "FIREBASE_STORAGE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"],
      env: { GOOGLE_APPLICATION_CREDENTIALS: keyFile, CLOUDSDK_CONFIG: empty, APPDATA: empty, METADATA_SERVER_DETECTION: "none" },
    });
    expect(run.code).toBe(1);
    expect(run.stdout).toContain("Target: proyek Google Cloud sungguhan");
    expect(run.stderr).toContain(KEY_FILE_REFUSAL);
    expect(run.output).not.toContain("kunci-buatan");
    expect(run.output).not.toContain(TEST_ENV.GOOGLE_CLOUD_PROJECT);
    expect(await emulatorContents()).toEqual(before);
  });
});
