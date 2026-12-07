// Writes the read-only snapshot of spec room-data-analysis Revisi 2
// (Requirement 7, RA13): the public rooms that are not simulated, the shared
// facilities and the electricity status of the kost profile, and how many days
// of indicator data exist. Read only: it reads Firestore through the same
// repository functions the app uses and calls no write function.
//
//   npm run export-rooms-snapshot -- [--out-dir <folder>]
//
// The default folder is ../data/clean (from web/). Three files are written,
// named with today's WIB date, only after every read has succeeded. Output:
// the number of rows per file. No field of a room and no configuration value
// is printed.
//
// Against a real project it uses the Google credentials of whoever runs it,
// and stops while GOOGLE_APPLICATION_CREDENTIALS is set, so no key file is
// used (project-foundation 10.12). With FIRESTORE_EMULATOR_HOST the project
// must start with "demo-".

import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getConfig } from "@/lib/server/config";
import { wibDate } from "@/lib/server/day";
import { listChatEventsWindow } from "@/lib/server/chat-events";
import { getKostProfile } from "@/lib/server/kost-profile";
import { listRoomStatusEvents } from "@/lib/server/room-status-events";
import { listAdminRooms } from "@/lib/server/rooms";
import { listAllVisitDays } from "@/lib/server/visits";
import { listAllWhatsappClickDays } from "@/lib/server/whatsapp-clicks";
import { keyFileRefusal } from "./key-file-guard";
import {
  INDICATOR_COVERAGE_HEADER,
  PROFILE_SNAPSHOT_HEADER,
  ROOM_SNAPSHOT_HEADER,
  indicatorCoverageRows,
  profileSnapshotRows,
  snapshotFileNames,
  snapshotRoomRows,
  toCsv,
} from "./rooms-snapshot";

// A refusal of this script, printed as it is. Any other error is printed by
// its name only, so no project path, value, or document reaches the output.
class StopError extends Error {}

function outDirFrom(argv: readonly string[]): string {
  const index = argv.indexOf("--out-dir");
  if (index === -1) return path.resolve(process.cwd(), "..", "data", "clean");
  const value = argv[index + 1];
  if (!value) throw new StopError("--out-dir butuh nama folder. Tidak ada yang ditulis.");
  return path.resolve(process.cwd(), value);
}

async function main(): Promise<void> {
  const refusal = keyFileRefusal(process.env);
  if (refusal) throw new StopError(refusal);
  const project = getConfig().googleCloudProject;
  if (process.env.FIRESTORE_EMULATOR_HOST && !project.startsWith("demo-")) {
    throw new StopError("FIRESTORE_EMULATOR_HOST terpasang, tetapi proyeknya tidak berawalan demo-. Tidak ada yang dibaca.");
  }
  const outDir = outDirFrom(process.argv.slice(2));
  const now = new Date();

  const rooms = await listAdminRooms();
  const profile = await getKostProfile();
  const visitDays = await listAllVisitDays();
  const clickDays = await listAllWhatsappClickDays();
  const chat = await listChatEventsWindow(now);
  const statusEvents = await listRoomStatusEvents();

  const roomRows = snapshotRoomRows(rooms);
  if (roomRows.length === 0) throw new StopError("Tidak ada kamar publik non-simulasi. Tidak ada yang ditulis.");
  const profileRows = profileSnapshotRows(profile);
  const indicatorRows = indicatorCoverageRows(visitDays, clickDays, chat.records, statusEvents);

  const names = snapshotFileNames(wibDate(now));
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, names.rooms), toCsv(ROOM_SNAPSHOT_HEADER, roomRows), "utf8");
  writeFileSync(path.join(outDir, names.profile), toCsv(PROFILE_SNAPSHOT_HEADER, profileRows), "utf8");
  writeFileSync(path.join(outDir, names.indicators), toCsv(INDICATOR_COVERAGE_HEADER, indicatorRows), "utf8");

  console.log(`rooms_read=${rooms.length}`);
  console.log(`${names.rooms} rows=${roomRows.length}`);
  console.log(`${names.profile} rows=${profileRows.length}`);
  console.log(`${names.indicators} rows=${indicatorRows.length}`);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    if (error instanceof StopError) console.error(error.message);
    else console.error(`Potret gagal dibaca (${error instanceof Error ? error.name : "galat tidak dikenal"}).`);
    process.exit(1);
  },
);
