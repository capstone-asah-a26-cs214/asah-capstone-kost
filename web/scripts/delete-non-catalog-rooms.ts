// Deletes, once, every room document that is not in the public catalogue,
// with its photos in Cloud Storage, after a full backup (room-management R13;
// design K23 to K27). Owner's explicit approval of deleting production data,
// 8 December 2026 (CLAUDE.md section 12): Kost Umik Susi has only the 20
// rooms of the public catalogue.
//
//   npm run delete-non-catalog-rooms -- --dry-run --backup-dir <folder>
//   npm run delete-non-catalog-rooms -- --write --backup-dir <folder>
//
// --dry-run reads the rooms, prints per target the fields the owner asked
// for and the counts of related data, writes the backup to the folder (one
// JSON per room document, a copy of every object under rooms/<code>/, and
// manifest.json with sizes and md5), reads it back, and checks it against
// the bucket. It writes nothing to Firestore or Storage, and never replaces
// an existing manifest: a second dry-run needs a new folder.
//
// --write reads again, refuses unless the backup in the folder covers every
// current target, then per target deletes the document in a transaction that
// refuses a public room, and then its objects. Objects left by an earlier run
// for a code of the manifest that has no document any more are deleted too.
// It reads the rooms again at the end and fails unless exactly 20 rooms are
// left, all public. History (roomStatusEvents, whatsappClickDays, visitDays,
// maintenanceLogs, chatEvents) is never touched.
//
// Both refuse when the catalogue does not hold exactly 20 rooms, or a target
// is active and verified. Run by node with tsx and --conditions=react-server,
// like the other admin scripts; npm also loads web/.env.local when it exists.
// Against a real project it uses the Google credentials of whoever runs it
// and stops while GOOGLE_APPLICATION_CREDENTIALS is set (project-foundation
// 10.12). The project id and the bucket name are not printed.

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { getDb } from "@/lib/server/firebase";
import { MAINTENANCE_LOGS_COLLECTION } from "@/lib/server/maintenance-logs";
import { ROOM_STATUS_EVENTS_COLLECTION } from "@/lib/server/room-status-events";
import { deleteNonCatalogRoom, listRoomDocumentsForBackup } from "@/lib/server/rooms";
import { deleteObject, downloadObject, listObjects, type ListedObject } from "@/lib/server/storage";
import { VISIT_DAYS_COLLECTION } from "@/lib/server/visits";
import { WHATSAPP_CLICK_DAYS_COLLECTION } from "@/lib/server/whatsapp-clicks";
import { keyFileRefusal } from "./key-file-guard";
import {
  BACKUP_MANIFEST_FILE,
  type BackupFileCheck,
  type BackupManifest,
  checkBackup,
  type LiveObject,
  leftoverCodes,
  md5Base64,
  objectPrefix,
  photoFileName,
  planCleanup,
  type RawRoom,
  refusalText,
  relatedCounts,
  type RelatedSources,
  remainingProblem,
  roomFileName,
  targetLine,
} from "./non-catalog-room-cleanup";

const USAGE =
  "Pakai tepat: --dry-run --backup-dir <folder> atau --write --backup-dir <folder>. Tidak ada yang dibaca atau diubah.";

class StopError extends Error {}

type Mode = "dry-run" | "write";

function parseArgs(argv: string[]): { mode: Mode; backupDir: string } {
  if (argv.length !== 3 || argv[1] !== "--backup-dir" || argv[2].trim() === "" || argv[2].startsWith("--")) {
    throw new StopError(USAGE);
  }
  if (argv[0] === "--dry-run") return { mode: "dry-run", backupDir: path.resolve(argv[2]) };
  if (argv[0] === "--write") return { mode: "write", backupDir: path.resolve(argv[2]) };
  throw new StopError(USAGE);
}

