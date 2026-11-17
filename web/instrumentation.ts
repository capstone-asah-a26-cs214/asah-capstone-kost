// Runs once when a kost-web server instance starts, before it handles
// requests (design.md, "Pemeriksaan saat mulai"). The check lives in
// lib/server and is only loaded on the Node.js runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkConfigAtStartup } = await import("@/lib/server/startup-check");
    checkConfigAtStartup();
  }
}
