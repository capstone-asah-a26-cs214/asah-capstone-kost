// Creates the manager account, or finds it, and gives it the admin claim
// (requirement 10, design "Skrip akun pengelola", task 33).
//
//   npm run create-admin
//
// The script takes no arguments. It shows where it will write, asks for the
// email, then waits for "ya" before it calls Firebase Authentication. A new
// account gets no password: Firebase sends the set-password email to the
// address, and the manager sets the password from there (owner, 20 November
// 2026). The script never prints a password, token, code, link, email, or
// uid, and writes nothing to a file.
//
// Run by node with tsx and --conditions=react-server, so the server-only
// modules under lib/server can be used. Configuration comes from the
// environment, as for the web service; npm also loads web/.env.local when it
// exists, and a variable already set in the terminal wins over the file
// ([turunan] T67). Against a real project it uses the Google credentials of
// whoever runs it, and stops while GOOGLE_APPLICATION_CREDENTIALS is set, so no
// key file is used (10.12). Running it against the real project
// waits for the owner's approval in spec gcp-deployment (10.9).

import { createInterface } from "node:readline";
import type { UserRecord } from "firebase-admin/auth";
import { z } from "zod";
import { AUTH_TIMEOUT_MS, authCall } from "@/lib/server/auth-call";
import { effectiveTimeoutMs } from "@/lib/server/deadline";
import { ConfigError, getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { getAdminAuth } from "@/lib/server/firebase";
import { keyFileRefusal } from "./key-file-guard";

const CONFIRM_WORD = "ya";

class StopError extends Error {}

// [turunan] 10.7: the Authentication emulator only with a "demo-" project.
function describeTarget(project: string): { line: string; emulatorHost: string | null } {
  const host = process.env.FIREBASE_AUTH_EMULATOR_HOST || null;
  if (host) {
    if (!project.startsWith("demo-")) {
      throw new StopError(
        `FIREBASE_AUTH_EMULATOR_HOST terpasang, tetapi GOOGLE_CLOUD_PROJECT (${project}) tidak berawalan demo-. ` +
          "Tidak ada yang diubah.",
      );
    }
    return { line: `Menulis ke emulator Authentication ${host}, proyek ${project}.`, emulatorHost: host };
  }
  return { line: `Menulis ke proyek Firebase sungguhan: ${project}.`, emulatorHost: null };
}

// One reader for every question: two readline interfaces on the same stdin
// would take each other's lines when the answers are piped in.
function lineReader() {
  const readline = createInterface({ input: process.stdin, terminal: false });
  const lines: string[] = [];
  const waiting: Array<(line: string | null) => void> = [];
  let closed = false;
  readline.on("line", (line) => {
    const next = waiting.shift();
    if (next) next(line);
    else lines.push(line);
  });
  readline.on("close", () => {
    closed = true;
    while (waiting.length > 0) waiting.shift()?.(null);
  });
  return {
    ask(prompt: string): Promise<string | null> {
      process.stdout.write(prompt);
      if (lines.length > 0) return Promise.resolve(lines.shift() ?? null);
      if (closed) return Promise.resolve(null);
      return new Promise((resolve) => waiting.push(resolve));
    },
    close: () => readline.close(),
  };
}

// [turunan] Spaces are removed and the address is lower-cased before it is
// checked and looked up.
const emailSchema = z.email();

function hasPassword(user: UserRecord): boolean {
  return user.providerData.some((provider) => provider.providerId === "password");
}

async function findUser(email: string): Promise<UserRecord | null> {
  try {
    return await authCall(() => getAdminAuth().getUserByEmail(email));
  } catch (error) {
    if ((error as { code?: unknown }).code === "auth/user-not-found") return null;
    throw error;
  }
}

// [turunan] T31: Identity Toolkit sends the set-password email; the link
// stays in the email. The emulator keeps the code instead of sending it.
async function sendSetPasswordEmail(email: string, apiKey: string, emulatorHost: string | null): Promise<void> {
  const base = emulatorHost
    ? `http://${emulatorHost}/identitytoolkit.googleapis.com`
    : "https://identitytoolkit.googleapis.com";
  const response = await authCall(() =>
    fetch(`${base}/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType: "PASSWORD_RESET", email }),
      signal: AbortSignal.timeout(effectiveTimeoutMs(AUTH_TIMEOUT_MS)),
    }),
  );
  // The body is not read or printed: it may hold the address.
  if (!response.ok) throw new StopError(`HTTP ${response.status}`);
}

async function main(argv: string[]): Promise<void> {
  // 10.3: nothing comes from the command line, so neither an email nor a
  // password ends up in the shell history. The arguments are not printed.
  if (argv.length > 0) {
    throw new StopError(
      "Skrip ini tidak menerima argumen. Email diketik saat skrip berjalan, dan kata sandi diatur " +
        "pengelola sendiri lewat email. Tidak ada yang diubah.",
    );
  }

  const config = getConfig();
  const target = describeTarget(config.googleCloudProject);
  console.log(target.line);
  // 10.12: no key file for a real project. Checked before anything is asked
  // or sent; the value of the variable is never printed.
  if (!target.emulatorHost) {
    const refusal = keyFileRefusal(process.env);
    if (refusal) throw new StopError(refusal);
  }

  const reader = lineReader();
  try {
    const typed = ((await reader.ask("Email pengelola: ")) ?? "").trim().toLowerCase();
    if (!emailSchema.safeParse(typed).success) {
      throw new StopError("Email tidak berformat sah. Tidak ada yang diubah.");
    }
    const email = typed;

    console.log(
      "Akun pengelola untuk email itu akan dibuat bila belum ada, lalu diberi claim admin. " +
        "Bila akun belum punya kata sandi, Firebase mengirim email untuk mengatur kata sandi ke alamat itu.",
    );
    const answer = await reader.ask(`Ketik "${CONFIRM_WORD}" untuk melanjutkan, atau apa saja untuk batal: `);
    if ((answer ?? "").trim().toLowerCase() !== CONFIRM_WORD) {
      throw new StopError("Dibatalkan. Tidak ada yang diubah.");
    }
    reader.close();

    const done: string[] = [];
    const failedAt = (step: string) =>
      new StopError(
        `Firebase Authentication gagal saat ${step}. Sudah selesai: ${done.length > 0 ? done.join("; ") : "belum ada"}. ` +
          "Jalankan skrip lagi nanti; akun tidak akan digandakan.",
      );

    let user: UserRecord | null;
    try {
      user = await findUser(email);
    } catch {
      throw failedAt("mencari akun");
    }

    if (user) {
      console.log("Akun sudah ada; tidak dibuat akun kedua.");
    } else {
      try {
        user = await authCall(() => getAdminAuth().createUser({ email }));
      } catch {
        throw failedAt("membuat akun");
      }
      done.push("akun dibuat tanpa kata sandi");
      console.log("Akun baru dibuat tanpa kata sandi.");
    }

    try {
      // [turunan] T30: other claims of the account are kept.
      const account = user;
      await authCall(() => getAdminAuth().setCustomUserClaims(account.uid, { ...account.customClaims, admin: true }));
    } catch {
      throw failedAt("memasang claim admin");
    }
    done.push("claim admin dipasang");
    console.log("Claim admin dipasang.");

    if (hasPassword(user)) {
      console.log("Akun sudah punya kata sandi; email atur kata sandi tidak dikirim.");
    } else {
      try {
        await sendSetPasswordEmail(email, config.firebaseWebApiKey, target.emulatorHost);
      } catch {
        throw new StopError(
          "Akun dan claim admin sudah ada, tetapi email atur kata sandi gagal dikirim. " +
            "Jalankan skrip lagi untuk mengirimnya ulang.",
        );
      }
      console.log("Email atur kata sandi dikirim ke alamat itu. Tautannya hanya ada di email itu.");
    }
    console.log("Selesai.");
  } finally {
    reader.close();
  }
}

main(process.argv.slice(2)).then(
  () => process.exit(0),
  (error: unknown) => {
    // Only the script's own messages are printed. A library error may hold
    // the address or a token, so it is named by its class only.
    if (error instanceof StopError || error instanceof ConfigError) {
      console.error(error.message);
    } else if (error instanceof AppError) {
      console.error(error.message);
    } else {
      console.error(`Skrip berhenti karena kesalahan tak terduga (${error instanceof Error ? error.name : typeof error}).`);
    }
    process.exit(1);
  },
);
