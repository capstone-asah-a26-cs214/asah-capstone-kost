// Moves the facilities of existing rooms to the standard keys and the list
// of other facilities (room-management R11.6, design "Rencana migrasi", K10,
// K11, K12).
//
//   npm run migrate-facilities
//
// The script takes no arguments. It shows where it will write and the plan
// for every room (code, new keys, new other facilities, and nothing else),
// then waits for "ya" before it writes. Rooms already in the new shape are
// skipped, so it is safe to run again. A room that wrote "AC" as a facility
// but is stored without AC is skipped as a conflict for the manager to
// check; hasAc is never changed. Every write goes through updateRoom, which
// checks the whole room in a transaction; only facilities, otherFacilities,
// and updatedAt change.
//
// Run by node with tsx and --conditions=react-server, like the other admin
// scripts. Configuration comes from the environment, as for the web
// service; npm also loads web/.env.local when it exists, and a variable
// already set in the terminal wins over the file ([turunan] T67). Against a
// real project it uses the Google credentials of whoever runs it, and stops
// while GOOGLE_APPLICATION_CREDENTIALS is set, so no key file is used
// (project-foundation 10.12). Running it against the real project is a step
// of spec gcp-deployment, with the owner's approval (R11.7); this spec only
// runs it against the emulator.

import { createInterface } from "node:readline";
import { facilityLabel } from "@/lib/schemas/facilities";
import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { listRoomFacilityRecords, updateRoom } from "@/lib/server/rooms";
import { type FacilityPlan, planFacilityMigration } from "./facility-migration";
import { keyFileRefusal } from "./key-file-guard";

const CONFIRM_WORD = "ya";

class StopError extends Error {}

// Firestore only: the script touches no photo. With the Firestore emulator
// the project must start with "demo-".
function describeTarget(project: string): { line: string; emulator: boolean } {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (host) {
    if (!project.startsWith("demo-")) {
      throw new StopError(
        `FIRESTORE_EMULATOR_HOST terpasang, tetapi GOOGLE_CLOUD_PROJECT (${project}) tidak berawalan demo-. ` +
          "Tidak ada yang ditulis.",
      );
    }
    return { line: `Menulis ke emulator Firestore ${host}, proyek ${project}.`, emulator: true };
  }
  return { line: `Menulis ke proyek Google Cloud sungguhan: ${project}.`, emulator: false };
}

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const readline = createInterface({ input: process.stdin, output: process.stdout });
    let answered = false;
    readline.question(question, (answer) => {
      answered = true;
      readline.close();
      resolve(answer);
    });
    readline.on("close", () => {
      if (!answered) resolve("");
    });
  });
}

function listText(items: readonly string[]): string {
  return items.length > 0 ? items.map((item) => `"${item}"`).join(", ") : "(kosong)";
}

function planLine(plan: FacilityPlan): string {
  switch (plan.action) {
    case "skip":
      return `${plan.code}: sudah berbentuk baru, dilewati.`;
    case "conflict":
      return `${plan.code}: dilewati, ${plan.reason}`;
    case "update":
      return (
        `${plan.code}: fasilitas baku ${listText(plan.facilities.map(facilityLabel))}; ` +
        `fasilitas lainnya ${listText(plan.otherFacilities)}.`
      );
  }
}

async function main(argv: string[]): Promise<void> {
  if (argv.length > 0) {
    throw new StopError("Skrip ini tidak menerima argumen. Tidak ada yang ditulis.");
  }
  const config = getConfig();
  const target = describeTarget(config.googleCloudProject);
  console.log(target.line);
  // project-foundation 10.12: checked before Firestore is read; the value of
  // the variable is never printed.
  if (!target.emulator) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const plans = (await listRoomFacilityRecords()).map(planFacilityMigration);
  for (const plan of plans) console.log(planLine(plan));
  const updates = plans.filter((plan) => plan.action === "update");
  const skipped = plans.filter((plan) => plan.action === "skip").length;
  const conflicts = plans.filter((plan) => plan.action === "conflict").length;
  if (updates.length === 0) {
    console.log(`Tidak ada kamar yang perlu diubah. Dilewati: ${skipped}. Konflik: ${conflicts}.`);
    return;
  }

  const answer = await ask(
    `${updates.length} kamar akan diubah. Ketik "${CONFIRM_WORD}" untuk menulis, atau apa saja untuk batal: `,
  );
  if (answer.trim().toLowerCase() !== CONFIRM_WORD) {
    throw new StopError("Dibatalkan. Tidak ada yang ditulis.");
  }

  let changed = 0;
  let failed = 0;
  for (const plan of updates) {
    try {
      await updateRoom(plan.code, { facilities: plan.facilities, otherFacilities: plan.otherFacilities });
      changed += 1;
    } catch (error) {
      failed += 1;
      // Only the code of the error: its details may repeat the room's texts.
      console.error(`${plan.code}: gagal (${error instanceof AppError ? error.code : "kesalahan tak terduga"}).`);
    }
  }
  console.log(`Selesai. Diubah: ${changed}. Dilewati: ${skipped}. Konflik: ${conflicts}. Gagal: ${failed}.`);
  if (failed > 0) {
    throw new StopError("Sebagian kamar gagal diubah. Jalankan skrip lagi; kamar yang sudah diubah akan dilewati.");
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