// Firestore and Storage together: with the emulators both must be set and
// the project must start with "demo-"; the id of a real project and the
// bucket name are not printed (R13.3).
function describeTarget(project: string): { line: string; emulator: boolean } {
  const firestore = process.env.FIRESTORE_EMULATOR_HOST;
  const storage = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  if (firestore || storage) {
    if (!firestore || !storage) {
      throw new StopError(
        "FIRESTORE_EMULATOR_HOST dan FIREBASE_STORAGE_EMULATOR_HOST harus terpasang bersama. Tidak ada yang diubah.",
      );
    }
    if (!project.startsWith("demo-")) {
      throw new StopError("Variabel emulator terpasang, tetapi GOOGLE_CLOUD_PROJECT tidak berawalan demo-. Tidak ada yang diubah.");
    }
    return { line: `Target: emulator Firestore ${firestore} dan Storage ${storage}, proyek ${project}.`, emulator: true };
  }
  return { line: "Target: proyek Google Cloud sungguhan (GOOGLE_CLOUD_PROJECT, STORAGE_BUCKET).", emulator: false };
}

// Read only (K27): the history collections, for the counts of related data.
async function readRelatedSources(): Promise<RelatedSources> {
  const db = getDb();
  const read = async (collection: FirebaseFirestore.CollectionReference) =>
    (await collection.get()).docs.map((doc) => doc.data());
  const [statusEvents, clickDays, visitDays, maintenanceLogs] = await Promise.all([
    read(db.collection(ROOM_STATUS_EVENTS_COLLECTION)),
    read(db.collection(WHATSAPP_CLICK_DAYS_COLLECTION)),
    read(db.collection(VISIT_DAYS_COLLECTION)),
    read(db.collection(MAINTENANCE_LOGS_COLLECTION)),
  ]);
  return { statusEvents, clickDays, visitDays, maintenanceLogs };
}

async function liveObjectsOf(codes: readonly string[]): Promise<Map<string, ListedObject[]>> {
  const result = new Map<string, ListedObject[]>();
  for (const code of codes) result.set(code, await listObjects(objectPrefix(code)));
  return result;
}

function toLive(objects: ReadonlyMap<string, readonly ListedObject[]>): Map<string, LiveObject[]> {
  return new Map([...objects].map(([code, list]) => [code, list.map(({ path: p, size, md5 }) => ({ path: p, size, md5 }))]));
}

function readManifest(backupDir: string): BackupManifest | null {
  const file = path.join(backupDir, BACKUP_MANIFEST_FILE);
  if (!existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as BackupManifest;
    return Array.isArray(parsed?.targets) ? parsed : null;
  } catch {
    return null;
  }
}

function backupReaders(backupDir: string) {
  const readFile = (name: string): BackupFileCheck => {
    const file = path.join(backupDir, ...name.split("/"));
    if (!existsSync(file) || !statSync(file).isFile()) return { exists: false, size: 0, md5: "" };
    const content = readFileSync(file);
    return { exists: true, size: content.length, md5: md5Base64(content) };
  };
  const readRoomJson = (code: string): RawRoom | null => {
    const file = path.join(backupDir, ...roomFileName(code).split("/"));
    if (!existsSync(file)) return null;
    try {
      return JSON.parse(readFileSync(file, "utf8")) as RawRoom;
    } catch {
      return null;
    }
  };
  return { readFile, readRoomJson };
}

function writeFileIn(backupDir: string, name: string, content: Buffer | string): void {
  const file = path.join(backupDir, ...name.split("/"));
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
}

// R13.7: the backup of every target, then read back and checked.
async function writeBackup(
  backupDir: string,
  targets: readonly RawRoom[],
  objects: ReadonlyMap<string, readonly ListedObject[]>,
): Promise<number> {
  if (existsSync(path.join(backupDir, BACKUP_MANIFEST_FILE))) {
    throw new StopError("Folder cadangan sudah berisi manifest.json. Pakai folder baru; cadangan lama tidak ditimpa.");
  }
  const manifest: BackupManifest = { createdAt: new Date().toISOString(), targets: [] };
  let count = 0;
  for (const room of targets) {
    writeFileIn(backupDir, roomFileName(room.code), `${JSON.stringify(room, null, 2)}\n`);
    const entries = [];
    for (const object of objects.get(room.code) ?? []) {
      const content = await downloadObject(object.path);
      const md5 = md5Base64(content);
      if (content.length !== object.size || (object.md5 !== null && object.md5 !== md5)) {
        throw new StopError(`${room.code}: unduhan ${object.path} tidak sama dengan Storage. Tidak ada yang dihapus.`);
      }
      writeFileIn(backupDir, photoFileName(room.code, object.path), content);
      entries.push({ path: object.path, size: content.length, md5 });
      count += 1;
    }
    manifest.targets.push({ code: room.code, objects: entries });
  }
  writeFileIn(backupDir, BACKUP_MANIFEST_FILE, `${JSON.stringify(manifest, null, 2)}\n`);
  return count;
}

