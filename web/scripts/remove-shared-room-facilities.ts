// Removes the room facility entries "Parkir" and "Parki" from the rooms in
// Firestore, once (owner decision, 4 December 2026; chatbot-conversation
// design 12.7). Parking is a shared facility of the kost profile, not a
// facility of each room.
//
//   npm run remove-shared-room-facilities -- --dry-run
//   npm run remove-shared-room-facilities -- --write
//
// Exactly one of the two flags is required. --dry-run reads the rooms and
// prints, per room, the code and the entries that would be removed, and
// writes nothing. --write does the same, then writes room by room in a
// transaction that reads the room again and plans again, so a room the
// manager changed in between is written from its current state. Only the
// field otherFacilities is written: not updatedAt, the status, the price, or
// any other field (owner decision). Running it again changes nothing, since
// the entries are gone. The script asks nothing on the terminal.
//
// Run by node with tsx and --conditions=react-server, like the other admin
// scripts. Configuration comes from the environment, as for the web service;
// npm also loads web/.env.local when it exists. Against a real project it
// uses the Google credentials of whoever runs it and stops while
// GOOGLE_APPLICATION_CREDENTIALS is set, so no key file is used
// (project-foundation 10.12). The project id is not printed.

import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { listRoomFacilityRecords, rewriteRoomOtherFacilities } from "@/lib/server/rooms";
import { keyFileRefusal } from "./key-file-guard";
import { type CleanupPlan, planSharedFacilityCleanup } from "./shared-room-facility-cleanup";

const USAGE = "Pakai tepat satu dari --dry-run atau --write. Tidak ada yang diubah.";

class StopError extends Error {}

type Mode = "dry-run" | "write";

function parseMode(argv: string[]): Mode {
  if (argv.length !== 1) throw new StopError(USAGE);
  if (argv[0] === "--dry-run") return "dry-run";
  if (argv[0] === "--write") return "write";
  throw new StopError(USAGE);
}

// Firestore only. With the Firestore emulator the project must start with
// "demo-"; the id of a real project is not printed.
function describeTarget(project: string): { line: string; emulator: boolean } {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (host) {
    if (!project.startsWith("demo-")) {
      throw new StopError(
        "FIRESTORE_EMULATOR_HOST terpasang, tetapi GOOGLE_CLOUD_PROJECT tidak berawalan demo-. Tidak ada yang diubah.",
      );
    }
    return { line: `Target: emulator Firestore ${host}, proyek ${project}.`, emulator: true };
  }
  return { line: "Target: proyek Google Cloud sungguhan (GOOGLE_CLOUD_PROJECT).", emulator: false };
}

function listText(items: readonly string[]): string {
  return items.map((item) => `"${item}"`).join(", ");
}

function planLine(plan: CleanupPlan): string | null {
  switch (plan.action) {
    case "skip":
      return null;
    case "conflict":
      return `${plan.code}: dilewati, ${plan.reason}`;
    case "update":
      return `${plan.code}: hapus ${listText(plan.removed)}.`;
  }
}

// Ordered by code by the repository.
async function readPlans(): Promise<CleanupPlan[]> {
  const records = await listRoomFacilityRecords();
  return records.map((record) => planSharedFacilityCleanup({ code: record.code, otherFacilities: record.otherFacilities }));
}

// One room: read again, plan again, and write otherFacilities only.
function writeRoom(code: string): Promise<boolean> {
  return rewriteRoomOtherFacilities(code, (stored) => {
    const plan = planSharedFacilityCleanup({ code, otherFacilities: stored });
    return plan.action === "update" ? plan.otherFacilities : null;
  });
}

async function main(argv: string[]): Promise<void> {
  const mode = parseMode(argv);
  const config = getConfig();
  const target = describeTarget(config.googleCloudProject);
  console.log(target.line);
  // project-foundation 10.12: checked before Firestore is read; the value of
  // the variable is never printed.
  if (!target.emulator) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const plans = await readPlans();
  for (const plan of plans) {
    const line = planLine(plan);
    if (line) console.log(line);
  }
  const updates = plans.filter((plan) => plan.action === "update");
  const conflicts = plans.filter((plan) => plan.action === "conflict").length;
  const skipped = plans.length - updates.length - conflicts;
  if (updates.length === 0) {
    console.log(`Tidak ada kamar yang perlu diubah. Kamar dibaca: ${plans.length}. Konflik: ${conflicts}.`);
    return;
  }
  if (mode === "dry-run") {
    console.log(
      `Dry-run: ${updates.length} kamar akan diubah, ${skipped} tanpa entri itu, ${conflicts} konflik. Tidak ada yang ditulis.`,
    );
    return;
  }

  let changed = 0;
  let failed = 0;
  for (const plan of updates) {
    try {
      if (await writeRoom(plan.code)) changed += 1;
    } catch (error) {
      failed += 1;
      // Only the kind of error: its details may repeat the room's texts.
      console.error(`${plan.code}: gagal (${error instanceof Error ? error.name : "kesalahan tak terduga"}).`);
    }
  }
  console.log(`Selesai. Diubah: ${changed}. Tanpa entri itu: ${skipped}. Konflik: ${conflicts}. Gagal: ${failed}.`);
  if (failed > 0) {
    throw new StopError("Sebagian kamar gagal diubah. Jalankan skrip lagi; kamar yang sudah diubah tidak berubah lagi.");
  }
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
