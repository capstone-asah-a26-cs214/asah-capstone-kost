// Prints how many rooms the dashboard card "Data kamar yang perlu
// dilengkapi" lists, and why (spec catalog-reach task 14, R1.7, [turunan]
// CR14). Read only: it reads the rooms once through listAdminRooms(), the
// same read as the dashboard, and writes nothing.
//
//   npm run report-room-completeness
//
// Output: counts, room codes, and reason keys (no_photo, no_size,
// no_facilities, stale), plus the codes of occupied rooms whose available
// date has passed. No other field of a room, and no configuration value, is
// printed.
//
// Configuration comes from the environment, as for the web service and the
// other admin scripts. Against a real project it uses the Google credentials
// of whoever runs it, and stops while GOOGLE_APPLICATION_CREDENTIALS is set,
// so no key file is used (project-foundation 10.12). With
// FIRESTORE_EMULATOR_HOST the project must start with "demo-".

import { getConfig } from "@/lib/server/config";
import { wibDate } from "@/lib/server/day";
import { listAdminRooms } from "@/lib/server/rooms";
import { keyFileRefusal } from "./key-file-guard";
import { completenessReportLines } from "./room-completeness-report";

// A refusal of this script, printed as it is. Any other error is printed by
// its name only, so no project path, value, or document reaches the output.
class StopError extends Error {}

async function main(): Promise<void> {
  const refusal = keyFileRefusal(process.env);
  if (refusal) throw new StopError(refusal);
  const project = getConfig().googleCloudProject;
  if (process.env.FIRESTORE_EMULATOR_HOST && !project.startsWith("demo-")) {
    throw new StopError("FIRESTORE_EMULATOR_HOST terpasang, tetapi proyeknya tidak berawalan demo-. Tidak ada yang dibaca.");
  }
  const rooms = await listAdminRooms();
  const now = new Date();
  for (const line of completenessReportLines(rooms, now, wibDate(now))) console.log(line);
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    if (error instanceof StopError) console.error(error.message);
    else console.error(`Laporan gagal dibaca (${error instanceof Error ? error.name : "galat tidak dikenal"}).`);
    process.exit(1);
  },
);
