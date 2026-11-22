import { spawn, type ChildProcess } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { request as httpRequest, type IncomingHttpHeaders } from "node:http";
import { connect } from "node:net";
import path from "node:path";
import { E2E_PROJECT_ID, SERVER_ENV } from "./env";

// The standalone build started as a child process of the test itself, so a
// test can stop it for real and start it again (task 56), or read what it
// writes to stdout and stderr (task 57). Playwright's own webServer entries
// cannot be stopped from inside a test.

// Playwright loads e2e files as CommonJS, so __dirname, not import.meta.
const webDir = path.resolve(__dirname, "..");
export const STANDALONE_DIR = path.join(webDir, ".next", "standalone");

export type StandaloneProcess = {
  pid: number;
  port: number;
  // Everything the process wrote to stdout and stderr so far.
  output: () => string;
  // Stops the process for real and resolves once it has exited and its port
  // refuses connections.
  stop: () => Promise<void>;
};

const START_TIMEOUT_MS = 60_000;

export type HttpAnswer = { status: number; headers: IncomingHttpHeaders; body: Buffer };

// A plain HTTP request with any headers, Origin and Cookie included, which
// fetch would not let a test set freely.
export function rawRequest(
  port: number,
  method: string,
  pathname: string,
  headers: Record<string, string> = {},
  body?: Buffer,
): Promise<HttpAnswer> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        host: "127.0.0.1",
        port,
        method,
        path: pathname,
        headers: body ? { ...headers, "Content-Length": String(body.length) } : headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

// Resolves true when the port refuses a TCP connection, false when it takes it.
export function portRefuses(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", (error: NodeJS.ErrnoException) => resolve(error.code === "ECONNREFUSED"));
  });
}

export function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForHealth(port: number, child: ChildProcess, output: () => string): Promise<void> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`The standalone server exited with code ${child.exitCode} before it answered.\n${output()}`);
    }
    try {
      const answer = await rawRequest(port, "GET", "/health");
      if (answer.status === 200) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The standalone server did not answer /health within ${START_TIMEOUT_MS} ms.\n${output()}`);
}

export async function startStandalone(options: {
  port: number;
  publicBaseUrl: string;
  env?: Record<string, string>;
}): Promise<StandaloneProcess> {
  if (!(await portRefuses(options.port))) {
    throw new Error(`Port ${options.port} is already taken; an earlier server may still be running.`);
  }
  const child = spawn(process.execPath, [path.join(".next", "standalone", "server.js")], {
    cwd: webDir,
    env: {
      ...process.env,
      ...SERVER_ENV,
      GOOGLE_CLOUD_PROJECT: E2E_PROJECT_ID,
      PORT: String(options.port),
      PUBLIC_BASE_URL: options.publicBaseUrl,
      ...options.env,
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  let text = "";
  child.stdout?.on("data", (chunk: Buffer) => (text += chunk.toString("utf8")));
  child.stderr?.on("data", (chunk: Buffer) => (text += chunk.toString("utf8")));
  const output = () => text;
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  if (child.pid === undefined) throw new Error("The standalone server did not start.");
  const pid = child.pid;

  try {
    await waitForHealth(options.port, child, output);
  } catch (error) {
    child.kill();
    await exited;
    throw error;
  }

  return {
    pid,
    port: options.port,
    output,
    stop: async () => {
      // On Windows this ends the process at once (TerminateProcess); on
      // Linux it sends SIGTERM.
      child.kill();
      await exited;
      const deadline = Date.now() + 10_000;
      while (!(await portRefuses(options.port))) {
        if (Date.now() > deadline) throw new Error(`Port ${options.port} still takes connections after the stop.`);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    },
  };
}

// Every file under dir with its size and modification time, for finding out
// whether a run of the server wrote anything to disk.
export function fileSnapshot(dir: string): Map<string, string> {
  const files = new Map<string, string>();
  const walk = (current: string) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        const stat = statSync(full);
        files.set(path.relative(dir, full).split(path.sep).join("/"), `${stat.size}:${stat.mtimeMs}`);
      }
    }
  };
  walk(dir);
  return files;
}

export function snapshotChanges(before: Map<string, string>, after: Map<string, string>): string[] {
  const changes: string[] = [];
  for (const [file, stamp] of after) {
    if (!before.has(file)) changes.push(`added ${file}`);
    else if (before.get(file) !== stamp) changes.push(`changed ${file}`);
  }
  for (const file of before.keys()) if (!after.has(file)) changes.push(`removed ${file}`);
  return changes.sort();
}
