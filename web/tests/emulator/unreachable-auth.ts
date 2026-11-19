import { createServer, type Server, type Socket } from "node:net";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { EMULATOR_PROJECT_ID } from "./helpers";

// Firebase Authentication that cannot be reached (closed port) or never
// answers (silent server), for tests of "the session could not be checked".
//
// The Admin SDK reads FIREBASE_AUTH_EMULATOR_HOST once, when an Auth instance
// is made (auth-api-request.js in firebase-admin 14.5.1). Each instance here
// belongs to an app of its own and is made while the variable points at the
// given port; the variable is put back at once. Tests hand the instance to
// lib/server/firebase.ts through vi.mock of getAdminAuth.

function listen(server: Server): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve(typeof address === "object" && address ? address.port : 0);
    });
  });
}

// A port that was free a moment ago and has nothing listening on it now.
export async function findClosedPort(): Promise<number> {
  const server = createServer();
  const port = await listen(server);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return port;
}

export type SilentServer = { port: number; close: () => Promise<void> };

// Accepts every connection, reads nothing, and never answers.
export async function startSilentServer(): Promise<SilentServer> {
  const sockets: Socket[] = [];
  const server = createServer((socket) => {
    sockets.push(socket);
  });
  const port = await listen(server);
  return {
    port,
    close: async () => {
      for (const socket of sockets) socket.destroy();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

const apps: App[] = [];

export function authAt(port: number): Auth {
  const app = initializeApp({ projectId: EMULATOR_PROJECT_ID }, `auth-at-${port}-${apps.length}`);
  apps.push(app);
  const saved = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = `127.0.0.1:${port}`;
  try {
    return getAuth(app);
  } finally {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = saved;
  }
}

export async function deleteAuthApps(): Promise<void> {
  await Promise.all(apps.splice(0).map((app) => deleteApp(app)));
}
