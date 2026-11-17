import "server-only";

import { ConfigError, getConfig } from "./config";

// Called once from instrumentation.ts when a Node.js server instance starts.
// A configuration error stops the process with exit code 1 before any
// request is served. The message names variables, never values.
export function checkConfigAtStartup(): void {
  try {
    getConfig();
  } catch (error) {
    const reason =
      error instanceof ConfigError
        ? error.message
        : "Konfigurasi tidak bisa dibaca karena kesalahan tak terduga.";
    console.error(`kost-web tidak bisa mulai. ${reason}`);
    process.exit(1);
  }
}