async function deleteObjectsOf(code: string): Promise<number> {
  const objects = await listObjects(objectPrefix(code));
  for (const object of objects) await deleteObject(object.path);
  return objects.length;
}

async function main(argv: string[]): Promise<void> {
  const { mode, backupDir } = parseArgs(argv);
  const config = getConfig();
  const target = describeTarget(config.googleCloudProject);
  console.log(target.line);
  if (!target.emulator) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const rooms: RawRoom[] = await listRoomDocumentsForBackup();
  const plan = planCleanup(rooms);
  console.log(`Kamar dibaca: ${rooms.length}. Kamar publik: ${plan.publicCodes.length}. Sasaran: ${plan.targets.length}.`);
  if (plan.refusals.length > 0) throw new StopError(plan.refusals.map(refusalText).join(" "));

  const codes = plan.targets.map((room) => room.code);
  const objects = await liveObjectsOf(codes);
  const related = await readRelatedSources();
  for (const room of plan.targets) {
    console.log(targetLine(room, objects.get(room.code)?.length ?? 0, relatedCounts(room.code, related)));
  }
  const { readFile, readRoomJson } = backupReaders(backupDir);

  if (mode === "dry-run") {
    const copied = await writeBackup(backupDir, plan.targets, objects);
    const problems = checkBackup(readManifest(backupDir), plan.targets, toLive(objects), readFile, readRoomJson);
    if (problems.length > 0) throw new StopError(`Cadangan tidak cocok: ${problems.join(" ")}`);
    console.log(`BACKUP_OK sasaran=${plan.targets.length} objek=${copied}`);
    console.log(`Dry-run: ${plan.targets.length} kamar akan dihapus beserta ${copied} objek foto. Tidak ada yang dihapus.`);
    return;
  }

  const manifest = readManifest(backupDir);
  if (plan.targets.length > 0) {
    const problems = checkBackup(manifest, plan.targets, toLive(objects), readFile, readRoomJson);
    if (problems.length > 0) throw new StopError(`Ditolak, cadangan tidak cocok: ${problems.join(" ")} Tidak ada yang dihapus.`);
  }

  let deleted = 0;
  let missing = 0;
  let refused = 0;
  let objectsDeleted = 0;
  for (const room of plan.targets) {
    const result = await deleteNonCatalogRoom(room.code);
    if (result === "refused-public") {
      refused += 1;
      console.error(`${room.code}: ditolak, kamar ini sekarang publik. Dokumen dan fotonya tidak disentuh.`);
      continue;
    }
    if (result === "deleted") deleted += 1;
    else missing += 1;
    const removed = await deleteObjectsOf(room.code);
    objectsDeleted += removed;
    console.log(`${room.code}: dokumen ${result === "deleted" ? "dihapus" : "sudah tidak ada"}, objek foto dihapus ${removed}.`);
  }
  for (const code of leftoverCodes(manifest, rooms)) {
    const removed = await deleteObjectsOf(code);
    if (removed > 0) console.log(`${code}: sisa objek foto dihapus ${removed}.`);
    objectsDeleted += removed;
  }

  const after = await listRoomDocumentsForBackup();
  console.log(
    `Selesai. Dihapus: ${deleted}. Sudah tidak ada: ${missing}. Ditolak (publik): ${refused}. Objek foto dihapus: ${objectsDeleted}. Kamar tersisa: ${after.length}.`,
  );
  const problem = remainingProblem(after);
  if (problem) throw new StopError(problem);
}

main(process.argv.slice(2)).then(
  () => process.exit(0),
  (error: unknown) => {
    if (error instanceof StopError || error instanceof ConfigError || error instanceof AppError) {
      console.error(error.message);
    } else {
      console.error(`Skrip berhenti karena kesalahan tak terduga (${error instanceof Error ? error.name : typeof error}).`);
    }
    process.exit(1);
  },
);
