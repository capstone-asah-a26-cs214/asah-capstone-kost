// Prints the latest chatbot records for a live check after a deploy (spec
// owner-insights task 13). Read only: it reads the newest documents of
// chatAnswers and chatEvents and writes nothing.
//
//   npm run inspect-chat-log            (2 newest of each)
//   npm run inspect-chat-log -- 5       (5 newest of each, at most 10)
//
// Output per chatAnswers document: createdAt, replyType, answerPath,
// sourceIds, and the masked answer text. Per chatEvents document: day,
// replyType, answerPath, partial, and nearestTopic. chatEvents never holds
// text; chatAnswers never holds the visitor's question. No configuration
// value is printed.
//
// Configuration comes from the environment, as for the web service and the
// other admin scripts. Against a real project it uses the Google credentials
// of whoever runs it, and stops while GOOGLE_APPLICATION_CREDENTIALS is set,
// so no key file is used (project-foundation 10.12). With
// FIRESTORE_EMULATOR_HOST the project must start with "demo-".

import { CHAT_ANSWERS_COLLECTION } from "@/lib/server/chat-answers";
import { CHAT_EVENTS_COLLECTION } from "@/lib/server/chat-events";
import { getConfig } from "@/lib/server/config";
import { getDb, Timestamp } from "@/lib/server/firebase";
import { keyFileRefusal } from "./key-file-guard";

const DEFAULT_COUNT = 2;
const MAX_COUNT = 10;

class StopError extends Error {}

function countFrom(argument: string | undefined): number {
  if (argument === undefined) return DEFAULT_COUNT;
  const count = Number(argument);
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
    throw new StopError(`Jumlah harus bilangan bulat 1 sampai ${MAX_COUNT}.`);
  }
  return count;
}

function iso(value: unknown): string {
  return value instanceof Timestamp ? value.toDate().toISOString() : "-";
}

async function main(): Promise<void> {
  const refusal = keyFileRefusal(process.env);
  if (refusal) throw new StopError(refusal);
  const project = getConfig().googleCloudProject;
  if (process.env.FIRESTORE_EMULATOR_HOST && !project.startsWith("demo-")) {
    throw new StopError("FIRESTORE_EMULATOR_HOST terpasang, tetapi proyeknya tidak berawalan demo-. Tidak ada yang dibaca.");
  }
  const count = countFrom(process.argv[2]);
  const db = getDb();

  const answers = await db.collection(CHAT_ANSWERS_COLLECTION).orderBy("createdAt", "desc").limit(count).get();
  console.log(`chatAnswers newest=${answers.size}`);
  for (const doc of answers.docs) {
    const data = doc.data();
    console.log(
      `- createdAt=${iso(data.createdAt)} expiresAt=${iso(data.expiresAt)} replyType=${String(data.replyType)} answerPath=${String(data.answerPath)} sourceIds=${JSON.stringify(data.sourceIds ?? [])}`,
    );
    console.log(`  text=${JSON.stringify(typeof data.text === "string" ? data.text : null)}`);
  }

  const events = await db.collection(CHAT_EVENTS_COLLECTION).orderBy("createdAt", "desc").limit(count).get();
  console.log(`chatEvents newest=${events.size}`);
  for (const doc of events.docs) {
    const data = doc.data();
    console.log(
      `- createdAt=${iso(data.createdAt)} day=${String(data.day)} replyType=${String(data.replyType)} answerPath=${String(data.answerPath)} partial=${String(data.partial)} nearestTopic=${String(data.nearestTopic ?? null)} keys=${Object.keys(data).sort().join(",")}`,
    );
  }
}

main().then(
  () => process.exit(0),
  (error: unknown) => {
    if (error instanceof StopError) console.error(error.message);
    else console.error(`Catatan chatbot gagal dibaca (${error instanceof Error ? error.name : "galat tidak dikenal"}).`);
    process.exit(1);
  },
);
