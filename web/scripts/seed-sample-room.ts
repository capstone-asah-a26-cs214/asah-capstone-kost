// Writes the simulated sample room of data/simulated/sample-room.json, with
// one photo, for the real-world link preview test (task 21, requirement 22.9).
//
//   npm run seed-sample-room -- --photo <path to a JPEG, PNG, or WebP>
//
// Run by node with tsx and --conditions=react-server, so the server-only
// modules under lib/server can be used (design.md, "Skrip akun pengelola").
// The room is written through the repository, the photo is processed by the
// photos module (orientation fixed, EXIF and GPS location removed; the
// original file is never uploaded) and stored through the storage adaptor.
//
// Configuration comes from the environment, as for the web service:
// GOOGLE_CLOUD_PROJECT, STORAGE_BUCKET, and the other required variables.
// npm also loads web/.env.local when it exists, and a variable already set
// in the terminal wins over the file ([turunan] T67). The script shows where it will write and waits for "ya" before writing.

import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { roomCreateSchema } from "@/lib/schemas/room";
import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { newPhotoId, PHOTO_FILES, photoObjectPath, type PhotoFileName } from "@/lib/server/photo-files";
import { processPhoto } from "@/lib/server/photos";
import { addRoomPhoto, createRoom, updateRoom } from "@/lib/server/rooms";
import { saveObject } from "@/lib/server/storage";
import { keyFileRefusal } from "./key-file-guard";

const SAMPLE_ROOM_FILE = path.resolve(__dirname, "..", "..", "data", "simulated", "sample-room.json");
const CONFIRM_WORD = "ya";

class StopError extends Error {}

function photoArgument(argv: string[]): string {
  const index = argv.indexOf("--photo");
  const value = index >= 0 ? argv[index + 1] : undefined;
  if (!value || value.startsWith("--")) {
    throw new StopError(
      "Path foto belum diberikan. Jalankan: npm run seed-sample-room -- --photo <path foto>",
    );
  }
  return value;
}

type SampleFile = { label: string; room: Record<string, unknown>; photo: { altText: string | null } };

function readSampleFile(): SampleFile {
  const sample = JSON.parse(readFileSync(SAMPLE_ROOM_FILE, "utf8")) as SampleFile;
  if (!sample.label?.startsWith("DATA SIMULASI")) {
    throw new StopError(`${SAMPLE_ROOM_FILE} tidak berlabel DATA SIMULASI. Skrip berhenti.`);
  }
  const room = sample.room;
  if (room.dataSource !== "simulated" || room.statusSource !== "simulated") {
    throw new StopError("Kamar contoh harus bersumber simulated untuk data dan status. Skrip berhenti.");
  }
  return sample;
}

// [turunan] Either all of Firestore and Storage go to the emulators, with a
// "demo-" project, or none of them does.
function describeTarget(project: string, bucket: string): { line: string; emulator: boolean } {
  const firestore = process.env.FIRESTORE_EMULATOR_HOST;
  const storage = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  if (firestore || storage) {
    if (!firestore || !storage) {
      throw new StopError(
        "Hanya sebagian variabel emulator terpasang. Pasang FIRESTORE_EMULATOR_HOST dan " +
          "FIREBASE_STORAGE_EMULATOR_HOST bersama, atau kosongkan keduanya.",
      );
    }
    if (!project.startsWith("demo-")) {
      throw new StopError(
        `Variabel emulator terpasang, tetapi GOOGLE_CLOUD_PROJECT (${project}) tidak berawalan demo-.`,
      );
    }
    return {
      line: `Menulis ke emulator: Firestore ${firestore}, Storage ${storage}, proyek ${project}, bucket ${bucket}.`,
      emulator: true,
    };
  }
  return { line: `Menulis ke proyek Google Cloud sungguhan: ${project}, bucket ${bucket}.`, emulator: false };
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

async function main(argv: string[]): Promise<void> {
  const photoPath = photoArgument(argv);
  const sample = readSampleFile();
  const config = getConfig();
  // The target is known before the photo is processed. 10.12: no key file
  // for a real project; the value of the variable is never printed.
  const target = describeTarget(config.googleCloudProject, config.storageBucket);
  if (!target.emulator) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const checked = roomCreateSchema.safeParse({ ...sample.room, requestId: randomUUID() });
  if (!checked.success) {
    throw new StopError(`Isi ${SAMPLE_ROOM_FILE} tidak sah: ${checked.error.message}`);
  }
  const room = checked.data;

  // Checked and processed before anything is written; nothing is stored when
  // the photo is rejected.
  const photo = await processPhoto(readFileSync(photoPath));

  console.log(sample.label);
  console.log(target.line);
  console.log(
    `Kamar ${room.code}: ${room.roomType}, harga ${room.monthlyPrice} per bulan, sumber data dan status: simulated.`,
  );
  console.log(`Foto: ${path.basename(photoPath)} diolah menjadi tiga turunan tanpa EXIF; berkas asli tidak diunggah.`);
  const answer = await ask(`Ketik "${CONFIRM_WORD}" untuk menulis, atau apa saja untuk batal: `);
  if (answer.trim().toLowerCase() !== CONFIRM_WORD) {
    throw new StopError("Dibatalkan. Tidak ada yang ditulis.");
  }

  try {
    await createRoom(checked.data);
  } catch (error) {
    if (error instanceof AppError && error.code === "DUPLICATE_ROOM_CODE") {
      throw new StopError(`Kamar ${room.code} sudah ada. Skrip tidak menimpa kamar yang ada.`);
    }
    throw error;
  }
  console.log(`Kamar ${room.code} dibuat sebagai draf.`);

  try {
    const photoId = newPhotoId();
    for (const [file, contentType] of Object.entries(PHOTO_FILES) as Array<[PhotoFileName, string]>) {
      await saveObject(photoObjectPath(room.code, photoId, file), photo.files[file], contentType);
    }
    await addRoomPhoto(room.code, {
      id: photoId,
      altText: sample.photo.altText,
      width: photo.width,
      height: photo.height,
    });
    await updateRoom(room.code, { verificationStatus: "verified" });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new StopError(
      `Gagal setelah kamar ${room.code} dibuat sebagai draf: ${reason} Kamar draf tidak tampil di katalog; ` +
        "laporkan ke pemilik repo sebelum menjalankan skrip lagi.",
    );
  }
  console.log(`Selesai. Kamar ${room.code} terverifikasi dengan satu foto: /kamar/${room.code}`);
}

main(process.argv.slice(2)).then(
  () => process.exit(0),
  (error: unknown) => {
    if (error instanceof StopError || error instanceof ConfigError || error instanceof AppError) {
      console.error(error.message);
    } else {
      console.error(error);
    }
    process.exit(1);
  },
);
