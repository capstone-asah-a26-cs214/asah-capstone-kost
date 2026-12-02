// One-time additive Admin SDK seed script for Kost Umik Susi interview data
// (spec kost-faq R5, keputusan pemilik repo 2 Desember 2026).
//
//   npm run seed-interview -- <path-to-seed.json> [--dry-run]
//
// Strictly additive and idempotent:
// - Creates FAQ entries in `faqEntries` only if (topic, normalizedQuestion) does not exist.
// - Fills empty fields in `siteSettings/kostProfile` (additive per-key for sharedFacilities).
// - Fills roomLengthM / roomWidthM on non-simulated back-house rooms whose dimensions are empty.
// - Never overwrites existing values, never deletes documents, never changes prices or statuses.

import { readFileSync } from "node:fs";
import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { createFaqEntryFromSeed, listAdminFaqEntries } from "@/lib/server/faq";
import { getKostProfile, saveKostProfile } from "@/lib/server/kost-profile";
import { listAdminRooms, updateRoom } from "@/lib/server/rooms";
import {
  executeInterviewSeed,
  formatInterviewSeedReport,
  planInterviewSeed,
  seedInterviewFileSchema,
} from "./interview-seed";
import { keyFileRefusal } from "./key-file-guard";

class StopError extends Error {}

function describeTarget(project: string): { line: string; emulator: boolean } {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (host) {
    if (!project.startsWith("demo-")) {
      throw new StopError(
        `FIRESTORE_EMULATOR_HOST terpasang, tetapi GOOGLE_CLOUD_PROJECT (${project}) tidak berawalan demo-. ` +
          "Tidak ada yang ditulis.",
      );
    }
    return { line: `Target: emulator Firestore ${host}, proyek ${project}.`, emulator: true };
  }
  return { line: `Target: proyek Google Cloud sungguhan (${project}).`, emulator: false };
}

function parseArgs(argv: readonly string[]): { filePath: string; dryRun: boolean } {
  let dryRun = false;
  const positional: string[] = [];

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("-")) {
      throw new StopError(`Opsi tidak dikenal: ${arg}. Gunakan: npm run seed-interview -- <path-json> [--dry-run]`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length !== 1) {
    throw new StopError("Wajib menyertakan tepat satu path berkas JSON. Contoh: npm run seed-interview -- <path-json> [--dry-run]");
  }

  return { filePath: positional[0], dryRun };
}

async function main(argv: string[]): Promise<void> {
  const { filePath, dryRun } = parseArgs(argv);

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    throw new StopError("Berkas JSON tidak dapat dibaca atau bukan JSON yang sah. Tidak ada yang ditulis.");
  }

  const parsedSeed = seedInterviewFileSchema.safeParse(rawJson);
  if (!parsedSeed.success) {
    const firstIssue = parsedSeed.error.issues[0];
    throw new StopError(
      `Isi berkas JSON tidak valid (${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message ?? "periksa skema"}).`,
    );
  }

  const config = getConfig();
  const target = describeTarget(config.googleCloudProject);
  console.log(target.line);

  if (!target.emulator) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const [faqEntries, kostProfile, rooms] = await Promise.all([
    listAdminFaqEntries(),
    getKostProfile(),
    listAdminRooms(),
  ]);

  const plan = planInterviewSeed(parsedSeed.data, { faqEntries, kostProfile, rooms });
  console.log(formatInterviewSeedReport(plan, { dryRun }));

  if (dryRun) {
    console.log("\nDry-run selesai. Tidak ada data yang ditulis.");
    return;
  }

  const summary = await executeInterviewSeed(plan, {
    createFaq: (entry) => createFaqEntryFromSeed(entry),
    saveProfile: (profile) => saveKostProfile(profile),
    updateRoomDimensions: (code, patch) => updateRoom(code, patch),
  });

  console.log(
    `\nSelesai menulis: FAQ dibuat=${summary.faqCreated} (verified=${summary.faqCreatedVerified}, draft=${summary.faqCreatedDraft}), ` +
      `profil kost diperbarui=${summary.profileUpdated ? "ya" : "tidak"}, ` +
      `kamar diisi ukurannya=${summary.roomsUpdated.length} (${summary.roomsUpdated.join(", ") || "-"}).`,
  );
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
